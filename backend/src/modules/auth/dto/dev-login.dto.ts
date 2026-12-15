import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Development-only sign-in. The position goes through the same role mapping as SSO.
 * An existing user may send only the email (login); a new user must also send a name (sign up).
 */
export class DevLoginDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  position?: string;
}

/** Development-only: asks whether an account exists for this email. */
export class DevLoginCheckDto {
  @IsEmail()
  email: string;
}
