import { Role } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { hashToken, isIdleExpired, readCookie, SessionService } from './session.service';

const NOW = new Date('2026-12-15T10:00:00Z');
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000);

function setup(session: { role: Role | null; lastSeenAt: Date; isActive?: boolean; revokedAt?: Date }) {
  const update = jest.fn().mockResolvedValue(undefined);
  const prisma = {
    session: {
      findUnique: jest.fn().mockResolvedValue({
        id: 's1',
        lastSeenAt: session.lastSeenAt,
        revokedAt: session.revokedAt ?? null,
        user: {
          id: 'u1',
          email: 'a@example.com',
          name: 'A',
          role: session.role,
          isActive: session.isActive ?? true,
        },
      }),
      update,
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ value: { SECURITY: 15, default: 480 } }),
    },
  } as unknown as PrismaService;
  const service = new SessionService(prisma, new SettingsService(prisma));
  return { service, update };
}

describe('isIdleExpired', () => {
  it('is false at exactly the limit and true just after it', () => {
    expect(isIdleExpired(minutesAgo(15), NOW, 15)).toBe(false);
    expect(isIdleExpired(new Date(minutesAgo(15).getTime() - 1), NOW, 15)).toBe(true);
  });
});

describe('readCookie', () => {
  it('finds a cookie among several', () => {
    expect(readCookie('a=1; ivm_session=abc%3D; b=2', 'ivm_session')).toBe('abc=');
    expect(readCookie(undefined, 'ivm_session')).toBeUndefined();
  });
});

describe('SessionService.check', () => {
  it('returns "none" without a token', async () => {
    const { service } = setup({ role: Role.HR, lastSeenAt: NOW });
    await expect(service.check(undefined, NOW)).resolves.toEqual({ status: 'none' });
  });

  it('signs out a SECURITY user idle for more than 15 min', async () => {
    const { service, update } = setup({ role: Role.SECURITY, lastSeenAt: minutesAgo(16) });
    await expect(service.check('t', NOW)).resolves.toEqual({ status: 'none' });
    expect(update).toHaveBeenCalledWith({ where: { id: 's1' }, data: { revokedAt: NOW } });
  });

  it('keeps an HR user idle for 16 min signed in (8 h limit)', async () => {
    const { service } = setup({ role: Role.HR, lastSeenAt: minutesAgo(16) });
    const result = await service.check('t', NOW);
    expect(result).toMatchObject({ status: 'ok', user: { id: 'u1', role: Role.HR } });
  });

  it('signs out any non-security user idle for more than 8 h', async () => {
    const { service } = setup({ role: Role.INTERVIEWER, lastSeenAt: minutesAgo(481) });
    await expect(service.check('t', NOW)).resolves.toEqual({ status: 'none' });
  });

  it('reports a deactivated user as inactive (403)', async () => {
    const { service } = setup({ role: Role.HR, lastSeenAt: NOW, isActive: false });
    await expect(service.check('t', NOW)).resolves.toEqual({ status: 'inactive' });
  });

  it('rejects a revoked session', async () => {
    const { service } = setup({ role: Role.HR, lastSeenAt: NOW, revokedAt: minutesAgo(1) });
    await expect(service.check('t', NOW)).resolves.toEqual({ status: 'none' });
  });

  it('stores only a hash of the token', () => {
    expect(hashToken('secret')).not.toContain('secret');
    expect(hashToken('secret')).toHaveLength(64);
  });
});
