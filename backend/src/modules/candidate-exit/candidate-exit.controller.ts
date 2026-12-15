import { Controller } from '@nestjs/common';
import { CandidateExitService } from './candidate-exit.service';

/** Endpoints and roles: docs/features/08-candidate-exit.md (section "API"). */
@Controller('exit')
export class CandidateExitController {
  constructor(private readonly candidateExitService: CandidateExitService) {}
}
