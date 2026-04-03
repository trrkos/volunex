import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadgesService } from '../badges/badges.service';
import type { GenerateCertificateDto } from './dto/generate-certificate.dto';

export interface CertificateResponse {
  id: string;
  volunteerId: string;
  issuedAt: string;
  periodLabel: string;
  hoursTotal: number;
}

function toCertificateResponse(row: {
  id: string;
  volunteerId: string;
  issuedAt: Date;
  periodLabel: string;
  hoursTotal: unknown;
}): CertificateResponse {
  return {
    id: row.id,
    volunteerId: row.volunteerId,
    issuedAt: row.issuedAt.toISOString(),
    periodLabel: row.periodLabel,
    hoursTotal: Number(row.hoursTotal),
  };
}

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly badgesService: BadgesService,
  ) {}

  async generate(volunteerId: string, dto: GenerateCertificateDto) {
    let start: Date;
    let end: Date;
    if (dto.periodStart && dto.periodEnd) {
      start = new Date(dto.periodStart);
      end = new Date(dto.periodEnd);
    } else {
      const parsed = this.parsePeriodLabel(dto.periodLabel);
      if (!parsed) return { certificate: null };
      start = parsed.start;
      end = parsed.end;
    }
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
      return { certificate: null };
    }

    const entries = await this.prisma.hourEntry.findMany({
      where: {
        volunteerId,
        status: 'VERIFIED',
        date: {
          gte: start,
          lte: end,
        },
      },
    });

    const hoursTotal = entries.reduce((sum, e) => sum + Number(e.hours), 0);
    if (hoursTotal <= 0) {
      return { certificate: null };
    }

    const certificate = await this.prisma.certificate.create({
      data: {
        volunteerId,
        issuedAt: new Date(),
        periodLabel: dto.periodLabel,
        hoursTotal: new Prisma.Decimal(hoursTotal),
      },
    });

    this.badgesService.evaluate(volunteerId).catch(() => {});

    return { certificate: toCertificateResponse(certificate) };
  }

  private parsePeriodLabel(periodLabel: string): { start: Date; end: Date } | null {
    const m = periodLabel.trim().match(/^(\d{4})-(\d{2})$/);
    if (m) {
      const year = parseInt(m[1], 10);
      const month = parseInt(m[2], 10);
      if (month < 1 || month > 12) return null;
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0);
      return { start, end };
    }
    return null;
  }

  async findById(id: string): Promise<CertificateResponse | null> {
    const row = await this.prisma.certificate.findUnique({ where: { id } });
    return row ? toCertificateResponse(row) : null;
  }

  async findByIdWithVolunteerName(id: string): Promise<{ cert: CertificateResponse; volunteerName: string } | null> {
    const row = await this.prisma.certificate.findUnique({
      where: { id },
      include: { volunteer: { select: { name: true } } },
    });
    if (!row) return null;
    const cert = toCertificateResponse(row);
    const volunteerName = (row as typeof row & { volunteer: { name: string } }).volunteer?.name ?? 'Волонтёр';
    return { cert, volunteerName };
  }

  async listForUser(volunteerId: string, limit = 50) {
    const rows = await this.prisma.certificate.findMany({
      where: { volunteerId },
      orderBy: { issuedAt: 'desc' },
      take: limit,
    });
    return { items: rows.map(toCertificateResponse) };
  }
}
