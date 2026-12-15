import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { QUEUES } from '../../common/queue/queues';
import type { SendNotificationInput } from './notifications.service';

@Processor(QUEUES.NOTIFICATIONS)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  process(job: Job<SendNotificationInput>): Promise<void> {
    // TODO(10-notifications):
    //  1. re-check current state; drop messages that are no longer true
    //  2. store one Notification row per recipient per channel (dedupeKey is unique)
    //  3. in-app → push to `user:{id}` via RealtimeGateway
    //  4. email → URGENT now; NORMAL held for office hours / grouped in the batch window;
    //     3 retries with backoff, then FAILED
    this.logger.debug(`Received ${job.name} (${job.id}) for ${job.data.recipientUserIds.length} recipient(s)`);
    return Promise.resolve();
  }
}
