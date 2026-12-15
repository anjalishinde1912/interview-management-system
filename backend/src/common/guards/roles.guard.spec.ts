import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ALLOW_NO_ROLE_KEY } from '../decorators/allow-no-role.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthUser } from '../types/auth-user';
import { RolesGuard } from './roles.guard';

function contextFor(user: AuthUser | undefined): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function reflectorWith(metadata: Record<string, unknown>): Reflector {
  const reflector = new Reflector();
  jest
    .spyOn(reflector, 'getAllAndOverride')
    .mockImplementation((key: unknown) => metadata[key as string]);
  return reflector;
}

const hrUser: AuthUser = { id: 'u1', email: 'hr@example.com', name: 'HR', role: Role.HR };

describe('RolesGuard', () => {
  it('allows public routes without a user', () => {
    const guard = new RolesGuard(reflectorWith({ [IS_PUBLIC_KEY]: true }));
    expect(guard.canActivate(contextFor(undefined))).toBe(true);
  });

  it('returns 403 "No access yet" for a signed-in user with no role', () => {
    const guard = new RolesGuard(reflectorWith({}));
    expect(() => guard.canActivate(contextFor({ ...hrUser, role: null }))).toThrow(
      new ForbiddenException('No access yet'),
    );
  });

  it('lets a user with no role reach an @AllowNoRole route', () => {
    const guard = new RolesGuard(reflectorWith({ [ALLOW_NO_ROLE_KEY]: true }));
    expect(guard.canActivate(contextFor({ ...hrUser, role: null }))).toBe(true);
  });

  it('still rejects @AllowNoRole routes without a signed-in user', () => {
    const guard = new RolesGuard(reflectorWith({ [ALLOW_NO_ROLE_KEY]: true }));
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(ForbiddenException);
  });

  it('allows any role when the route has no @Roles', () => {
    const guard = new RolesGuard(reflectorWith({}));
    expect(guard.canActivate(contextFor(hrUser))).toBe(true);
  });

  it('allows a role listed in @Roles', () => {
    const guard = new RolesGuard(reflectorWith({ [ROLES_KEY]: [Role.HR, Role.ADMIN] }));
    expect(guard.canActivate(contextFor(hrUser))).toBe(true);
  });

  it('rejects a role not listed in @Roles', () => {
    const guard = new RolesGuard(reflectorWith({ [ROLES_KEY]: [Role.SECURITY] }));
    expect(() => guard.canActivate(contextFor(hrUser))).toThrow(ForbiddenException);
  });
});
