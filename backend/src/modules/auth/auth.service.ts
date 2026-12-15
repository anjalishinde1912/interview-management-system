import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { NotificationType, Prisma, Role, RoleSource, type User } from '@prisma/client';
import { writeAudit } from '../../common/audit/audit';
import { PrismaService } from '../../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { normalizePosition, resolveRole, type ResolvedRole } from './role-resolution';

/** What we learn about a person at sign-in, from SSO claims or the dev-login form. */
export interface SignInProfile {
  email: string;
  name: string;
  position: string | null;
}

/** Business rules: docs/features/01-auth.md (section "Business rules"). */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Looks a user up by email, normalized the same way sign-in stores it. */
  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  }

  /**
   * Creates the user on first sign-in and syncs the role from the position on EVERY sign-in.
   * An admin override always wins. Role changes are audited; an unmapped position alerts admins.
   */
  async signIn(profile: SignInProfile): Promise<User> {
    const email = profile.email.trim().toLowerCase();
    const position = profile.position?.trim() || null;

    const { user, alertUnmapped } = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email }, include: { interviewer: true } });
      if (existing && !existing.isActive) throw new ForbiddenException('Your account is deactivated');

      const resolved = await this.resolveForPosition(tx, position, {
        roleSource: existing?.roleSource ?? RoleSource.MAPPED,
        currentRole: existing?.role ?? null,
        isActiveInterviewer: existing?.interviewer?.isActive ?? false,
      });

      const saved = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: { name: profile.name, position, ...resolved, lastLoginAt: new Date() },
          })
        : await tx.user.create({
            data: { email, name: profile.name, position, ...resolved, lastLoginAt: new Date() },
          });

      if (!existing) {
        await writeAudit(tx, {
          type: 'USER_CREATED',
          actorUserId: null,
          subjectUserId: saved.id,
          data: { role: saved.role, position, source: 'SIGN_IN' },
        });
      } else if (existing.role !== saved.role) {
        await writeAudit(tx, {
          type: 'ROLE_CHANGED',
          actorUserId: null,
          subjectUserId: saved.id,
          data: { from: existing.role, to: saved.role, source: 'POSITION_SYNC', position },
        });
      }

      // Alert admins once per change, not at every sign-in of the same unmapped user.
      const alertUnmapped =
        saved.role === null &&
        (!existing || existing.role !== null || existing.position !== position);
      return { user: saved, alertUnmapped };
    });

    if (alertUnmapped) await this.alertAdminsUnmappedPosition(user);
    return user;
  }

  /**
   * Role for a user who has no override (used at sign-in and when an admin clears an override).
   * Pass the transaction client so the lookup sees the same state as the update.
   */
  async resolveForPosition(
    tx: Prisma.TransactionClient,
    position: string | null,
    current: { roleSource: RoleSource; currentRole: Role | null; isActiveInterviewer: boolean },
  ): Promise<ResolvedRole> {
    const normalized = normalizePosition(position);
    const mapping = normalized
      ? await tx.roleMapping.findUnique({ where: { position: normalized } })
      : null;
    return resolveRole({ ...current, mappedRole: mapping?.role ?? null });
  }

  private async alertAdminsUnmappedPosition(user: User): Promise<void> {
    try {
      const admins = await this.prisma.user.findMany({
        where: { role: Role.ADMIN, isActive: true },
        select: { id: true },
      });
      if (admins.length === 0) {
        this.logger.warn(`User ${user.id} has no role and there is no admin to alert`);
        return;
      }
      const position = normalizePosition(user.position) ?? '(empty)';
      await this.notifications.send({
        type: NotificationType.UNMAPPED_POSITION,
        recipientUserIds: admins.map((a) => a.id),
        data: { userId: user.id, userName: user.name, position: user.position ?? '' },
        dedupeKey: `UNMAPPED_POSITION:${user.id}:${position}`,
      });
    } catch (error) {
      // An alert failure must never block sign-in.
      this.logger.error(`Could not alert admins about an unmapped position: ${(error as Error).message}`);
    }
  }
}
