import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { NotFoundException } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { isFeatureEnabled } from '../../config/env.validation';
import { ExportService } from './export.service';

@Controller('admin/export')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ExportController {
  constructor(
    private readonly exportService: ExportService,
    private readonly config: ConfigService,
  ) {}

  private ensureEsgEnabled(): void {
    if (!isFeatureEnabled(this.config.get<string>('FEATURE_ESG'))) {
      throw new NotFoundException({ message: 'ESG export not enabled', code: 'NOT_FOUND' });
    }
  }

  @Get('applications')
  async applicationsCsv(
    @Query('from') fromStr: string,
    @Query('to') toStr: string,
    @Query('companyId') companyId: string | undefined,
    @Res() res: Response,
  ) {
    this.ensureEsgEnabled();
    const from = new Date(fromStr || '2020-01-01');
    const to = new Date(toStr || '2030-12-31');
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      res.status(400).json({ message: 'Invalid date range', code: 'VALIDATION' });
      return;
    }
    const csv = await this.exportService.getApplicationsCsv(from, to, companyId || undefined);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="applications-${fromStr}-${toStr}.csv"`);
    res.send(csv);
  }

  @Get('hours')
  async hoursCsv(
    @Query('from') fromStr: string,
    @Query('to') toStr: string,
    @Query('companyId') companyId: string | undefined,
    @Res() res: Response,
  ) {
    this.ensureEsgEnabled();
    const from = new Date(fromStr || '2020-01-01');
    const to = new Date(toStr || '2030-12-31');
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      res.status(400).json({ message: 'Invalid date range', code: 'VALIDATION' });
      return;
    }
    const csv = await this.exportService.getHoursCsv(from, to, companyId || undefined);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="hours-verified-${fromStr}-${toStr}.csv"`);
    res.send(csv);
  }
}
