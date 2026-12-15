import { Controller } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

/** Endpoints and roles: docs/features/10-notifications.md (section "API"). */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}
}
