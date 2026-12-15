import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import type { AuthUser } from '../types/auth-user';

export const SESSION_COOKIE = 'ivm_session';

/** Don't write lastSeenAt on every request: once a minute is precise enough for idle timeouts. */
const TOUCH_INTERVAL_MS = 60_000;

export type SessionCheck =
  | { status: 'ok'; user: AuthUser }
  | { status: 'none' } // no such session, revoked, or idle too long → 401
  | { status: 'inactive' }; // the user was deactivated → 403

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** True when the session has been idle longer than the role allows. */
export function isIdleExpired(lastSeenAt: Date, now: Date, idleTimeoutMinutes: number): boolean {
  return now.getTime() - lastSeenAt.getTime() > idleTimeoutMinutes * 60_000;
}

/** Reads a cookie from a raw Cookie header (used for Socket.IO handshakes). */
export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/**
 * Server-side sessions (01). The cookie carries a random token; the database stores its hash.
 * The user and role are read from the database on every check, so a role change or
 * deactivation applies to the very next request.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  /** Creates a session and returns the raw token to put in the cookie. */
  async create(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.prisma.session.create({
      data: { tokenHash: hashToken(token), userId, lastSeenAt: new Date() },
    });
    return token;
  }

  async check(token: string | undefined, now = new Date()): Promise<SessionCheck> {
    if (!token) return { status: 'none' };

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!session || session.revokedAt) return { status: 'none' };

    const { user } = session;
    if (!user.isActive) {
      await this.revokeById(session.id, now);
      return { status: 'inactive' };
    }

    const idleMinutes = await this.settings.idleTimeoutMinutes(user.role);
    if (isIdleExpired(session.lastSeenAt, now, idleMinutes)) {
      await this.revokeById(session.id, now);
      return { status: 'none' };
    }

    if (now.getTime() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
      await this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });
    }

    return {
      status: 'ok',
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  }

  async revoke(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.prisma.session.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Signs a user out everywhere (deactivation). */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async revokeById(id: string, now: Date): Promise<void> {
    await this.prisma.session.update({ where: { id }, data: { revokedAt: now } });
  }
}
