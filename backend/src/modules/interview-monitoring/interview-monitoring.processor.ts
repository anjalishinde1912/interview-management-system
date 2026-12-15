import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { QUEUES } from '../../common/queue/queues';

@Processor(QUEUES.INTERVIEW_MONITORING)
export class InterviewMonitoringProcessor extends WorkerHost {
  private readonly logger = new Logger(InterviewMonitoringProcessor.name);

  process(job: Job): Promise<void> {
    // TODO(06-interview-monitoring): delayed job at expectedEndAt (+ grace) → re-check the round is
    // still IN_PROGRESS and the visit still IN → create FollowUp, send OVERDUE_FIRST; schedule the
    // second reminder; plus the backup sweeper for missed jobs.
    this.logger.debug(`Received ${job.name} (${job.id})`);
    return Promise.resolve();
  }
}
