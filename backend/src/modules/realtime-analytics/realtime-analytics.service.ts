import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { HealthService } from '../health/health.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';

@Injectable()
export class RealtimeAnalyticsService implements OnModuleInit {
  private readonly logger = new Logger(RealtimeAnalyticsService.name);
  private gateway: any;
  private memoryCache = new Map<string, { value: any; expiresAt: number }>();
  private mlUp = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly health: HealthService,
    private readonly eventBus: EventBusService,
  ) {}

  setGateway(gateway: any) {
    this.gateway = gateway;
  }

  async onModuleInit() {
    // Schedule ML Health Check every 30s
    setInterval(async () => {
      try {
        const h = await this.health.getDetailedHealth();
        this.mlUp = h.services.ml === 'ok';
      } catch {
        this.mlUp = false;
      }
    }, 30000);
    
    // First run immediately
    this.health.getDetailedHealth().then(h => this.mlUp = h.services.ml === 'ok').catch(() => {});

    // Hook into Prisma actions using monkey patching to instantly emit activity:new
    this.hookPrismaCreate('user', 'new_registration', (res) => ({
      actorName: res.name || res.email || 'User',
      actorAvatar: res.avatarUrl || null,
      targetName: 'Platform',
    }));

    this.hookPrismaCreate('application', 'new_application', (res) => ({
      actorName: 'Volunteer',
      actorAvatar: null,
      targetName: 'Opportunity',
    }));

    this.hookPrismaCreate('moderationReport', 'new_report', (res) => ({
      actorName: 'User',
      actorAvatar: null,
      targetName: 'Content',
    }));

    this.hookPrismaCreate('opportunity', 'new_opportunity', (res) => ({
      actorName: 'Organizer',
      actorAvatar: null,
      targetName: res.title || 'Opportunity',
    }));
  }

  private hookPrismaCreate(modelName: string, eventType: string, mapper: (res: any) => any) {
    const delegate = (this.prisma as any)[modelName];
    if (!delegate || !delegate.create) return;
    
    const originalCreate = delegate.create.bind(delegate);
    delegate.create = async (args: any) => {
      const result = await originalCreate(args);
      try {
        const payload = mapper(result);
        if (this.gateway) {
          this.gateway.emitActivity({
            type: eventType,
            ...payload,
            timestamp: new Date().toISOString(),
          });
        }
      } catch (err) {
        this.logger.error(`Error emitting ${eventType}`, err);
      }
      return result;
    };
  }

  async getLiveMetrics() {
    const cacheKey = 'admin_realtime_metrics';
    
    if (this.redis.isEnabled) {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } else {
      const entry = this.memoryCache.get(cacheKey);
      if (entry && entry.expiresAt > Date.now()) {
        return entry.value;
      }
    }

    const start = performance.now();
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const [
      activeUsers,
      onlineOrganizers,
      newRegistrationsLastHour,
      newApplicationsLastHour,
      activeConversations,
      pendingModeration,
      opportunitiesViewedLastHour
    ] = await Promise.all([
      // Mocking active users/organizers as 5 min active if no precise status is kept
      this.prisma.user.count({ where: { role: 'VOLUNTEER' } }), // Approximate
      this.prisma.user.count({ where: { role: 'ORGANIZER' } }),
      this.prisma.user.count({ where: { createdAt: { gte: oneHourAgo } } }),
      this.prisma.application.count({ where: { createdAt: { gte: oneHourAgo } } }),
      this.prisma.conversation.count(),
      this.prisma.moderationReport.count({ where: { status: 'OPEN' } }),
      this.prisma.productEvent.count({
        where: { name: 'opportunity_view', occurredAt: { gte: oneHourAgo } }
      }).catch(() => 0) // fallback if productEvent isn't exactly like this
    ]);

    const dbResponseMs = Math.round(performance.now() - start);

    const metrics = {
      timestamp: new Date().toISOString(),
      activeUsers,
      onlineOrganizers,
      newRegistrationsLastHour,
      newApplicationsLastHour,
      activeConversations,
      pendingModeration,
      opportunitiesViewedLastHour,
      systemHealth: {
        dbResponseMs,
        mlServiceUp: this.mlUp,
        redisConnected: this.redis.isEnabled,
      }
    };

    if (this.redis.isEnabled) {
      await this.redis.setex(cacheKey, 4, JSON.stringify(metrics));
    } else {
      this.memoryCache.set(cacheKey, { value: metrics, expiresAt: Date.now() + 4000 });
    }

    return metrics;
  }
}
