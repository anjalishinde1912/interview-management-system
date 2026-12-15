import { SetMetadata } from '@nestjs/common';

export const ALLOW_NO_ROLE_KEY = 'allowNoRole';

/**
 * Lets a signed-in user WITHOUT a role reach the route (still requires a session).
 * Only for `/auth/me` and `/auth/logout`, so the app can show "No access yet" and sign out.
 */
export const AllowNoRole = () => SetMetadata(ALLOW_NO_ROLE_KEY, true);
