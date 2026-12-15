import { Controller } from '@nestjs/common';
import { CandidatesService } from './candidates.service';

/** Endpoints and roles: docs/features/02-candidates.md (section "API"). */
@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}
}
