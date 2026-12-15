import { Injectable } from '@nestjs/common';
import type { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const CACHE_TTL_MS = 30_000;

/** Keys in the `Setting` table. Defaults are seeded by prisma/seed.ts. */
export const SETTING_KEYS = {
  IDLE_TIMEOUT_MINUTES: 'auth.idleTimeoutMinutes',
  ID_PROOF_TYPES: 'candidates.idProofTypes',
  FILE_LIMITS: 'files.limits',
  ROUND_DURATION: 'interviews.roundDurationMinutes',
} as const;

/** Upload rules per kind of file (02). Types are the names from common/storage/file-type.ts. */
export interface FileLimit {
  maxBytes: number;
  types: string[];
}
export type FileLimits = Record<'resume' | 'photo', FileLimit>;

/** Used only if a setting row is missing, so the app still behaves safely. */
const FALLBACKS: Record<string, Prisma.JsonValue> = {
  [SETTING_KEYS.IDLE_TIMEOUT_MINUTES]: { SECURITY: 15, default: 480 },
  [SETTING_KEYS.ID_PROOF_TYPES]: ['AADHAAR', 'PAN', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID'],
  [SETTING_KEYS.FILE_LIMITS]: {
    resume: { maxBytes: 5 * 1024 * 1024, types: ['pdf', 'docx', 'doc'] },
    photo: { maxBytes: 2 * 1024 * 1024, types: ['jpeg', 'png', 'webp'] },
  },
  [SETTING_KEYS.ROUND_DURATION]: { min: 15, max: 240 },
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

  /**
   * ID proof types offered in forms (02). A subset of the IdProofType enum: the database
   * enum is the hard limit, this setting chooses which of those are currently accepted.
   */
  idProofTypes(): Promise<string[]> {
    return this.get<string[]>(SETTING_KEYS.ID_PROOF_TYPES);
  }

  fileLimits(): Promise<FileLimits> {
    return this.get<FileLimits & Prisma.JsonObject>(SETTING_KEYS.FILE_LIMITS);
  }

  /** Allowed length of one interview round, in minutes (04: 15–240, configurable). */
  roundDurationMinutes(): Promise<{ min: number; max: number }> {
    return this.get<{ min: number; max: number }>(SETTING_KEYS.ROUND_DURATION);
  }
}
