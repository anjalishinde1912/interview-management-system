import type { Request } from 'express';
import type { Role } from '@prisma/client';

/** The signed-in user, attached to the request by the auth guard (feature 01). */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  /** null = signed in but no role yet → "No access yet" (403). */
  role: Role | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}
