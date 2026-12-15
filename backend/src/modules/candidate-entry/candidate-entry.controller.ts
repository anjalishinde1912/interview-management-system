import { Controller } from '@nestjs/common';
import { CandidateEntryService } from './candidate-entry.service';

/** Endpoints and roles: docs/features/05-candidate-entry.md (section "API"). */
@Controller('entry')
export class CandidateEntryController {
  constructor(private readonly candidateEntryService: CandidateEntryService) {}
}
