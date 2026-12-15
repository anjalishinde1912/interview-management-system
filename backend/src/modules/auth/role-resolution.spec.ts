import { Role, RoleSource } from '@prisma/client';
import { normalizePosition, resolveRole } from './role-resolution';

describe('normalizePosition', () => {
  it('ignores case and extra spaces', () => {
    expect(normalizePosition('  Security   Officer ')).toBe('security officer');
  });

  it('returns null for an empty or missing position', () => {
    expect(normalizePosition('   ')).toBeNull();
    expect(normalizePosition(null)).toBeNull();
    expect(normalizePosition(undefined)).toBeNull();
  });
});

describe('resolveRole', () => {
  const base = {
    roleSource: RoleSource.MAPPED,
    currentRole: null,
    mappedRole: null,
    isActiveInterviewer: false,
  };

  it('uses the position mapping', () => {
    expect(resolveRole({ ...base, mappedRole: Role.SECURITY })).toEqual({
      role: Role.SECURITY,
      roleSource: RoleSource.MAPPED,
    });
  });

  it('follows a position change on the next login (old mapped role is replaced)', () => {
    expect(resolveRole({ ...base, currentRole: Role.SECURITY, mappedRole: Role.HR }).role).toBe(Role.HR);
  });

  it('keeps an admin override even when the position maps to another role', () => {
    expect(
      resolveRole({ ...base, roleSource: RoleSource.OVERRIDE, currentRole: Role.ADMIN, mappedRole: Role.HR }),
    ).toEqual({ role: Role.ADMIN, roleSource: RoleSource.OVERRIDE });
  });

  it('gives INTERVIEWER to an active interviewer whose position has no mapping', () => {
    expect(resolveRole({ ...base, isActiveInterviewer: true }).role).toBe(Role.INTERVIEWER);
  });

  it('prefers the position mapping over the interviewer record', () => {
    expect(resolveRole({ ...base, mappedRole: Role.HR, isActiveInterviewer: true }).role).toBe(Role.HR);
  });

  it('gives no role when nothing matches ("No access yet")', () => {
    expect(resolveRole(base)).toEqual({ role: null, roleSource: RoleSource.MAPPED });
  });

  it('removes a role that was mapped before when the new position matches nothing', () => {
    expect(resolveRole({ ...base, currentRole: Role.SECURITY }).role).toBeNull();
  });
});
