import { Controller } from '@nestjs/common';
import { InterviewsService } from './interviews.service';

/** Endpoints and roles: docs/features/04-interviews.md (section "API"). */
@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}
}
