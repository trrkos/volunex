import { Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationStatus, HourEntryStatus, UserStatus } from '@prisma/client';
import { PrismaService } from '../modules/prisma/prisma.service';

type CompanySettings = {
  industry?: unknown;
  logoUrl?: unknown;
  employeesCount?: unknown;
};

export type EsgReportData = {
  company: {
    id: string;
    name: string;
    industry: string;
    logoUrl: string | null;
    employeesCount: number;
  };
  period: {
    from: string;
    to: string;
    label: string;
  };
  summary: {
    totalVolunteers: number;
    totalHours: number;
    totalProjects: number;
    totalCertificates: number;
    avgHoursPerVolunteer: number;
    volunteerParticipationRate: number;
  };
  categoriesBreakdown: Array<{
    category: string;
    hours: number;
    volunteers: number;
    percentOfTotal: number;
  }>;
  monthlyDynamics: Array<{
    month: string;
    hours: number;
    volunteers: number;
    newProjects: number;
  }>;
  topVolunteers: Array<{
    name: string;
    hours: number;
    projects: number;
    certificates: number;
  }>;
  sdgAlignment: Array<{
    goal: string;
    number: number;
    hours: number;
    icon: string;
  }>;
  impactMetrics: {
    co2Prevented: number;
    mealsEquivalent: number;
    treesEquivalent: number;
  };
};

const SDG_MAPPING: Array<{ matcher: RegExp; number: number; goal: string; icon: string }> = [
  { matcher: /(education|school|mentor|обуч|образов)/i, number: 4, goal: 'Quality Education', icon: '🎓' },
  { matcher: /(health|med|care|здоров)/i, number: 3, goal: 'Good Health and Well-being', icon: '💚' },
  { matcher: /(hunger|food|meal|еда|продукт)/i, number: 2, goal: 'Zero Hunger', icon: '🍽️' },
  { matcher: /(clean|water|eco|park|tree|nature|эколог|природ)/i, number: 13, goal: 'Climate Action', icon: '🌱' },
  { matcher: /(city|urban|community|город|сообществ)/i, number: 11, goal: 'Sustainable Cities', icon: '🏙️' },
];

@Injectable()
export class EsgService {
  constructor(private readonly prisma: PrismaService) {}

  async getCompanyESGData(companyId: string, from: Date, to: Date): Promise<EsgReportData> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, settings: true },
    });
    if (!company) {
      throw new NotFoundException({ message: 'Company not found', code: 'NOT_FOUND' });
    }

    const settings = this.asCompanySettings(company.settings);
    const countedEmployees = await this.prisma.user.count({
      where: { companyId, status: UserStatus.ACTIVE },
    });
    const employeesFromSettings = this.asPositiveInt(settings.employeesCount);
    const employeesCount = employeesFromSettings ?? countedEmployees;

    const [hourEntries, certificates, newProjectsByMonth, companyUsers, companyApplications] =
      await Promise.all([
        this.prisma.hourEntry.findMany({
          where: {
            status: HourEntryStatus.VERIFIED,
            date: { gte: from, lte: to },
            volunteer: { companyId },
          },
          select: {
            volunteerId: true,
            opportunityId: true,
            hours: true,
            date: true,
            volunteer: { select: { name: true } },
            opportunity: { select: { category: true } },
          },
        }),
        this.prisma.certificate.findMany({
          where: {
            issuedAt: { gte: from, lte: to },
            volunteer: { companyId },
          },
          select: { volunteerId: true },
        }),
        this.prisma.opportunity.findMany({
          where: {
            createdAt: { gte: from, lte: to },
            organizer: { companyId },
          },
          select: { createdAt: true },
        }),
        this.prisma.user.findMany({
          where: { companyId, status: UserStatus.ACTIVE },
          select: { id: true, name: true },
        }),
        this.prisma.application.findMany({
          where: {
            status: { in: [ApplicationStatus.APPROVED, ApplicationStatus.COMPLETED] },
            createdAt: { gte: from, lte: to },
            volunteer: { companyId },
          },
          select: { volunteerId: true },
        }),
      ]);

    const companyUserIds = new Set(companyUsers.map((u) => u.id));
    const volunteerIdsWithHours = new Set(hourEntries.map((e) => e.volunteerId));
    const totalVolunteers = volunteerIdsWithHours.size;
    const totalHours = this.round2(hourEntries.reduce((sum, e) => sum + Number(e.hours), 0));
    const totalProjects = new Set(hourEntries.map((e) => e.opportunityId)).size;
    const totalCertificates = certificates.length;
    const avgHoursPerVolunteer = totalVolunteers > 0 ? this.round2(totalHours / totalVolunteers) : 0;
    const activeParticipants = new Set(companyApplications.map((a) => a.volunteerId));
    const participationNumerator = new Set([...volunteerIdsWithHours, ...activeParticipants]).size;
    const volunteerParticipationRate =
      employeesCount > 0 ? this.round1((participationNumerator / employeesCount) * 100) : 0;

    const categoriesMap = new Map<string, { hours: number; volunteers: Set<string> }>();
    for (const entry of hourEntries) {
      const category = entry.opportunity?.category ?? 'Other';
      const prev = categoriesMap.get(category) ?? { hours: 0, volunteers: new Set<string>() };
      prev.hours += Number(entry.hours);
      prev.volunteers.add(entry.volunteerId);
      categoriesMap.set(category, prev);
    }

    const categoriesBreakdown = [...categoriesMap.entries()]
      .map(([category, value]) => ({
        category,
        hours: this.round2(value.hours),
        volunteers: value.volunteers.size,
        percentOfTotal: totalHours > 0 ? this.round1((value.hours / totalHours) * 100) : 0,
      }))
      .sort((a, b) => b.hours - a.hours);

    const monthKeys = this.buildMonthKeys(from, to);
    const monthlyMap = new Map(
      monthKeys.map((key) => [key, { month: key, hours: 0, volunteers: new Set<string>(), newProjects: 0 }]),
    );

    for (const entry of hourEntries) {
      const month = this.toMonth(entry.date);
      const current = monthlyMap.get(month);
      if (!current) continue;
      current.hours += Number(entry.hours);
      current.volunteers.add(entry.volunteerId);
    }
    for (const project of newProjectsByMonth) {
      if (!project.createdAt) continue;
      const month = this.toMonth(project.createdAt);
      const current = monthlyMap.get(month);
      if (!current) continue;
      current.newProjects += 1;
    }

    const monthlyDynamics = [...monthlyMap.values()].map((item) => ({
      month: item.month,
      hours: this.round2(item.hours),
      volunteers: item.volunteers.size,
      newProjects: item.newProjects,
    }));

    const certificatesByVolunteer = new Map<string, number>();
    for (const cert of certificates) {
      certificatesByVolunteer.set(cert.volunteerId, (certificatesByVolunteer.get(cert.volunteerId) ?? 0) + 1);
    }

    const volunteerMap = new Map<
      string,
      { name: string; hours: number; projects: Set<string>; certificates: number }
    >();
    for (const entry of hourEntries) {
      if (!companyUserIds.has(entry.volunteerId)) continue;
      const prev = volunteerMap.get(entry.volunteerId) ?? {
        name: entry.volunteer.name,
        hours: 0,
        projects: new Set<string>(),
        certificates: certificatesByVolunteer.get(entry.volunteerId) ?? 0,
      };
      prev.hours += Number(entry.hours);
      prev.projects.add(entry.opportunityId);
      volunteerMap.set(entry.volunteerId, prev);
    }

    const topVolunteers = [...volunteerMap.values()]
      .map((v) => ({
        name: v.name,
        hours: this.round2(v.hours),
        projects: v.projects.size,
        certificates: v.certificates,
      }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 8);

    const sdgMap = new Map<number, { goal: string; number: number; icon: string; hours: number }>();
    for (const category of categoriesBreakdown) {
      const mapping = SDG_MAPPING.find((m) => m.matcher.test(category.category)) ?? {
        number: 11,
        goal: 'Sustainable Communities',
        icon: '🤝',
      };
      const prev = sdgMap.get(mapping.number) ?? { ...mapping, hours: 0 };
      prev.hours += category.hours;
      sdgMap.set(mapping.number, prev);
    }

    const sdgAlignment = [...sdgMap.values()]
      .map((row) => ({
        goal: row.goal,
        number: row.number,
        hours: this.round2(row.hours),
        icon: row.icon,
      }))
      .sort((a, b) => b.hours - a.hours);

    return {
      company: {
        id: company.id,
        name: company.name,
        industry: typeof settings.industry === 'string' ? settings.industry : 'General',
        logoUrl: typeof settings.logoUrl === 'string' ? settings.logoUrl : null,
        employeesCount,
      },
      period: {
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
        label: `${from.toISOString().slice(0, 10)} - ${to.toISOString().slice(0, 10)}`,
      },
      summary: {
        totalVolunteers,
        totalHours,
        totalProjects,
        totalCertificates,
        avgHoursPerVolunteer,
        volunteerParticipationRate,
      },
      categoriesBreakdown,
      monthlyDynamics,
      topVolunteers,
      sdgAlignment,
      impactMetrics: {
        co2Prevented: this.round1(totalHours * 0.5),
        mealsEquivalent: Math.round(totalHours * 2),
        treesEquivalent: this.round1(totalHours / 8),
      },
    };
  }

  private buildMonthKeys(from: Date, to: Date): string[] {
    const current = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
    const end = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 1));
    const months: string[] = [];
    while (current <= end) {
      months.push(`${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`);
      current.setUTCMonth(current.getUTCMonth() + 1);
    }
    return months;
  }

  private toMonth(date: Date): string {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  private round1(value: number): number {
    return Math.round(value * 10) / 10;
  }

  private round2(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private asCompanySettings(value: unknown): CompanySettings {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return value as CompanySettings;
  }

  private asPositiveInt(value: unknown): number | null {
    if (typeof value !== 'number') return null;
    if (!Number.isFinite(value) || value <= 0) return null;
    return Math.round(value);
  }
}
