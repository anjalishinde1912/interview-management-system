import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoleSource, type Role } from '@prisma/client';
import { writeAudit } from '../../common/audit/audit';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeGateway } from '../../common/realtime/realtime.gateway';
import { SessionService } from '../../common/session/session.service';
import type { AuthUser } from '../../common/types/auth-user';
import { AuthService } from './auth.service';
import type { ListUsersQueryDto, RoleOverrideDto, SetActiveDto } from './dto/admin.dto';

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  position: true,
  role: true,
  roleSource: true,
  roleOverrideReason: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type UserListItem = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

/** Admin › Users (01). ADMIN only; enforced on the controller. */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly realtime: RealtimeGateway,
  ) {}

  list(query: ListUsersQueryDto): Promise<UserListItem[]> {
    const search = query.search?.trim();
    return this.prisma.user.findMany({
      where: {
        ...(search && {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { position: { contains: search, mode: 'insensitive' } },
          ],
        }),
        ...(query.role && { role: query.role === 'NONE' ? null : query.role }),
        ...(query.active !== undefined && { isActive: query.active }),
      },
      select: USER_SELECT,
      orderBy: [{ role: { sort: 'asc', nulls: 'first' } }, { name: 'asc' }],
      take: 500,
    });
  }

  /** Sets an admin override, or clears it and goes back to the position mapping. Reason required. */
  async setRoleOverride(actor: AuthUser, userId: string, dto: RoleOverrideDto): Promise<UserListItem> {
    if (actor.id === userId) {
      throw new BadRequestException('You cannot change your own role. Ask another admin.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, include: { interviewer: true } });
      if (!user) throw new NotFoundException('User not found');

      let next: { role: Role | null; roleSource: RoleSource; roleOverrideReason: string | null };
      if (dto.role) {
        next = { role: dto.role, roleSource: RoleSource.OVERRIDE, roleOverrideReason: dto.reason };
      } else {
        const resolved = await this.auth.resolveForPosition(tx, user.position, {
          roleSource: RoleSource.MAPPED,
          currentRole: null,
          isActiveInterviewer: user.interviewer?.isActive ?? false,
        });
        next = { ...resolved, roleOverrideReason: null };
      }

      const saved = await tx.user.update({ where: { id: userId }, data: next, select: USER_SELECT });
      await writeAudit(tx, {
        type: 'ROLE_CHANGED',
        actorUserId: actor.id,
        subjectUserId: userId,
        data: {
          from: user.role,
          to: saved.role,
          source: dto.role ? 'ADMIN_OVERRIDE' : 'OVERRIDE_CLEARED',
          reason: dto.reason,
        },
      });
      return saved;
    });

    // Rejoin socket rooms with the new role.
    this.realtime.disconnectUser(userId);
    return updated;
  }

  /** Activates or deactivates a user. Deactivation signs them out everywhere at once. */
  async setActive(actor: AuthUser, userId: string, dto: SetActiveDto): Promise<UserListItem> {
    if (actor.id === userId && !dto.isActive) {
      throw new BadRequestException('You cannot deactivate your own account.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');
      const saved = await tx.user.update({
        where: { id: userId },
        data: { isActive: dto.isActive },
        select: USER_SELECT,
      });
      if (user.isActive !== dto.isActive) {
        await writeAudit(tx, {
          type: dto.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
          actorUserId: actor.id,
          subjectUserId: userId,
          data: { reason: dto.reason ?? null },
        });
      }
      return saved;
    });

    if (!dto.isActive) {
      await this.sessions.revokeAllForUser(userId);
      this.realtime.disconnectUser(userId);
    }
    return updated;
  }
}
