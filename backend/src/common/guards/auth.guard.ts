import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { SESSION_COOKIE, SessionService } from '../session/session.service';
import type { AuthenticatedRequest } from '../types/auth-user';

/**
 * Global guard, deny by default: every HTTP route needs a signed-in user unless marked @Public().
 * The session cookie is checked against the database on every request (role, active flag,
 * role-based idle timeout). WebSocket connections are authenticated in RealtimeGateway.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = (request.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE];
    const result = await this.sessions.check(token);

    if (result.status === 'inactive') throw new ForbiddenException('Your account is deactivated');
    if (result.status === 'none') throw new UnauthorizedException();

    request.user = result.user;
    return true;
  }
}
