import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { ExportService } from './export.service';

@Controller('admin/export')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Get('applications')
  async applicationsCsv(
    @Query('from') fromStr: string,
    @Query('to') toStr: string,
    @Res() res: Response,
  ) {
    const from = new Date(fromStr || '2020-01-01');
    const to = new Date(toStr || '2030-12-31');
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      res.status(400).json({ message: 'Invalid date range', code: 'VALIDATION' });
      return;
    }
    const csv = await this.exportService.getApplicationsCsv(from, to);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="applications-${fromStr}-${toStr}.csv"`);
    res.send(csv);
  }

  @Get('hours')
  async hoursCsv(
    @Query('from') fromStr: string,
    @Query('to') toStr: string,
    @Res() res: Response,
  ) {
    const from = new Date(fromStr || '2020-01-01');
    const to = new Date(toStr || '2030-12-31');
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      res.status(400).json({ message: 'Invalid date range', code: 'VALIDATION' });
      return;
    }
    const csv = await this.exportService.getHoursCsv(from, to);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="hours-verified-${fromStr}-${toStr}.csv"`);
    res.send(csv);
  }
}
