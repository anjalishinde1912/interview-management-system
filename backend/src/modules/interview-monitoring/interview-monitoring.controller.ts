import { Controller } from '@nestjs/common';
import { InterviewMonitoringService } from './interview-monitoring.service';

/** Endpoints and roles: docs/features/06-interview-monitoring.md (section "API"). */
@Controller('monitoring')
export class InterviewMonitoringController {
  constructor(private readonly interviewMonitoringService: InterviewMonitoringService) {}
}
