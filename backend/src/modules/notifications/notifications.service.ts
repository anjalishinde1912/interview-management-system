import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { NotificationType } from '@prisma/client';
import type { Queue } from 'bullmq';
import { QUEUES } from '../../common/queue/queues';

export interface SendNotificationInput {
  type: NotificationType;
  recipientUserIds: string[];
  /** Template data. Never personal data such as phone, ID or resume. */
  data: Record<string, unknown>;
  /** Unique per message, e.g. `OVERDUE_FIRST:{interviewId}:{expectedEndAt}`. */
  dedupeKey: string;
}

/**
 * The only way other features send messages (feature 10, §5.1).
 * `send` only enqueues; it never blocks the request that triggered it.
 */
@Injectable()
export class NotificationsService {
  constructor(@InjectQueue(QUEUES.NOTIFICATIONS) private readonly queue: Queue) {}

  async send(input: SendNotificationInput): Promise<void> {
    await this.queue.add(input.type, input, {
      removeOnComplete: true,
      removeOnFail: false,
    });
  }
}
