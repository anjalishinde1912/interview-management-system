import { Module } from '@nestjs/common';
import { CandidateExitController } from './candidate-exit.controller';
import { CandidateExitService } from './candidate-exit.service';

/** Feature 08: see docs/features/08-candidate-exit.md */
@Module({
  controllers: [CandidateExitController],
  providers: [CandidateExitService],
  exports: [CandidateExitService],
})
export class CandidateExitModule {}
