/** Mirrors the `Role` enum in backend/prisma/schema.prisma. */
export const ROLES = ['SECURITY', 'INTERVIEWER', 'HR', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];
