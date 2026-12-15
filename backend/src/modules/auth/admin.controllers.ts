import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role, type RoleMapping } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { AuthUser } from '../../common/types/auth-user';
import {
  CreateRoleMappingDto,
  ListUsersQueryDto,
  RoleOverrideDto,
  SetActiveDto,
  UpdateRoleMappingDto,
} from './dto/admin.dto';
import { RoleMappingsService } from './role-mappings.service';
import { UsersService, type UserListItem } from './users.service';

/** Admin › Users (01). */
@Roles(Role.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: ListUsersQueryDto): Promise<UserListItem[]> {
    return this.users.list(query);
  }

  @Patch(':id/role-override')
  setRoleOverride(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RoleOverrideDto,
  ): Promise<UserListItem> {
    return this.users.setRoleOverride(actor, id, dto);
  }

  @Patch(':id/active')
  setActive(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetActiveDto,
  ): Promise<UserListItem> {
    return this.users.setActive(actor, id, dto);
  }
}

/** Admin › Role mappings (01). */
@Roles(Role.ADMIN)
@Controller('role-mappings')
export class RoleMappingsController {
  constructor(private readonly mappings: RoleMappingsService) {}

  @Get()
  list(): Promise<RoleMapping[]> {
    return this.mappings.list();
  }

  @Post()
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateRoleMappingDto): Promise<RoleMapping> {
    return this.mappings.create(actor, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleMappingDto,
  ): Promise<RoleMapping> {
    return this.mappings.update(actor, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.mappings.remove(actor, id);
  }
}
