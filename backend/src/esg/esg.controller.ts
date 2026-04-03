import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { isFeatureEnabled } from '../config/env.validation';
import { MailService } from '../modules/mail/mail.service';
import type { EsgReportData } from './esg.service';
import { EsgService } from './esg.service';
import { EsgPdfService } from './esg-pdf.service';

type EsgPdfBody = {
  companyId: string;
  from: string;
  to: string;
  includeTopVolunteers?: boolean;
  anonymizeNames?: boolean;
};

type EsgEmailBody = {
  companyId: string;
  from: string;
  to: string;
  recipientEmail: string;
};

@Controller('admin/esg')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class EsgController {
  constructor(
    private readonly esg: EsgService,
    private readonly esgPdf: EsgPdfService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  private ensureEsgEnabled(): void {
    if (!isFeatureEnabled(this.config.get<string>('FEATURE_ESG'))) {
      throw new NotFoundException({ message: 'ESG not enabled', code: 'NOT_FOUND' });
    }
  }

  @Get('data')
  async getData(
    @Query('companyId') companyId: string,
    @Query('from') fromStr: string,
    @Query('to') toStr: string,
  ): Promise<EsgReportData> {
    this.ensureEsgEnabled();
    if (!companyId?.trim()) {
      throw new BadRequestException({ message: 'companyId is required', code: 'VALIDATION' });
    }
    const from = this.parseDateOrThrow(fromStr, 'from');
    const to = this.parseDateOrThrow(toStr, 'to');
    this.validateRange(from, to);
    return this.esg.getCompanyESGData(companyId, from, to);
  }

  @Post('report/pdf')
  @HttpCode(HttpStatus.OK)
  async generatePdf(@Body() body: EsgPdfBody, @Res() res: Response): Promise<void> {
    this.ensureEsgEnabled();
    const from = this.parseDateOrThrow(body.from, 'from');
    const to = this.parseDateOrThrow(body.to, 'to');
    this.validateRange(from, to);

    const includeTopVolunteers = body.includeTopVolunteers !== false;
    const anonymizeNames = body.anonymizeNames === true;
    const data = await this.esg.getCompanyESGData(body.companyId, from, to);
    const transformed = this.transformForPdf(data, { includeTopVolunteers, anonymizeNames });

    res.setTimeout(30000);
    const pdf = await this.esgPdf.generatePDF(transformed);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="ESG-Report.pdf"');
    res.send(pdf);
  }

  @Post('report/email')
  @HttpCode(HttpStatus.OK)
  async sendByEmail(@Body() body: EsgEmailBody): Promise<{ sent: boolean; reason?: string }> {
    this.ensureEsgEnabled();
    const from = this.parseDateOrThrow(body.from, 'from');
    const to = this.parseDateOrThrow(body.to, 'to');
    this.validateRange(from, to);
    if (!body.recipientEmail?.trim()) {
      throw new BadRequestException({ message: 'recipientEmail is required', code: 'VALIDATION' });
    }

    if (!this.mail.isConfigured()) {
      return { sent: false, reason: 'SMTP not configured' };
    }

    const data = await this.esg.getCompanyESGData(body.companyId, from, to);
    const pdf = await this.esgPdf.generatePDF(data);

    const sent = await this.mail.sendEmailWithAttachment(
      body.recipientEmail.trim(),
      `ESG Report — ${data.company.name}`,
      `<p>ESG report for <b>${data.company.name}</b> (${data.period.label}) is attached.</p>`,
      [{ filename: 'ESG-Report.pdf', content: pdf, contentType: 'application/pdf' }],
    );

    return sent ? { sent: true } : { sent: false, reason: 'SMTP send failed' };
  }

  private transformForPdf(
    data: EsgReportData,
    options: { includeTopVolunteers: boolean; anonymizeNames: boolean },
  ): EsgReportData {
    const topVolunteers = options.includeTopVolunteers
      ? data.topVolunteers.map((item, idx) => ({
          ...item,
          name: options.anonymizeNames ? `Volunteer #${idx + 1}` : item.name,
        }))
      : [];

    return {
      ...data,
      topVolunteers,
    };
  }

  private parseDateOrThrow(value: string, field: 'from' | 'to'): Date {
    const parsed = new Date(value);
    if (!value || Number.isNaN(parsed.getTime())) {
      throw new BadRequestException({ message: `Invalid ${field} date`, code: 'VALIDATION' });
    }
    return parsed;
  }

  private validateRange(from: Date, to: Date): void {
    if (from > to) {
      throw new BadRequestException({ message: 'Invalid date range', code: 'VALIDATION' });
    }
  }
}
