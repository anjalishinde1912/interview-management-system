import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { IdProofType, Role } from '@prisma/client';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { RealtimeGateway } from '../../common/realtime/realtime.gateway';
import type { SettingsService } from '../../common/settings/settings.service';
import type { FileStorage } from '../../common/storage/file-storage';
import type { AuthUser } from '../../common/types/auth-user';
import { CANDIDATE_UPDATED_EVENT, CandidatesService } from './candidates.service';

const hr: AuthUser = { id: 'hr1', email: 'hr@example.com', name: 'HR', role: Role.HR };
const interviewer: AuthUser = { id: 'iv1', email: 'iv@example.com', name: 'IV', role: Role.INTERVIEWER };
const CANDIDATE_ID = '00000000-0000-4000-8000-000000000001';

const candidateRow = {
  id: CANDIDATE_ID,
  fullName: 'Asha Rao',
  phone: '+919876543210',
  email: 'asha@example.com',
  positionApplied: 'Engineer',
  idProofType: IdProofType.AADHAAR,
  idProofLast4: '1234',
  photoUrl: null,
  resumeUrl: null,
  notes: null,
  isArchived: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  visits: [],
};

function setup() {
  const tx = {
    candidate: {
      create: jest.fn().mockResolvedValue(candidateRow),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUnique: jest.fn(),
    },
    auditLog: { create: jest.fn() },
    visit: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'visit1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    interview: {
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    visitEvent: { create: jest.fn() },
  };
  const prisma = {
    candidate: {
      findUnique: jest.fn().mockResolvedValue(candidateRow),
      findUniqueOrThrow: jest.fn().mockResolvedValue(candidateRow),
      findMany: jest.fn().mockResolvedValue([]),
    },
    interviewPanelist: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const settings = {
    idProofTypes: jest.fn().mockResolvedValue(['AADHAAR', 'PAN']),
    fileLimits: jest.fn().mockResolvedValue({
      resume: { maxBytes: 1000, types: ['pdf'] },
      photo: { maxBytes: 1000, types: ['jpeg', 'png'] },
    }),
    roundDurationMinutes: jest.fn().mockResolvedValue({ min: 15, max: 240 }),
  };
  const config = { get: jest.fn((key: string) => (key === 'OFFICE_TIMEZONE' ? 'Asia/Kolkata' : 'IN')) };
  const realtime = { emitToRoles: jest.fn() };
  const storage = { put: jest.fn().mockResolvedValue('key'), delete: jest.fn().mockResolvedValue(undefined), download: jest.fn() };
  const service = new CandidatesService(
    prisma as unknown as PrismaService,
    settings as unknown as SettingsService,
    config as unknown as ConfigService,
    realtime as unknown as RealtimeGateway,
    storage satisfies FileStorage,
  );
  return { service, prisma, tx, settings, realtime, storage };
}

const createDto = { fullName: 'Asha Rao', phone: '98765 43210', positionApplied: 'Engineer' };

describe('CandidatesService', () => {
  describe('access', () => {
    it('lets HR open any candidate', async () => {
      const { service } = setup();
      await expect(service.get(hr, CANDIDATE_ID)).resolves.toMatchObject({ id: CANDIDATE_ID, restricted: false });
    });

    it('returns 403 to an interviewer who is not on any of the candidate\'s rounds', async () => {
      const { service, prisma } = setup();
      await expect(service.get(interviewer, CANDIDATE_ID)).rejects.toThrow(ForbiddenException);
      // Checked before loading, so the response does not reveal whether the candidate exists.
      expect(prisma.candidate.findUnique).not.toHaveBeenCalled();
    });

    it('shows an assigned interviewer a masked phone and no ID proof or email', async () => {
      const { service, prisma } = setup();
      prisma.interviewPanelist.findFirst.mockResolvedValue({ interviewId: 'r1' });
      const detail = await service.get(interviewer, CANDIDATE_ID);
      expect(detail).toMatchObject({
        restricted: true,
        phone: '+91 ••••••3210',
        email: null,
        idProofType: null,
        idProofLast4: null,
      });
    });
  });

  describe('create', () => {
    it('saves the phone in E.164 and writes an audit row in the same transaction', async () => {
      const { service, tx, realtime } = setup();
      await service.create(hr, createDto);
      expect(tx.candidate.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ phone: '+919876543210' }) as unknown }),
      );
      expect(tx.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ type: 'CANDIDATE_CREATED' }) as unknown }),
      );
      expect(realtime.emitToRoles).toHaveBeenCalledWith(expect.any(Array), CANDIDATE_UPDATED_EVENT, { candidateId: CANDIDATE_ID });
    });

    it('rejects an invalid phone', async () => {
      const { service } = setup();
      await expect(service.create(hr, { ...createDto, phone: '12' })).rejects.toThrow(BadRequestException);
    });

    it('rejects an ID type that is not in the accepted-types setting', async () => {
      const { service } = setup();
      await expect(
        service.create(hr, { ...createDto, idProofType: IdProofType.PASSPORT, idProofLast4: 'K123' }),
      ).rejects.toThrow(/not an accepted ID proof/);
    });

    it('rejects last 4 characters in the wrong format for the type', async () => {
      const { service } = setup();
      await expect(
        service.create(hr, { ...createDto, idProofType: IdProofType.PAN, idProofLast4: '2345' }),
      ).rejects.toThrow(/PAN/);
    });

    it('warns about, but does not block, a duplicate phone', async () => {
      const { service, prisma, tx } = setup();
      prisma.candidate.findMany.mockResolvedValue([
        { id: 'other', fullName: 'Asha R', positionApplied: 'QA', isArchived: false, phone: '+919876543210', email: null },
      ]);
      const result = await service.create(hr, createDto);
      expect(tx.candidate.create).toHaveBeenCalled();
      expect(result.duplicates).toEqual([expect.objectContaining({ id: 'other', matchedOn: ['phone'] })]);
    });
  });

  describe('update', () => {
    it('checks the ID pair as it will be after the change (new type, old last 4)', async () => {
      const { service } = setup();
      // Existing: AADHAAR 1234. Switching to PAN keeps "1234", which is not a valid PAN ending.
      await expect(service.update(hr, CANDIDATE_ID, { idProofType: IdProofType.PAN })).rejects.toThrow(/PAN/);
    });

    it('refuses to edit an archived candidate', async () => {
      const { service, prisma } = setup();
      prisma.candidate.findUnique.mockResolvedValue({ ...candidateRow, isArchived: true });
      await expect(service.update(hr, CANDIDATE_ID, { notes: 'x' })).rejects.toThrow(ConflictException);
    });

    it('records changed field names only, never the values', async () => {
      const { service, tx } = setup();
      await service.update(hr, CANDIDATE_ID, { phone: '+91 91234 56789', notes: 'Prefers mornings' });
      const [[{ data: audit }]] = tx.auditLog.create.mock.calls as [[{ data: { data: unknown } }]];
      expect(audit.data).toEqual({ candidateId: CANDIDATE_ID, fields: ['phone', 'notes'] });
      expect(JSON.stringify(audit)).not.toContain('9123456789');
    });
  });

  describe('visit date and time from the form', () => {
    // Far in the future so the "not in the past" rule never makes these tests flaky.
    const slot = { date: '2099-01-10', time: '10:30', durationMinutes: 60 };
    const startAt = new Date('2099-01-10T05:00:00.000Z'); // 10:30 in Asia/Kolkata
    const endAt = new Date('2099-01-10T06:00:00.000Z');

    it('creates an EXPECTED visit with round 1 at the office time, converted to UTC', async () => {
      const { service, tx } = setup();
      await service.create(hr, { ...createDto, visit: slot });
      expect(tx.visit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          candidateId: CANDIDATE_ID,
          scheduledDate: new Date('2099-01-10T00:00:00.000Z'),
          qrToken: expect.any(String) as unknown,
          interviews: {
            create: expect.objectContaining({
              roundNumber: 1,
              scheduledStartAt: startAt,
              scheduledEndAt: endAt,
              expectedStartAt: startAt,
              expectedEndAt: endAt,
              durationMinutes: 60,
            }) as unknown,
          },
        }) as unknown,
      });
      expect(tx.visitEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ visitId: 'visit1', type: 'VISIT_SCHEDULED', actorUserId: hr.id }) as unknown,
      });
    });

    it('rejects a time in the past', async () => {
      const { service, tx } = setup();
      await expect(service.create(hr, { ...createDto, visit: { ...slot, date: '2020-01-10' } })).rejects.toThrow(
        BadRequestException,
      );
      expect(tx.visit.create).not.toHaveBeenCalled();
    });

    it('rejects a duration outside the setting', async () => {
      const { service } = setup();
      await expect(service.create(hr, { ...createDto, visit: { ...slot, durationMinutes: 5 } })).rejects.toThrow(
        /between 15 and 240/,
      );
    });

    it('refuses a second visit on the same day', async () => {
      const { service, tx } = setup();
      tx.visit.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'other' });
      await expect(service.create(hr, { ...createDto, visit: slot })).rejects.toThrow(ConflictException);
    });

    it('moves the existing expected visit and its round on edit', async () => {
      const { service, tx } = setup();
      tx.visit.findFirst.mockResolvedValueOnce({
        id: 'visit1',
        interviews: [{ id: 'r1', status: 'SCHEDULED', scheduledStartAt: new Date('2099-01-09T05:00:00Z'), durationMinutes: 30 }],
      });
      await service.update(hr, CANDIDATE_ID, { visit: slot });
      expect(tx.visit.updateMany).toHaveBeenCalledWith({
        where: { id: 'visit1', status: 'EXPECTED' },
        data: { scheduledDate: new Date('2099-01-10T00:00:00.000Z') },
      });
      expect(tx.interview.updateMany).toHaveBeenCalledWith({
        where: { id: 'r1', status: 'SCHEDULED' },
        data: expect.objectContaining({ scheduledStartAt: startAt, expectedEndAt: endAt, durationMinutes: 60 }) as unknown,
      });
      expect(tx.visit.create).not.toHaveBeenCalled();
      expect(tx.visitEvent.create).toHaveBeenCalledWith({ data: expect.objectContaining({ type: 'VISIT_RESCHEDULED' }) as unknown });
    });

    it('does nothing when the slot is unchanged', async () => {
      const { service, tx, realtime } = setup();
      tx.visit.findFirst.mockResolvedValueOnce({
        id: 'visit1',
        interviews: [{ id: 'r1', status: 'SCHEDULED', scheduledStartAt: startAt, durationMinutes: 60 }],
      });
      await service.update(hr, CANDIDATE_ID, { visit: slot });
      expect(tx.visit.updateMany).not.toHaveBeenCalled();
      expect(realtime.emitToRoles).not.toHaveBeenCalled();
    });

    it('will not move a visit with several rounds from this form', async () => {
      const { service, tx } = setup();
      tx.visit.findFirst.mockResolvedValueOnce({
        id: 'visit1',
        interviews: [
          { id: 'r1', status: 'SCHEDULED', scheduledStartAt: new Date('2099-01-09T05:00:00Z'), durationMinutes: 30 },
          { id: 'r2', status: 'SCHEDULED', scheduledStartAt: new Date('2099-01-09T06:00:00Z'), durationMinutes: 30 },
        ],
      });
      await expect(service.update(hr, CANDIDATE_ID, { visit: slot })).rejects.toThrow(/several rounds/);
    });
  });

  describe('archive', () => {
    it('explains why when a visit is expected or in progress', async () => {
      const { service, tx } = setup();
      tx.candidate.updateMany.mockResolvedValue({ count: 0 });
      tx.candidate.findUnique.mockResolvedValue({ isArchived: false });
      await expect(service.archive(hr, CANDIDATE_ID)).rejects.toThrow(/expected or in progress/);
    });

    it('returns 409 when already archived and 404 when missing', async () => {
      const { service, tx } = setup();
      tx.candidate.updateMany.mockResolvedValue({ count: 0 });
      tx.candidate.findUnique.mockResolvedValueOnce({ isArchived: true });
      await expect(service.archive(hr, CANDIDATE_ID)).rejects.toThrow(/already archived/);
      tx.candidate.findUnique.mockResolvedValueOnce(null);
      await expect(service.archive(hr, CANDIDATE_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('uploadFile', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

    it('stores a valid photo under a generated key', async () => {
      const { service, storage, tx } = setup();
      await service.uploadFile(hr, CANDIDATE_ID, 'photo', { buffer: png, size: png.length });
      expect(storage.put).toHaveBeenCalledWith(expect.stringMatching(/^candidates\/.+\/photo-.+\.png$/), png, 'image/png');
      expect(tx.candidate.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { photoUrl: expect.stringContaining('.png') as unknown } }),
      );
    });

    it('rejects a file whose bytes are not an allowed type, whatever its name', async () => {
      const { service, storage } = setup();
      await expect(
        service.uploadFile(hr, CANDIDATE_ID, 'resume', { buffer: png, size: png.length }),
      ).rejects.toThrow(UnsupportedMediaTypeException);
      expect(storage.put).not.toHaveBeenCalled();
    });

    it('rejects a file over the size setting', async () => {
      const { service } = setup();
      await expect(
        service.uploadFile(hr, CANDIDATE_ID, 'photo', { buffer: png, size: 5000 }),
      ).rejects.toThrow(PayloadTooLargeException);
    });

    it('removes the stored file when saving the key fails', async () => {
      const { service, storage, tx } = setup();
      tx.candidate.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.uploadFile(hr, CANDIDATE_ID, 'photo', { buffer: png, size: png.length }),
      ).rejects.toThrow(ConflictException);
      expect(storage.delete).toHaveBeenCalled();
    });
  });
});
