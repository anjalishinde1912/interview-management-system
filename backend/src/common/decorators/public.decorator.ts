import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Opts a route out of the global deny-by-default auth guard.
 * Only allowed on: health check, SSO login/callback, and the signed email action links (/a/:token).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
