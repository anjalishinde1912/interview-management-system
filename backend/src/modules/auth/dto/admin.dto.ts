import { Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class ListUsersQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  /** A role, or "NONE" for users without a role. */
  @IsOptional()
  @IsIn([...Object.values(Role), 'NONE'])
  role?: Role | 'NONE';

  @IsOptional()
  @Transform(({ obj }: { obj: Record<string, unknown> }) =>
    obj.active === undefined ? undefined : obj.active === 'true' || obj.active === true,
  )
  @IsBoolean()
  active?: boolean;
}

/** Set an override (`role`), or clear it (`role: null`) to go back to the position mapping. */
export class RoleOverrideDto {
  @ValidateIf((o: RoleOverrideDto) => o.role !== null)
  @IsEnum(Role)
  role: Role | null;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;
}

export class SetActiveDto {
  @IsBoolean()
  isActive: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CreateRoleMappingDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  position: string;

  @IsEnum(Role)
  role: Role;
}

export class UpdateRoleMappingDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  position?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
