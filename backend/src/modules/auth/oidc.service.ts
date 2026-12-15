import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import * as oidc from 'openid-client';
import type { SignInProfile } from './auth.service';

/** Short-lived cookie that carries the PKCE verifier, state and nonce between login and callback. */
export const OIDC_PENDING_COOKIE = 'ivm_oidc';
export const OIDC_PENDING_MAX_AGE_MS = 10 * 60_000;

interface PendingLogin {
  state: string;
  nonce: string;
  codeVerifier: string;
}

/**
 * Company SSO with OpenID Connect: authorization code flow with PKCE.
 * Works with Azure AD (Entra ID) or Google; the provider is chosen by OIDC_ISSUER_URL.
 */
@Injectable()
export class OidcService {
  private readonly logger = new Logger(OidcService.name);
  private configuration?: Promise<oidc.Configuration>;

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>('OIDC_ISSUER_URL') &&
        this.config.get<string>('OIDC_CLIENT_ID') &&
        this.config.get<string>('OIDC_REDIRECT_URI'),
    );
  }

  /** Returns the identity-provider URL to redirect to, and the signed value for the pending cookie. */
  async startLogin(): Promise<{ redirectUrl: string; pendingCookie: string }> {
    const configuration = await this.getConfiguration();
    const pending: PendingLogin = {
      state: oidc.randomState(),
      nonce: oidc.randomNonce(),
      codeVerifier: oidc.randomPKCECodeVerifier(),
    };
    const url = oidc.buildAuthorizationUrl(configuration, {
      redirect_uri: this.config.getOrThrow<string>('OIDC_REDIRECT_URI'),
      scope: 'openid email profile',
      state: pending.state,
      nonce: pending.nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(pending.codeVerifier),
      code_challenge_method: 'S256',
    });
    return { redirectUrl: url.href, pendingCookie: this.sign(pending) };
  }

  /** Exchanges the code, verifies the ID token and reads email, name and position. */
  async finishLogin(query: string, pendingCookie: string | undefined): Promise<SignInProfile> {
    const pending = this.verify(pendingCookie);
    if (!pending) throw new Error('Missing or invalid login state');

    const configuration = await this.getConfiguration();
    const callbackUrl = new URL(this.config.getOrThrow<string>('OIDC_REDIRECT_URI'));
    callbackUrl.search = query;

    const tokens = await oidc.authorizationCodeGrant(configuration, callbackUrl, {
      pkceCodeVerifier: pending.codeVerifier,
      expectedState: pending.state,
      expectedNonce: pending.nonce,
      idTokenExpected: true,
    });
    const claims: Record<string, unknown> = { ...tokens.claims() };

    const positionClaim = this.config.getOrThrow<string>('OIDC_POSITION_CLAIM');
    if (claims[positionClaim] === undefined && typeof claims.sub === 'string') {
      // Some providers put job title only in the userinfo response.
      const info = await oidc.fetchUserInfo(configuration, tokens.access_token, claims.sub);
      Object.assign(claims, info);
    }

    const email = [claims.email, claims.preferred_username, claims.upn].find(
      (v): v is string => typeof v === 'string' && v.includes('@'),
    );
    if (!email) throw new Error('The identity provider returned no email address');

    const name = typeof claims.name === 'string' && claims.name.trim() ? claims.name : email;
    const rawPosition = claims[positionClaim];
    const position = typeof rawPosition === 'string' ? rawPosition : null;
    return { email, name, position };
  }

  private getConfiguration(): Promise<oidc.Configuration> {
    if (!this.isConfigured()) throw new Error('SSO is not configured');
    this.configuration ??= oidc
      .discovery(
        new URL(this.config.getOrThrow<string>('OIDC_ISSUER_URL')),
        this.config.getOrThrow<string>('OIDC_CLIENT_ID'),
        this.config.get<string>('OIDC_CLIENT_SECRET') || undefined,
      )
      .catch((error: unknown) => {
        this.configuration = undefined; // retry discovery on the next login
        this.logger.error(`OIDC discovery failed: ${(error as Error).message}`);
        throw error;
      });
    return this.configuration;
  }

  private sign(pending: PendingLogin): string {
    const body = Buffer.from(JSON.stringify(pending)).toString('base64url');
    return `${body}.${this.mac(body)}`;
  }

  private verify(value: string | undefined): PendingLogin | null {
    if (!value) return null;
    const [body, mac] = value.split('.');
    if (!body || !mac) return null;
    const expected = Buffer.from(this.mac(body));
    const given = Buffer.from(mac);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
      return JSON.parse(Buffer.from(body, 'base64url').toString()) as PendingLogin;
    } catch {
      return null;
    }
  }

  private mac(body: string): string {
    return createHmac('sha256', this.config.getOrThrow<string>('SESSION_SECRET'))
      .update(body)
      .digest('base64url');
  }
}
