import { Injectable } from '@nestjs/common';
import type { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const CACHE_TTL_MS = 30_000;

/** Keys in the `Setting` table. Defaults are seeded by prisma/seed.ts. */
export const SETTING_KEYS = {
  IDLE_TIMEOUT_MINUTES: 'auth.idleTimeoutMinutes',
} as const;

/** Used only if a setting row is missing, so the app still behaves safely. */
const FALLBACKS: Record<string, Prisma.JsonValue> = {
  [SETTING_KEYS.IDLE_TIMEOUT_MINUTES]: { SECURITY: 15, default: 480 },
};

/**
 * Runtime settings editable by ADMIN ("no hard-coded times or limits").
 * Values are cached for 30 s so a change takes effect quickly without a database read per request.
 */
@Injectable()
export class SettingsService {
  private cache = new Map<string, { value: Prisma.JsonValue; expiresAt: number }>();

  constructor(private readonly prisma: PrismaService) {}

  async get<T extends Prisma.JsonValue>(key: string): Promise<T> {
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value as T;

    const row = await this.prisma.setting.findUnique({ where: { key } });
    const value = row?.value ?? FALLBACKS[key];
    if (value === undefined) throw new Error(`Setting "${key}" is missing and has no fallback`);

    this.cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value as T;
  }

  /** Clear the cache after a setting is changed. */
  invalidate(key?: string): void {
    if (key) this.cache.delete(key);
    else this.cache.clear();
  }

  /** Idle timeout for a role: SECURITY 15 min, others 8 h by default (01, decision 3). */
  async idleTimeoutMinutes(role: Role | null): Promise<number> {
    const value = await this.get<Record<string, number>>(SETTING_KEYS.IDLE_TIMEOUT_MINUTES);
    return (role ? value[role] : undefined) ?? value.default ?? 480;
  }
}
