import { Controller } from '@nestjs/common';
import { DashboardService } from './dashboard.service';

/** Endpoints and roles: docs/features/09-dashboard.md (section "API"). */
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}
}
