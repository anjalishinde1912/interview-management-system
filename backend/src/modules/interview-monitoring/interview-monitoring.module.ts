import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '../../common/queue/queues';
import { NotificationsModule } from '../notifications/notifications.module';
import { InterviewMonitoringController } from './interview-monitoring.controller';
import { InterviewMonitoringProcessor } from './interview-monitoring.processor';
import { InterviewMonitoringService } from './interview-monitoring.service';

/** Feature 06: see docs/features/06-interview-monitoring.md */
@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.INTERVIEW_MONITORING }), NotificationsModule],
  controllers: [InterviewMonitoringController],
  providers: [InterviewMonitoringService, InterviewMonitoringProcessor],
  exports: [InterviewMonitoringService],
})
export class InterviewMonitoringModule {}
