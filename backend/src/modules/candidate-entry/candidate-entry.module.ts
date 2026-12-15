import { Module } from '@nestjs/common';
import { CandidateEntryController } from './candidate-entry.controller';
import { CandidateEntryService } from './candidate-entry.service';

/** Feature 05: see docs/features/05-candidate-entry.md */
@Module({
  controllers: [CandidateEntryController],
  providers: [CandidateEntryService],
  exports: [CandidateEntryService],
})
export class CandidateEntryModule {}
