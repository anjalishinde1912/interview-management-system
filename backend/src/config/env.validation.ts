import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum NodeEnv {
  Development = 'development',
  Test = 'test',
  Production = 'production',
}

/** Every environment variable the API reads. The app refuses to start if one is invalid. */
export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  REDIS_HOST = 'localhost';

  @IsInt()
  REDIS_PORT: number = 6379;

  @IsString()
  FRONTEND_URL = 'http://localhost:5173';

  @IsString()
  OFFICE_TIMEZONE = 'Asia/Kolkata';

  @IsString()
  @MinLength(32)
  SESSION_SECRET: string;

  @IsString()
  @MinLength(32)
  ACTION_TOKEN_SECRET: string;

  // Company SSO (OIDC). Optional until feature 01 is built.
  @IsOptional()
  @IsString()
  OIDC_ISSUER_URL?: string;

  @IsOptional()
  @IsString()
  OIDC_CLIENT_ID?: string;

  @IsOptional()
  @IsString()
  OIDC_CLIENT_SECRET?: string;

  @IsOptional()
  @IsString()
  OIDC_REDIRECT_URI?: string;

  /** ID-token or userinfo claim that holds the organization position (01, open question 1). */
  @IsString()
  OIDC_POSITION_CLAIM = 'jobTitle';

  /** Local sign-in without SSO, for development only. Refused when NODE_ENV=production. */
  // Read the raw value: implicit conversion would turn the string 'false' into true.
  @Transform(({ obj }: { obj: Record<string, unknown> }) => obj.AUTH_DEV_LOGIN === true || obj.AUTH_DEV_LOGIN === 'true')
  @IsBoolean()
  AUTH_DEV_LOGIN = false;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (validated.NODE_ENV === NodeEnv.Production && validated.AUTH_DEV_LOGIN) {
    throw new Error('Invalid environment configuration:\n  AUTH_DEV_LOGIN must not be enabled in production');
  }
  if (errors.length > 0) {
    const details = errors
      .map((e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('\n  ');
    throw new Error(`Invalid environment configuration:\n  ${details}`);
  }
  return validated;
}
