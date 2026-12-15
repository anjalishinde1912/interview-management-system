import { Controller } from '@nestjs/common';
import { InterviewersService } from './interviewers.service';

/** Endpoints and roles: docs/features/03-interviewers.md (section "API"). */
@Controller('interviewers')
export class InterviewersController {
  constructor(private readonly interviewersService: InterviewersService) {}
}
