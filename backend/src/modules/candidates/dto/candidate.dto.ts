import { IdProofType, VisitStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { normaliseLast4 } from '../id-proof';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** Trims, and turns an empty string into null so optional fields can be cleared. */
const trimOrNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const t = value.trim();
  return t === '' ? null : t;
};
const last4 = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const v = normaliseLast4(value);
  return v === '' ? null : v;
};

/**
 * When the candidate is expected, in the office time zone. Stored as the visit plus its first round;
 * interviewers are added to the round later (feature 04).
 */
export class VisitSlotDto {
  /** Office date, YYYY-MM-DD. */
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'visit.date must be YYYY-MM-DD' })
  date: string;

  /** Office time, HH:mm (24-hour). */
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'visit.time must be HH:mm (24-hour)' })
  time: string;

  /** Expected length of the interview. Bounds come from the settings, checked in the service. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24 * 60)
  durationMinutes: number;
}

/**
 * Required: fullName, phone, positionApplied (02, Data).
 * ID proof is optional for HR; security must record it at entry if missing (05).
 * The phone is normalised to E.164 and the ID pair is format-checked in the service.
 */
export class CreateCandidateDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  fullName: string;

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  phone: string;

  @IsOptional()
  @Transform(trimOrNull)
  @IsEmail()
  @MaxLength(254)
  email?: string | null;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  positionApplied: string;

  @IsOptional()
  @IsEnum(IdProofType)
  idProofType?: IdProofType | null;

  /** Last 4 characters only. Anything longer is rejected: we never store a full ID number. */
  @IsOptional()
  @Transform(last4)
  @IsString()
  @MaxLength(4, { message: 'idProofLast4: enter only the last 4 characters of the ID, never the full number' })
  idProofLast4?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /** Optional: schedule (or, on edit, reschedule) the candidate's visit. */
  @IsOptional()
  @ValidateNested()
  @Type(() => VisitSlotDto)
  visit?: VisitSlotDto;
}

/** Every field optional. `null` clears an optional field. */
export class UpdateCandidateDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  fullName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((o: UpdateCandidateDto) => o.email !== null)
  @IsEmail()
  @MaxLength(254)
  email?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  positionApplied?: string;

  @IsOptional()
  @ValidateIf((o: UpdateCandidateDto) => o.idProofType !== null)
  @IsEnum(IdProofType)
  idProofType?: IdProofType | null;

  @IsOptional()
  @Transform(last4)
  @ValidateIf((o: UpdateCandidateDto) => o.idProofLast4 !== null)
  @IsString()
  @MaxLength(4, { message: 'idProofLast4: enter only the last 4 characters of the ID, never the full number' })
  idProofLast4?: string | null;

  @IsOptional()
  @Transform(trimOrNull)
  @ValidateIf((o: UpdateCandidateDto) => o.notes !== null)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /** Optional: schedule (or, on edit, reschedule) the candidate's visit. */
  @IsOptional()
  @ValidateNested()
  @Type(() => VisitSlotDto)
  visit?: VisitSlotDto;
}


export const VISIT_STATUS_FILTERS = [...Object.values(VisitStatus), 'NONE'] as const;
export type VisitStatusFilter = (typeof VISIT_STATUS_FILTERS)[number];

export class ListCandidatesQueryDto {
  /** Part of the name or email, or digits of the phone (e.g. its last 4). */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  /**
   * Status of the visit shown for each candidate: the visit on `date` if given, otherwise the latest.
   * NONE = no visit.
   */
  @IsOptional()
  @IsIn(VISIT_STATUS_FILTERS)
  status?: VisitStatusFilter;

  /** Only candidates with a visit on this office date (YYYY-MM-DD). */
  @IsOptional()
  @IsISO8601({ strict: true })
  @MaxLength(10)
  date?: string;

  /** true = list archived candidates instead of active ones. */
  @IsOptional()
  @Transform(({ obj }: { obj: Record<string, unknown> }) =>
    obj.archived === undefined ? undefined : obj.archived === 'true' || obj.archived === true,
  )
  @IsBoolean()
  archived?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 25;
}

export class DuplicatesQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(254)
  email?: string;

  /** The candidate being edited, so it does not match itself. */
  @IsOptional()
  @IsUUID()
  excludeId?: string;
}

export const FILE_KINDS = ['resume', 'photo'] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export class UploadFileDto {
  @IsIn(FILE_KINDS)
  kind: FileKind;
}
