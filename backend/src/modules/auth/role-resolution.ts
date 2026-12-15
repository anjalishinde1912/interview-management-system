import { Role, RoleSource } from '@prisma/client';

/**
 * Positions are compared ignoring case and extra spaces (01, edge cases).
 * Returns null for an empty or missing position.
 */
export function normalizePosition(position: string | null | undefined): string | null {
  const normalized = (position ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  return normalized === '' ? null : normalized;
}

export interface RoleInputs {
  /** The user's stored role source; OVERRIDE means an admin set the role. */
  roleSource: RoleSource;
  /** The user's stored role (used only when roleSource is OVERRIDE). */
  currentRole: Role | null;
  /** The role mapped from the user's position, if any mapping matches. */
  mappedRole: Role | null;
  /** The user has an active interviewer record (feature 03). */
  isActiveInterviewer: boolean;
}

export interface ResolvedRole {
  role: Role | null;
  roleSource: RoleSource;
}

/**
 * Role precedence, applied at every login and when an override is cleared:
 *   1. an admin override always wins;
 *   2. otherwise the position mapping;
 *   3. otherwise INTERVIEWER, if HR added the person as an active interviewer (01 open question 2,
 *      decided by feature 03: "adding someone as an interviewer gives them the INTERVIEWER role");
 *   4. otherwise no role → "No access yet".
 */
export function resolveRole(input: RoleInputs): ResolvedRole {
  if (input.roleSource === RoleSource.OVERRIDE && input.currentRole) {
    return { role: input.currentRole, roleSource: RoleSource.OVERRIDE };
  }
  if (input.mappedRole) return { role: input.mappedRole, roleSource: RoleSource.MAPPED };
  if (input.isActiveInterviewer) return { role: Role.INTERVIEWER, roleSource: RoleSource.MAPPED };
  return { role: null, roleSource: RoleSource.MAPPED };
}
