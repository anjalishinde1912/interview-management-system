import { Module } from '@nestjs/common';
import { InterviewersController } from './interviewers.controller';
import { InterviewersService } from './interviewers.service';

/** Feature 03: see docs/features/03-interviewers.md */
@Module({
  controllers: [InterviewersController],
  providers: [InterviewersService],
  exports: [InterviewersService],
})
export class InterviewersModule {}
