import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InterviewStatus, Prisma, Role, VisitStatus, type IdProofType } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { writeAudit } from '../../common/audit/audit';
import { digitsOnly, maskPhone, toE164 } from '../../common/phone/phone';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeGateway } from '../../common/realtime/realtime.gateway';
import { SettingsService } from '../../common/settings/settings.service';
import { dateOnly, officeLocalToUtc } from '../../common/time/office-time';
import { FILE_STORAGE, type FileDownload, type FileStorage } from '../../common/storage/file-storage';
import { CONTENT_TYPES, detectFileType } from '../../common/storage/file-type';
import type { AuthUser } from '../../common/types/auth-user';
import type {
  CreateCandidateDto,
  DuplicatesQueryDto,
  FileKind,
  ListCandidatesQueryDto,
  UpdateCandidateDto,
  VisitSlotDto,
} from './dto/candidate.dto';
import { checkIdProof } from './id-proof';

/** Socket event sent to HR, ADMIN and SECURITY when a candidate changes. Payload: ids only, no personal data. */
export const CANDIDATE_UPDATED_EVENT = 'candidate.updated';

/** Visits that still need the candidate's record: archiving is refused while one exists. */
const ACTIVE_VISIT_STATUSES: VisitStatus[] = [VisitStatus.EXPECTED, VisitStatus.IN];

const DETAIL_INCLUDE = {
  visits: {
    orderBy: [{ scheduledDate: 'desc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      scheduledDate: true,
      status: true,
      outcome: true,
      entryAt: true,
      exitAt: true,
      lateByMinutes: true,
      interviews: {
        orderBy: { roundNumber: 'asc' },
        select: {
          id: true,
          roundNumber: true,
          title: true,
          scheduledStartAt: true,
          durationMinutes: true,
          scheduledEndAt: true,
          expectedStartAt: true,
          expectedEndAt: true,
          status: true,
          startedAt: true,
          completedAt: true,
          panelists: {
            select: {
              interviewerId: true,
              isLead: true,
              interviewer: { select: { user: { select: { name: true } } } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CandidateInclude;

type CandidateWithVisits = Prisma.CandidateGetPayload<{ include: typeof DETAIL_INCLUDE }>;

export interface CandidateDetail {
  id: string;
  fullName: string;
  /** Full E.164 for HR/ADMIN; masked (last 4 only) for interviewers. */
  phone: string;
  email: string | null;
  positionApplied: string;
  idProofType: IdProofType | null;
  idProofLast4: string | null;
  notes: string | null;
  isArchived: boolean;
  hasPhoto: boolean;
  hasResume: boolean;
  /** true when personal fields were masked or hidden for the caller's role. */
  restricted: boolean;
  latestVisitStatus: VisitStatus | null;
  createdAt: Date;
  updatedAt: Date;
  visits: Array<
    Omit<CandidateWithVisits['visits'][number], 'interviews'> & {
      interviews: Array<
        Omit<CandidateWithVisits['visits'][number]['interviews'][number], 'panelists'> & {
          panelists: { interviewerId: string; name: string; isLead: boolean }[];
        }
      >;
    }
  >;
}

export interface CandidateListItem {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  positionApplied: string;
  isArchived: boolean;
  hasPhoto: boolean;
  visit: { id: string; scheduledDate: string; status: VisitStatus } | null;
}

/** The parts of an uploaded (in-memory) file the service needs. */
export interface UploadedFile {
  buffer: Buffer;
  size: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DuplicateMatch {
  id: string;
  fullName: string;
  positionApplied: string;
  isArchived: boolean;
  matchedOn: ('phone' | 'email')[];
}

interface ListRow {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  positionApplied: string;
  isArchived: boolean;
  hasPhoto: boolean;
  visitId: string | null;
  visitDate: Date | null;
  visitStatus: VisitStatus | null;
  total: bigint;
}

/** A visit slot checked and converted to UTC. */
interface ResolvedSlot {
  date: string;
  startAt: Date;
  endAt: Date;
  durationMinutes: number;
}

/** Title of the round created from the candidate form. HR can rename it when scheduling rounds (04). */
const DEFAULT_ROUND_TITLE = 'Interview';

const isFullAccess = (user: AuthUser) => user.role === Role.HR || user.role === Role.ADMIN;

/** Escapes LIKE wildcards so a search for "50%" means the text "50%". */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Business rules: docs/features/02-candidates.md (section "Business rules"). */
@Injectable()
export class CandidatesService {
  private readonly logger = new Logger(CandidatesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly config: ConfigService,
    private readonly realtime: RealtimeGateway,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  // ─── Reading ─────────────────────────────────────────────────────────────

  /**
   * Paginated list. Each row shows one visit: the one on `date` if given, otherwise the latest.
   * INTERVIEWER sees only candidates with a round they are a panelist on.
   */
  async list(user: AuthUser, query: ListCandidatesQueryDto): Promise<Page<CandidateListItem>> {
    const conditions: Prisma.Sql[] = [Prisma.sql`c."isArchived" = ${query.archived ?? false}`];

    const search = query.search?.trim();
    if (search) {
      const text = `%${likeEscape(search)}%`;
      const digits = digitsOnly(search);
      conditions.push(
        digits.length >= 3
          ? Prisma.sql`(c."fullName" ILIKE ${text} OR c.email ILIKE ${text} OR c.phone LIKE ${`%${digits}%`})`
          : Prisma.sql`(c."fullName" ILIKE ${text} OR c.email ILIKE ${text})`,
      );
    }
    if (query.date) conditions.push(Prisma.sql`v.id IS NOT NULL`);
    if (query.status === 'NONE') conditions.push(Prisma.sql`v.id IS NULL`);
    else if (query.status) conditions.push(Prisma.sql`v.status::text = ${query.status}`);
    if (!isFullAccess(user)) conditions.push(this.assignedToSql(user.id));

    const visitOnDate = query.date ? Prisma.sql`AND v2."scheduledDate" = ${query.date}::date` : Prisma.empty;
    const skip = (query.page - 1) * query.pageSize;

    const fromWhere = Prisma.sql`
      FROM "Candidate" c
      LEFT JOIN LATERAL (
        SELECT v2.id, v2."scheduledDate", v2.status
        FROM "Visit" v2
        WHERE v2."candidateId" = c.id ${visitOnDate}
        ORDER BY v2."scheduledDate" DESC, v2."createdAt" DESC
        LIMIT 1
      ) v ON true
      WHERE ${Prisma.join(conditions, ' AND ')}`;

    const rows = await this.prisma.$queryRaw<ListRow[]>`
      SELECT c.id, c."fullName", c.phone, c.email, c."positionApplied", c."isArchived",
             (c."photoUrl" IS NOT NULL) AS "hasPhoto",
             v.id AS "visitId", v."scheduledDate" AS "visitDate", v.status AS "visitStatus",
             COUNT(*) OVER () AS total
      ${fromWhere}
      ORDER BY c."updatedAt" DESC, c.id
      LIMIT ${query.pageSize} OFFSET ${skip}`;

    // COUNT(*) OVER () rides on every row. A page past the end has no rows, so count separately.
    let total = rows.length ? Number(rows[0].total) : 0;
    if (!rows.length && skip > 0) {
      const [{ count }] = await this.prisma.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count ${fromWhere}`;
      total = Number(count);
    }

    const restricted = !isFullAccess(user);
    return {
      items: rows.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        phone: restricted ? maskPhone(r.phone) : r.phone,
        email: restricted ? null : r.email,
        positionApplied: r.positionApplied,
        isArchived: r.isArchived,
        hasPhoto: r.hasPhoto,
        visit:
          r.visitId && r.visitDate && r.visitStatus
            ? { id: r.visitId, scheduledDate: r.visitDate.toISOString().slice(0, 10), status: r.visitStatus }
            : null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /** Profile with every visit and round. INTERVIEWER: 403 unless they are on one of its rounds. */
  async get(user: AuthUser, id: string): Promise<CandidateDetail> {
    await this.assertCanView(user, id);
    const candidate = await this.prisma.candidate.findUnique({ where: { id }, include: DETAIL_INCLUDE });
    if (!candidate) throw new NotFoundException('Candidate not found');
    return this.toDetail(candidate, !isFullAccess(user));
  }

  /** Same phone or email as an existing candidate. A warning only: a person may return for another role. */
  async findDuplicates(query: DuplicatesQueryDto): Promise<DuplicateMatch[]> {
    const phone = query.phone ? toE164(query.phone, this.defaultCountry) : null;
    const email = query.email?.trim() || null;
    if (!phone && !email) return [];

    const matches = await this.prisma.candidate.findMany({
      where: {
        ...(query.excludeId && { id: { not: query.excludeId } }),
        OR: [
          ...(phone ? [{ phone }] : []),
          ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
        ],
      },
      select: { id: true, fullName: true, positionApplied: true, isArchived: true, phone: true, email: true },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    });
    return matches.map((m) => ({
      id: m.id,
      fullName: m.fullName,
      positionApplied: m.positionApplied,
      isArchived: m.isArchived,
      matchedOn: [
        ...(phone && m.phone === phone ? (['phone'] as const) : []),
        ...(email && m.email?.toLowerCase() === email.toLowerCase() ? (['email'] as const) : []),
      ],
    }));
  }

  async idProofTypes(): Promise<string[]> {
    return this.settings.idProofTypes();
  }

  // ─── Writing (HR, ADMIN) ─────────────────────────────────────────────────

  async create(
    actor: AuthUser,
    dto: CreateCandidateDto,
  ): Promise<{ candidate: CandidateDetail; duplicates: DuplicateMatch[] }> {
    const phone = this.normalisePhone(dto.phone);
    await this.assertIdProof(dto.idProofType ?? null, dto.idProofLast4 ?? null);
    const duplicates = await this.findDuplicates({ phone, email: dto.email ?? undefined });
    const slot = dto.visit ? await this.resolveSlot(dto.visit) : null;

    const created = await this.prisma.$transaction(async (tx) => {
      const candidate = await tx.candidate.create({
        data: {
          fullName: dto.fullName,
          phone,
          email: dto.email ?? null,
          positionApplied: dto.positionApplied,
          idProofType: dto.idProofType ?? null,
          idProofLast4: dto.idProofLast4 ?? null,
          notes: dto.notes ?? null,
        },
        include: DETAIL_INCLUDE,
      });
      await writeAudit(tx, {
        type: 'CANDIDATE_CREATED',
        actorUserId: actor.id,
        data: { candidateId: candidate.id, duplicateOf: duplicates.map((d) => d.id) },
      });
      if (slot) await this.scheduleVisit(tx, actor, candidate.id, slot);
      return candidate;
    });

    this.emitUpdated(created.id);
    const candidate = slot
      ? await this.prisma.candidate.findUniqueOrThrow({ where: { id: created.id }, include: DETAIL_INCLUDE })
      : created;
    return { candidate: this.toDetail(candidate, false), duplicates };
  }

  /** Allowed while the candidate is IN (the security view refreshes). Archived candidates are read-only. */
  async update(
    actor: AuthUser,
    id: string,
    dto: UpdateCandidateDto,
  ): Promise<{ candidate: CandidateDetail; duplicates: DuplicateMatch[] }> {
    const existing = await this.prisma.candidate.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Candidate not found');
    if (existing.isArchived) throw new ConflictException('This candidate is archived and cannot be edited');

    const data: Prisma.CandidateUpdateManyMutationInput = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName;
    if (dto.phone !== undefined) data.phone = this.normalisePhone(dto.phone);
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.positionApplied !== undefined) data.positionApplied = dto.positionApplied;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.idProofType !== undefined || dto.idProofLast4 !== undefined) {
      // Check the pair as it will be after the change, e.g. a new type with the old last 4.
      const type = dto.idProofType !== undefined ? dto.idProofType : existing.idProofType;
      const last4 = dto.idProofLast4 !== undefined ? dto.idProofLast4 : existing.idProofLast4;
      await this.assertIdProof(type, last4);
      data.idProofType = type;
      data.idProofLast4 = last4;
    }

    const changed = Object.keys(data).filter(
      (k) => data[k as keyof typeof data] !== existing[k as keyof typeof existing],
    );
    const duplicates =
      changed.includes('phone') || changed.includes('email')
        ? await this.findDuplicates({
            phone: (data.phone as string | undefined) ?? existing.phone,
            email: ((data.email as string | null | undefined) ?? existing.email) || undefined,
            excludeId: id,
          })
        : [];

    const slot = dto.visit ? await this.resolveSlot(dto.visit) : null;

    if (changed.length > 0 || slot) {
      let visitChanged = false;
      await this.prisma.$transaction(async (tx) => {
        if (changed.length > 0) {
          // Conditional update: refuse if it was archived in the meantime.
          const { count } = await tx.candidate.updateMany({ where: { id, isArchived: false }, data });
          if (count === 0) throw new ConflictException('This candidate is archived and cannot be edited');
          // Field names only: the audit log must not hold personal data.
          await writeAudit(tx, { type: 'CANDIDATE_UPDATED', actorUserId: actor.id, data: { candidateId: id, fields: changed } });
        }
        if (slot) visitChanged = await this.scheduleVisit(tx, actor, id, slot);
      });
      if (changed.length > 0 || visitChanged) this.emitUpdated(id);
    }

    const candidate = await this.prisma.candidate.findUniqueOrThrow({ where: { id }, include: DETAIL_INCLUDE });
    return { candidate: this.toDetail(candidate, false), duplicates };
  }

  /** Hides the candidate from lists but keeps every record. Refused while a visit is expected or in progress. */
  async archive(actor: AuthUser, id: string): Promise<CandidateDetail> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.candidate.updateMany({
        where: { id, isArchived: false, visits: { none: { status: { in: ACTIVE_VISIT_STATUSES } } } },
        data: { isArchived: true },
      });
      if (count === 0) {
        const candidate = await tx.candidate.findUnique({ where: { id }, select: { isArchived: true } });
        if (!candidate) throw new NotFoundException('Candidate not found');
        if (candidate.isArchived) throw new ConflictException('This candidate is already archived');
        throw new ConflictException('This candidate has a visit that is expected or in progress. Finish or cancel it first.');
      }
      await writeAudit(tx, { type: 'CANDIDATE_ARCHIVED', actorUserId: actor.id, data: { candidateId: id } });
    });

    this.emitUpdated(id);
    const candidate = await this.prisma.candidate.findUniqueOrThrow({ where: { id }, include: DETAIL_INCLUDE });
    return this.toDetail(candidate, false);
  }

  // ─── Files ───────────────────────────────────────────────────────────────

  /**
   * Saves a resume or a face photo. Separate from create/update, so a failed upload never loses
   * the candidate and can simply be retried. The file's real type is read from its bytes.
   */
  async uploadFile(actor: AuthUser, id: string, kind: FileKind, file: UploadedFile | undefined): Promise<CandidateDetail> {
    if (!file) throw new BadRequestException('Attach a file');
    const existing = await this.prisma.candidate.findUnique({ where: { id }, select: { isArchived: true, photoUrl: true, resumeUrl: true } });
    if (!existing) throw new NotFoundException('Candidate not found');
    if (existing.isArchived) throw new ConflictException('This candidate is archived and cannot be edited');

    const limit = (await this.settings.fileLimits())[kind];
    if (file.size > limit.maxBytes) {
      throw new PayloadTooLargeException(`The ${kind} must be ${Math.floor(limit.maxBytes / 1024 / 1024)} MB or smaller`);
    }
    const type = detectFileType(file.buffer);
    if (!type || !limit.types.includes(type)) {
      throw new UnsupportedMediaTypeException(`The ${kind} must be one of: ${limit.types.join(', ').toUpperCase()}`);
    }

    const key = `candidates/${id}/${kind}-${randomUUID()}.${type}`;
    await this.storage.put(key, file.buffer, CONTENT_TYPES[type]);
    const field = kind === 'photo' ? 'photoUrl' : 'resumeUrl';
    try {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.candidate.updateMany({ where: { id, isArchived: false }, data: { [field]: key } });
        if (count === 0) throw new ConflictException('This candidate is archived and cannot be edited');
        await writeAudit(tx, { type: 'CANDIDATE_FILE_UPLOADED', actorUserId: actor.id, data: { candidateId: id, kind, type } });
      });
    } catch (error) {
      await this.storage.delete(key).catch(() => undefined);
      throw error;
    }

    const previous = existing[field];
    if (previous) {
      await this.storage.delete(previous).catch((e: Error) => this.logger.warn(`Could not delete old ${kind}: ${e.message}`));
    }
    this.emitUpdated(id);
    const candidate = await this.prisma.candidate.findUniqueOrThrow({ where: { id }, include: DETAIL_INCLUDE });
    return this.toDetail(candidate, false);
  }

  /** Same access rule as the profile. */
  async downloadFile(user: AuthUser, id: string, kind: FileKind): Promise<FileDownload> {
    await this.assertCanView(user, id);
    const candidate = await this.prisma.candidate.findUnique({ where: { id }, select: { photoUrl: true, resumeUrl: true } });
    if (!candidate) throw new NotFoundException('Candidate not found');
    const key = kind === 'photo' ? candidate.photoUrl : candidate.resumeUrl;
    if (!key) throw new NotFoundException(`No ${kind} uploaded`);
    return this.storage.download(key);
  }

  // ─── Visit slot (date and time chosen on the candidate form) ──────────────

  /** Validates the slot and converts the office date and time to UTC. */
  private async resolveSlot(slot: VisitSlotDto): Promise<ResolvedSlot> {
    const { min, max } = await this.settings.roundDurationMinutes();
    if (slot.durationMinutes < min || slot.durationMinutes > max) {
      throw new BadRequestException(`visit.durationMinutes: must be between ${min} and ${max} minutes`);
    }
    const startAt = officeLocalToUtc(slot.date, slot.time, this.officeTimeZone);
    if (Number.isNaN(startAt.getTime())) throw new BadRequestException('visit: enter a valid date and time');
    const endAt = new Date(startAt.getTime() + slot.durationMinutes * 60_000);
    return { date: slot.date, startAt, endAt, durationMinutes: slot.durationMinutes };
  }

  /**
   * Creates the candidate's visit (EXPECTED) with round 1 at the chosen time, or moves the existing
   * expected visit. Interviewers are added to the round later (04). Returns false if nothing changed.
   * Rules from 04: the start cannot be in the past, and one visit per candidate per day.
   */
  private async scheduleVisit(
    tx: Prisma.TransactionClient,
    actor: AuthUser,
    candidateId: string,
    slot: ResolvedSlot,
  ): Promise<boolean> {
    const expected = await tx.visit.findFirst({
      where: { candidateId, status: VisitStatus.EXPECTED },
      orderBy: [{ scheduledDate: 'desc' }, { createdAt: 'desc' }],
      include: { interviews: { orderBy: { roundNumber: 'asc' } } },
    });
    const round = expected?.interviews[0];
    if (
      round &&
      round.scheduledStartAt.getTime() === slot.startAt.getTime() &&
      round.durationMinutes === slot.durationMinutes
    ) {
      return false; // same slot as before
    }

    if (slot.startAt.getTime() <= Date.now()) {
      throw new BadRequestException('visit: the date and time must be in the future');
    }
    const sameDay = await tx.visit.findFirst({
      where: {
        candidateId,
        scheduledDate: dateOnly(slot.date),
        status: { not: VisitStatus.CANCELLED },
        ...(expected && { id: { not: expected.id } }),
      },
      select: { id: true },
    });
    if (sameDay) throw new ConflictException('visit: this candidate already has a visit on that date');

    const times = {
      scheduledStartAt: slot.startAt,
      durationMinutes: slot.durationMinutes,
      scheduledEndAt: slot.endAt,
      expectedStartAt: slot.startAt,
      expectedEndAt: slot.endAt,
    };

    if (!expected) {
      const visit = await tx.visit.create({
        data: {
          candidateId,
          scheduledDate: dateOnly(slot.date),
          qrToken: randomBytes(24).toString('base64url'),
          interviews: { create: { roundNumber: 1, title: DEFAULT_ROUND_TITLE, ...times } },
        },
      });
      await tx.visitEvent.create({
        data: {
          visitId: visit.id,
          type: 'VISIT_SCHEDULED',
          actorUserId: actor.id,
          data: { startAt: slot.startAt.toISOString(), durationMinutes: slot.durationMinutes, source: 'CANDIDATE_FORM' },
        },
      });
      return true;
    }

    // Only a simple visit (no rounds yet, or one round not started) is moved from this form.
    if (expected.interviews.length > 1 || (round && round.status !== InterviewStatus.SCHEDULED)) {
      throw new ConflictException('visit: this visit has several rounds or has started; reschedule its rounds instead');
    }

    // Conditional update: refuse if security marked the candidate IN (or HR cancelled) meanwhile.
    const { count } = await tx.visit.updateMany({
      where: { id: expected.id, status: VisitStatus.EXPECTED },
      data: { scheduledDate: dateOnly(slot.date) },
    });
    if (count === 0) throw new ConflictException('visit: this visit has just changed; reload and try again');

    if (round) {
      const moved = await tx.interview.updateMany({
        where: { id: round.id, status: InterviewStatus.SCHEDULED },
        data: { ...times, shiftMinutes: 0 },
      });
      if (moved.count === 0) throw new ConflictException('visit: this round has just started; reload and try again');
    } else {
      await tx.interview.create({ data: { visitId: expected.id, roundNumber: 1, title: DEFAULT_ROUND_TITLE, ...times } });
    }

    await tx.visitEvent.create({
      data: {
        visitId: expected.id,
        type: 'VISIT_RESCHEDULED',
        actorUserId: actor.id,
        data: {
          from: round ? { startAt: round.scheduledStartAt.toISOString(), durationMinutes: round.durationMinutes } : null,
          to: { startAt: slot.startAt.toISOString(), durationMinutes: slot.durationMinutes },
          source: 'CANDIDATE_FORM',
        },
      },
    });
    return true;
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  /**
   * HR and ADMIN see everyone. INTERVIEWER: only candidates with a round they are on (403 otherwise,
   * whether or not the candidate exists, so ids cannot be probed). Other roles never reach here.
   */
  private async assertCanView(user: AuthUser, candidateId: string): Promise<void> {
    if (isFullAccess(user)) return;
    if (user.role !== Role.INTERVIEWER) throw new ForbiddenException();
    const assigned = await this.prisma.interviewPanelist.findFirst({
      where: { interviewer: { userId: user.id }, interview: { visit: { candidateId } } },
      select: { interviewId: true },
    });
    if (!assigned) throw new ForbiddenException('This candidate is not assigned to you');
  }

  private assignedToSql(userId: string): Prisma.Sql {
    return Prisma.sql`EXISTS (
      SELECT 1 FROM "Visit" av
      JOIN "Interview" ai ON ai."visitId" = av.id
      JOIN "InterviewPanelist" ap ON ap."interviewId" = ai.id
      JOIN "Interviewer" aiv ON aiv.id = ap."interviewerId"
      WHERE av."candidateId" = c.id AND aiv."userId" = ${userId})`;
  }

  private get officeTimeZone(): string {
    return this.config.get<string>('OFFICE_TIMEZONE') ?? 'Asia/Kolkata';
  }

  private get defaultCountry(): string {
    return this.config.get<string>('PHONE_DEFAULT_COUNTRY') ?? 'IN';
  }

  private normalisePhone(input: string): string {
    const phone = toE164(input, this.defaultCountry);
    if (!phone) throw new BadRequestException('phone: enter a valid phone number');
    return phone;
  }

  private async assertIdProof(type: IdProofType | null, last4: string | null): Promise<void> {
    if (type && !(await this.settings.idProofTypes()).includes(type)) {
      throw new BadRequestException(`idProofType: ${type} is not an accepted ID proof`);
    }
    const error = checkIdProof(type, last4);
    if (error) throw new BadRequestException(`idProofLast4: ${error}`);
  }

  private emitUpdated(candidateId: string): void {
    this.realtime.emitToRoles([Role.HR, Role.ADMIN, Role.SECURITY], CANDIDATE_UPDATED_EVENT, { candidateId });
  }

  private toDetail(c: CandidateWithVisits, restricted: boolean): CandidateDetail {
    return {
      id: c.id,
      fullName: c.fullName,
      phone: restricted ? maskPhone(c.phone) : c.phone,
      email: restricted ? null : c.email,
      positionApplied: c.positionApplied,
      idProofType: restricted ? null : c.idProofType,
      idProofLast4: restricted ? null : c.idProofLast4,
      notes: c.notes,
      isArchived: c.isArchived,
      hasPhoto: c.photoUrl !== null,
      hasResume: c.resumeUrl !== null,
      restricted,
      latestVisitStatus: c.visits[0]?.status ?? null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      visits: c.visits.map((v) => ({
        ...v,
        interviews: v.interviews.map((i) => ({
          ...i,
          panelists: i.panelists.map((p) => ({
            interviewerId: p.interviewerId,
            name: p.interviewer.user.name,
            isLead: p.isLead,
          })),
        })),
      })),
    };
  }
}
