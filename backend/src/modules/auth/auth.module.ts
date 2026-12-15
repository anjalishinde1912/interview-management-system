import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { RoleMappingsController, UsersController } from './admin.controllers';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OidcService } from './oidc.service';
import { RoleMappingsService } from './role-mappings.service';
import { UsersService } from './users.service';

/**
 * Feature 01: see docs/features/01-auth.md
 * Sessions live in common/session (shared with AuthGuard and RealtimeGateway).
 */
@Module({
  imports: [NotificationsModule],
  controllers: [AuthController, UsersController, RoleMappingsController],
  providers: [AuthService, OidcService, UsersService, RoleMappingsService],
  exports: [AuthService],
})
export class AuthModule {}
