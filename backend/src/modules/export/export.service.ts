import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

@Injectable()
export class ExportService {
  constructor(private readonly prisma: PrismaService) {}

  async getApplicationsCsv(from: Date, to: Date, companyId?: string | null): Promise<string> {
    const where: { appliedDate: { gte: Date; lte: Date }; volunteer?: { companyId?: string | null } } = {
      appliedDate: { gte: from, lte: to },
    };
    if (companyId) where.volunteer = { companyId };

    const rows = await this.prisma.application.findMany({
      where,
      include: {
        volunteer: { select: { name: true, email: true } },
        opportunity: { select: { title: true, organizationName: true, date: true } },
      },
      orderBy: { appliedDate: 'desc' },
    });

    const header = 'Date,Volunteer Name,Volunteer Email,Opportunity Title,Organization,Opportunity Date,Status';
    const lines = [
      header,
      ...rows.map((r) =>
        [
          r.appliedDate.toISOString().slice(0, 10),
          escapeCsvCell(r.volunteer.name),
          escapeCsvCell(r.volunteer.email),
          escapeCsvCell(r.opportunity.title),
          escapeCsvCell(r.opportunity.organizationName),
          escapeCsvCell(r.opportunity.date),
          r.status,
        ].join(','),
      ),
    ];
    return lines.join('\n');
  }

  async getHoursCsv(from: Date, to: Date, companyId?: string | null): Promise<string> {
    const where: { date: { gte: Date; lte: Date }; status: 'VERIFIED'; volunteer?: { companyId?: string | null } } = {
      date: { gte: from, lte: to },
      status: 'VERIFIED',
    };
    if (companyId) where.volunteer = { companyId };

    const rows = await this.prisma.hourEntry.findMany({
      where,
      include: {
        volunteer: { select: { name: true, email: true } },
        opportunity: { select: { title: true, organizationName: true } },
      },
      orderBy: { date: 'desc' },
    });

    const header = 'Date,Volunteer Name,Volunteer Email,Opportunity Title,Organization,Hours,Note';
    const lines = [
      header,
      ...rows.map((r) =>
        [
          r.date.toISOString().slice(0, 10),
          escapeCsvCell(r.volunteer.name),
          escapeCsvCell(r.volunteer.email),
          escapeCsvCell(r.opportunity.title),
          escapeCsvCell(r.opportunity.organizationName),
          Number(r.hours),
          escapeCsvCell(r.note),
        ].join(','),
      ),
    ];
    return lines.join('\n');
  }
}
