import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type RoleMapping } from '@prisma/client';
import { writeAudit } from '../../common/audit/audit';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/types/auth-user';
import type { CreateRoleMappingDto, UpdateRoleMappingDto } from './dto/admin.dto';
import { normalizePosition } from './role-resolution';

/**
 * Admin › Role mappings (01): organization position → role.
 * Changes apply to each user at their next sign-in.
 */
@Injectable()
export class RoleMappingsService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<RoleMapping[]> {
    return this.prisma.roleMapping.findMany({ orderBy: [{ role: 'asc' }, { position: 'asc' }] });
  }

  async create(actor: AuthUser, dto: CreateRoleMappingDto): Promise<RoleMapping> {
    const position = this.requirePosition(dto.position);
    return this.uniquePosition(position, () =>
      this.prisma.$transaction(async (tx) => {
        const created = await tx.roleMapping.create({ data: { position, role: dto.role } });
        await writeAudit(tx, {
          type: 'ROLE_MAPPING_CREATED',
          actorUserId: actor.id,
          data: { position, role: dto.role },
        });
        return created;
      }),
    );
  }

  async update(actor: AuthUser, id: string, dto: UpdateRoleMappingDto): Promise<RoleMapping> {
    const position = dto.position === undefined ? undefined : this.requirePosition(dto.position);
    return this.uniquePosition(position ?? '', () =>
      this.prisma.$transaction(async (tx) => {
        const before = await tx.roleMapping.findUnique({ where: { id } });
        if (!before) throw new NotFoundException('Role mapping not found');
        const updated = await tx.roleMapping.update({
          where: { id },
          data: { position, role: dto.role },
        });
        await writeAudit(tx, {
          type: 'ROLE_MAPPING_UPDATED',
          actorUserId: actor.id,
          data: {
            from: { position: before.position, role: before.role },
            to: { position: updated.position, role: updated.role },
          },
        });
        return updated;
      }),
    );
  }

  async remove(actor: AuthUser, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.roleMapping.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Role mapping not found');
      await tx.roleMapping.delete({ where: { id } });
      await writeAudit(tx, {
        type: 'ROLE_MAPPING_DELETED',
        actorUserId: actor.id,
        data: { position: before.position, role: before.role },
      });
    });
  }

  private requirePosition(value: string): string {
    const position = normalizePosition(value);
    if (!position) throw new ConflictException('Position must not be empty');
    return position;
  }

  private async uniquePosition<T>(position: string, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`A mapping for "${position}" already exists`);
      }
      throw error;
    }
  }
}
