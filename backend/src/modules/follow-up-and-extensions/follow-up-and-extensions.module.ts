import { Module } from '@nestjs/common';
import { FollowUpAndExtensionsController } from './follow-up-and-extensions.controller';
import { FollowUpAndExtensionsService } from './follow-up-and-extensions.service';

/** Feature 07: see docs/features/07-follow-up-and-extensions.md */
@Module({
  controllers: [FollowUpAndExtensionsController],
  providers: [FollowUpAndExtensionsService],
  exports: [FollowUpAndExtensionsService],
})
export class FollowUpAndExtensionsModule {}
