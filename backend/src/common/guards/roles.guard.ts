import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@prisma/client';
import { ALLOW_NO_ROLE_KEY } from '../decorators/allow-no-role.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthenticatedRequest } from '../types/auth-user';

/**
 * Runs after AuthGuard.
 * - A signed-in user with no role gets 403 "No access yet" on every non-public route,
 *   except routes marked @AllowNoRole() (/auth/me, /auth/logout).
 * - Routes with @Roles(...) allow only those roles.
 * Row-level scoping ("own" interviews etc.) is done in the services, not here.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;

    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user?.role) {
      if (user && this.reflector.getAllAndOverride<boolean>(ALLOW_NO_ROLE_KEY, targets)) return true;
      throw new ForbiddenException('No access yet');
    }

    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (!required || required.length === 0) return true;

    if (!required.includes(user.role)) throw new ForbiddenException();
    return true;
  }
}
