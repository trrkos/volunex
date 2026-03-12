import { Test, TestingModule } from '@nestjs/testing';
import { ExportService } from './export.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ExportService', () => {
  let service: ExportService;
  let applicationFindMany: jest.Mock;
  let hourEntryFindMany: jest.Mock;

  const from = new Date('2024-01-01');
  const to = new Date('2024-12-31');

  const applicationRow = {
    appliedDate: new Date('2024-06-15'),
    volunteer: { name: 'Vol', email: 'v@test.local' },
    opportunity: { title: 'Opp', organizationName: 'Org', date: new Date('2024-06-15') },
    status: 'APPROVED',
  };

  const hourEntryRow = {
    date: new Date('2024-06-15'),
    volunteer: { name: 'Vol', email: 'v@test.local' },
    opportunity: { title: 'Opp', organizationName: 'Org' },
    hours: 2,
    note: 'Note',
  };

  beforeEach(async () => {
    applicationFindMany = jest.fn().mockResolvedValue([applicationRow]);
    hourEntryFindMany = jest.fn().mockResolvedValue([hourEntryRow]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExportService,
        {
          provide: PrismaService,
          useValue: {
            application: { findMany: applicationFindMany },
            hourEntry: { findMany: hourEntryFindMany },
          },
        },
      ],
    }).compile();

    service = module.get(ExportService);
  });

  describe('getApplicationsCsv', () => {
    it('filters by companyId when provided', async () => {
      await service.getApplicationsCsv(from, to, 'company-123');

      expect(applicationFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            appliedDate: { gte: from, lte: to },
            volunteer: { companyId: 'company-123' },
          }),
        }),
      );
    });

    it('does not add volunteer filter when companyId is undefined', async () => {
      await service.getApplicationsCsv(from, to);

      expect(applicationFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { appliedDate: { gte: from, lte: to } },
        }),
      );
    });
  });

  describe('getHoursCsv', () => {
    it('filters by companyId when provided', async () => {
      await service.getHoursCsv(from, to, 'company-456');

      expect(hourEntryFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            date: { gte: from, lte: to },
            status: 'VERIFIED',
            volunteer: { companyId: 'company-456' },
          }),
        }),
      );
    });

    it('does not add volunteer filter when companyId is undefined', async () => {
      await service.getHoursCsv(from, to);

      expect(hourEntryFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            date: { gte: from, lte: to },
            status: 'VERIFIED',
          },
        }),
      );
    });
  });
});
