import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './common/guards/auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { PrismaModule } from './common/prisma/prisma.module';
import { RealtimeModule } from './common/realtime/realtime.module';
import { SessionModule } from './common/session/session.module';
import { SettingsModule } from './common/settings/settings.module';
import { StorageModule } from './common/storage/storage.module';
import { validateEnv } from './config/env.validation';
import { HealthController } from './health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { CandidateEntryModule } from './modules/candidate-entry/candidate-entry.module';
import { CandidateExitModule } from './modules/candidate-exit/candidate-exit.module';
import { CandidatesModule } from './modules/candidates/candidates.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { FollowUpAndExtensionsModule } from './modules/follow-up-and-extensions/follow-up-and-extensions.module';
import { InterviewMonitoringModule } from './modules/interview-monitoring/interview-monitoring.module';
import { InterviewersModule } from './modules/interviewers/interviewers.module';
import { InterviewsModule } from './modules/interviews/interviews.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.getOrThrow<string>('REDIS_HOST'),
          port: config.getOrThrow<number>('REDIS_PORT'),
        },
      }),
    }),
    PrismaModule,
    SettingsModule,
    SessionModule,
    RealtimeModule,
    StorageModule,

    // Features, in the suggested build order (docs/features/README.md)
    AuthModule,
    CandidatesModule,
    InterviewersModule,
    InterviewsModule,
    CandidateEntryModule,
    CandidateExitModule,
    NotificationsModule,
    InterviewMonitoringModule,
    FollowUpAndExtensionsModule,
    DashboardModule,
  ],
  controllers: [HealthController],
  providers: [
    // Order matters: authenticate first, then check the role.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
