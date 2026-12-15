import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { AllowNoRole } from '../../common/decorators/allow-no-role.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { SESSION_COOKIE, SessionService } from '../../common/session/session.service';
import type { AuthUser } from '../../common/types/auth-user';
import { AuthService } from './auth.service';
import { DevLoginCheckDto, DevLoginDto } from './dto/dev-login.dto';
import { OIDC_PENDING_COOKIE, OIDC_PENDING_MAX_AGE_MS, OidcService } from './oidc.service';

/** Endpoints and roles: docs/features/01-auth.md (section "API"). */
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly oidc: OidcService,
    private readonly sessions: SessionService,
    private readonly config: ConfigService,
  ) {}

  /** Which sign-in methods the login page should show. */
  @Public()
  @Get('options')
  options(): { sso: boolean; devLogin: boolean } {
    return { sso: this.oidc.isConfigured(), devLogin: this.devLoginEnabled() };
  }

  /** Redirects to the company identity provider. */
  @Public()
  @Get('login')
  async login(@Res() res: Response): Promise<void> {
    if (!this.oidc.isConfigured()) return this.redirectToLogin(res, 'sso_not_configured');
    try {
      const { redirectUrl, pendingCookie } = await this.oidc.startLogin();
      res.cookie(OIDC_PENDING_COOKIE, pendingCookie, {
        ...this.cookieOptions(),
        path: '/api/auth',
        maxAge: OIDC_PENDING_MAX_AGE_MS,
      });
      res.redirect(redirectUrl);
    } catch (error) {
      this.logger.error(`SSO login could not start: ${(error as Error).message}`);
      this.redirectToLogin(res, 'sso_failed');
    }
  }

  /** The identity provider sends the browser back here with a code. */
  @Public()
  @Get('callback')
  async callback(@Req() req: Request, @Res() res: Response): Promise<void> {
    const pending = (req.cookies as Record<string, string>)[OIDC_PENDING_COOKIE];
    res.clearCookie(OIDC_PENDING_COOKIE, { ...this.cookieOptions(), path: '/api/auth' });
    try {
      const query = req.originalUrl.split('?')[1] ?? '';
      const profile = await this.oidc.finishLogin(query, pending);
      const user = await this.authService.signIn(profile);
      await this.startSession(res, user.id);
      res.redirect(`${this.frontendUrl()}/`);
    } catch (error) {
      if (error instanceof ForbiddenException) return this.redirectToLogin(res, 'account_deactivated');
      this.logger.error(`SSO callback failed: ${(error as Error).message}`);
      this.redirectToLogin(res, 'sso_failed');
    }
  }

  /**
   * Development only: tells the login page whether to show "Login" (account exists)
   * or "Sign up" (new account). Reveals whether an email is registered, so never enable in production.
   */
  @Public()
  @Post('dev-login/check')
  @HttpCode(HttpStatus.OK)
  async devLoginCheck(@Body() dto: DevLoginCheckDto): Promise<{ exists: boolean; name: string | null }> {
    if (!this.devLoginEnabled()) throw new NotFoundException();
    const existing = await this.authService.findByEmail(dto.email);
    return { exists: existing !== null, name: existing?.name ?? null };
  }

  /**
   * Development only (AUTH_DEV_LOGIN=true). Login: an existing user sends only the email and keeps
   * their stored name and position. Sign up: a new user sends email, name and position.
   */
  @Public()
  @Post('dev-login')
  async devLogin(
    @Body() dto: DevLoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthUser> {
    if (!this.devLoginEnabled()) throw new NotFoundException();
    const existing = await this.authService.findByEmail(dto.email);
    if (!existing && !dto.name?.trim()) {
      throw new BadRequestException('No account for this email. Sign up with your name and position.');
    }
    const user = await this.authService.signIn({
      email: dto.email,
      name: dto.name?.trim() || existing!.name,
      position: dto.position !== undefined ? dto.position : (existing?.position ?? null),
    });
    await this.startSession(res, user.id);
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }

  @AllowNoRole()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.sessions.revoke((req.cookies as Record<string, string>)[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  @AllowNoRole()
  @Get('me')
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  private async startSession(res: Response, userId: string): Promise<void> {
    const token = await this.sessions.create(userId);
    // No maxAge: a browser-session cookie. The server enforces the idle timeout.
    res.cookie(SESSION_COOKIE, token, this.cookieOptions());
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax', // must survive the top-level redirect back from the identity provider
      secure: this.config.get<string>('NODE_ENV') === 'production',
      path: '/',
    };
  }

  private devLoginEnabled(): boolean {
    return this.config.get<boolean>('AUTH_DEV_LOGIN') === true;
  }

  private frontendUrl(): string {
    return this.config.getOrThrow<string>('FRONTEND_URL').replace(/\/$/, '');
  }

  private redirectToLogin(res: Response, error: string): void {
    res.redirect(`${this.frontendUrl()}/login?error=${encodeURIComponent(error)}`);
  }
}
