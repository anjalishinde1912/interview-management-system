import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Development-only sign-in. The position goes through the same role mapping as SSO. */
export class DevLoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  position?: string;
}
