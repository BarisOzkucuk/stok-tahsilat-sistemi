import { Controller, Get } from '@nestjs/common';
import { Role } from '@stok/shared';
import { Roles } from '../common/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  @Roles(Role.ADMIN, Role.FINANCE)
  summary() {
    return this.dashboard.summary();
  }
}
