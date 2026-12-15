import { Controller } from '@nestjs/common';
import { FollowUpAndExtensionsService } from './follow-up-and-extensions.service';

/** Endpoints and roles: docs/features/07-follow-up-and-extensions.md (section "API"). */
@Controller('follow-ups')
export class FollowUpAndExtensionsController {
  constructor(private readonly followUpAndExtensionsService: FollowUpAndExtensionsService) {}
}
