import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CrisisStatus, NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TelegramService } from '../notifications/telegram.service';
import type { CrisisGateway } from './crisis.gateway';
import type { CreateCrisisDto } from './dto/create-crisis.dto';

interface MatchedVolunteer {
  userId: string;
  score: number;
  distanceKm: number;
  skillMatch: number;
  reasons: string[];
}

interface MatchVolunteersResponse {
  matched: MatchedVolunteer[];
  totalFound: number;
}

@Injectable()
export class CrisisService {
  private readonly logger = new Logger(CrisisService.name);
  private readonly mlUrl: string;
  private gateway: CrisisGateway | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly telegram: TelegramService,
  ) {
    this.mlUrl = this.config.get<string>('ML_SERVICE_URL', 'http://localhost:8000');
  }

  setGateway(gw: CrisisGateway): void {
    this.gateway = gw;
  }

  async createCrisis(dto: CreateCrisisDto, createdBy: string) {
    const crisis = await this.prisma.crisis.create({
      data: {
        title: dto.title,
        description: dto.description,
        severity: dto.severity,
        lat: dto.lat ?? null,
        lng: dto.lng ?? null,
        address: dto.address ?? null,
        radiusKm: dto.radiusKm ?? 10,
        organizationId: dto.organizationId,
        createdBy,
        neededCount: dto.neededCount ?? 10,
        requiredSkills: dto.requiredSkills ?? [],
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
      },
      include: { volunteers: true },
    });

    const matchResult = await this.matchVolunteers(crisis.id);

    if (matchResult.matched.length > 0) {
      const volunteerRecords = matchResult.matched.map((m) => ({
        crisisId: crisis.id,
        userId: m.userId,
        status: 'PENDING',
      }));

      await this.prisma.crisisVolunteer.createMany({
        data: volunteerRecords,
        skipDuplicates: true,
      });

      for (const m of matchResult.matched) {
        await this.notifications.create({
          userId: m.userId,
          type: NotificationType.CRISIS_ALERT,
          title: `Срочный вызов: ${crisis.title}`,
          body: `Требуется помощь (${crisis.severity}). ${m.distanceKm.toFixed(1)} км от вас.`,
          link: `/crisis/${crisis.id}`,
        });

        this.gateway?.emitToUser(m.userId, 'crisis:new', {
          crisisId: crisis.id,
          title: crisis.title,
          severity: crisis.severity,
          distanceKm: m.distanceKm,
          message: `Вы подходите для участия (совпадение: ${(m.score * 100).toFixed(0)}%)`,
        });
      }
    }

    void this.telegram.sendMessage(
      `🚨 <b>Новый кризис</b>\n${crisis.title} (${crisis.severity})\nТребуется волонтёров: ${crisis.neededCount}\nНайдено подходящих: ${matchResult.totalFound}`,
    );

    const full = await this.prisma.crisis.findUnique({
      where: { id: crisis.id },
      include: { volunteers: { include: { user: { select: { id: true, name: true, skills: true } } } } },
    });

    return full;
  }

  async matchVolunteers(crisisId: string): Promise<MatchVolunteersResponse> {
    const crisis = await this.prisma.crisis.findUnique({ where: { id: crisisId } });
    if (!crisis) throw new NotFoundException('Crisis not found');
    if (crisis.lat == null || crisis.lng == null) {
      return { matched: [], totalFound: 0 };
    }

    const users = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        role: 'VOLUNTEER',
        geoLat: { not: null },
        geoLng: { not: null },
      },
      select: {
        id: true,
        geoLat: true,
        geoLng: true,
        skills: true,
        currentStreak: true,
        impactHours: true,
        volunteerDna: { select: { dnaType: true } },
      },
    });

    const availableVolunteers = users.map((u) => ({
      userId: u.id,
      lat: u.geoLat ? Number(u.geoLat) : null,
      lng: u.geoLng ? Number(u.geoLng) : null,
      skills: u.skills,
      currentStreak: u.currentStreak,
      totalHours: u.impactHours,
      dnaType: u.volunteerDna?.dnaType ?? null,
    }));

    try {
      const res = await fetch(`${this.mlUrl}/crisis/match-volunteers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crisisLat: crisis.lat,
          crisisLng: crisis.lng,
          radiusKm: crisis.radiusKm,
          requiredSkills: crisis.requiredSkills,
          neededCount: crisis.neededCount,
          availableVolunteers,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      return (await res.json()) as MatchVolunteersResponse;
    } catch (err) {
      this.logger.warn(
        `ML crisis matching unavailable: ${err instanceof Error ? err.message : String(err)}`,
      );
      return { matched: [], totalFound: 0 };
    }
  }

  async respondToCrisis(crisisId: string, userId: string, accept: boolean) {
    const crisis = await this.prisma.crisis.findUnique({
      where: { id: crisisId },
      include: { volunteers: true },
    });
    if (!crisis) throw new NotFoundException('Crisis not found');

    const volunteer = await this.prisma.crisisVolunteer.upsert({
      where: { crisisId_userId: { crisisId, userId } },
      update: {
        status: accept ? 'ACCEPTED' : 'DECLINED',
        respondedAt: new Date(),
      },
      create: {
        crisisId,
        userId,
        status: accept ? 'ACCEPTED' : 'DECLINED',
        respondedAt: new Date(),
      },
      include: { user: { select: { name: true } } },
    });

    if (accept) {
      const acceptedCount = await this.prisma.crisisVolunteer.count({
        where: { crisisId, status: 'ACCEPTED' },
      });

      this.gateway?.emitToRoom(`crisis:${crisisId}`, 'crisis:volunteer_joined', {
        crisisId,
        volunteerId: userId,
        volunteerName: volunteer.user.name,
        totalResponded: acceptedCount,
      });

      if (acceptedCount >= crisis.neededCount) {
        this.gateway?.emitToRoom(`crisis:${crisisId}`, 'crisis:staffed', {
          crisisId,
          message: 'Все волонтёры найдены!',
        });
      }
    }

    return volunteer;
  }

  async getCrisisById(id: string) {
    const crisis = await this.prisma.crisis.findUnique({
      where: { id },
      include: {
        volunteers: {
          include: { user: { select: { id: true, name: true, avatar: true, skills: true } } },
        },
      },
    });
    if (!crisis) throw new NotFoundException('Crisis not found');
    return crisis;
  }

  async getActiveCrises() {
    return this.prisma.crisis.findMany({
      where: { status: CrisisStatus.ACTIVE },
      orderBy: { createdAt: 'desc' },
      include: {
        volunteers: {
          where: { status: 'ACCEPTED' },
          select: { userId: true },
        },
      },
    });
  }

  async getNearbyCrises(lat: number, lng: number, radiusKm: number) {
    const crises = await this.prisma.crisis.findMany({
      where: { status: CrisisStatus.ACTIVE, lat: { not: null }, lng: { not: null } },
      include: {
        volunteers: {
          where: { status: 'ACCEPTED' },
          select: { userId: true },
        },
      },
    });

    return crises.filter((c) => {
      if (c.lat == null || c.lng == null) return false;
      const dist = haversine(lat, lng, c.lat, c.lng);
      return dist <= radiusKm;
    });
  }

  async resolveCrisis(id: string) {
    const crisis = await this.prisma.crisis.update({
      where: { id },
      data: { status: CrisisStatus.RESOLVED },
      include: { volunteers: { where: { status: 'ACCEPTED' } } },
    });

    this.gateway?.broadcast('crisis:resolved', {
      crisisId: crisis.id,
      title: crisis.title,
      volunteerCount: crisis.volunteers.length,
    });

    return crisis;
  }

  async getCrisisVolunteers(crisisId: string) {
    const crisis = await this.prisma.crisis.findUnique({ where: { id: crisisId } });
    if (!crisis) throw new NotFoundException('Crisis not found');

    return this.prisma.crisisVolunteer.findMany({
      where: { crisisId },
      include: { user: { select: { id: true, name: true, avatar: true, skills: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
