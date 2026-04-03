import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { validateEnv } from '../config/env.validation';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { AdminModule } from './admin/admin.module';
import { ApplicationsModule } from './applications/applications.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuditModule } from './audit/audit.module';
import { BootstrapModule } from './bootstrap/bootstrap.module';
import { AuthModule } from './auth/auth.module';
import { BadgesModule } from './badges/badges.module';
import { ChatModule } from './chat/chat.module';
import { ConversationsModule } from './conversations/conversations.module';
import { FilesModule } from './files/files.module';
import { HealthModule } from './health/health.module';
import { RealtimeAnalyticsModule } from './realtime-analytics/realtime-analytics.module';
import { HoursModule } from './hours/hours.module';
import { MessagesModule } from './messages/messages.module';
import { ModerationModule } from './moderation/moderation.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OpportunitiesModule } from './opportunities/opportunities.module';
import { OgImageModule } from './og-image/og-image.module';
import { OrgVerificationModule } from './org-verification/org-verification.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { ReviewsModule } from './reviews/reviews.module';
import { ExportModule } from './export/export.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { UsersModule } from './users/users.module';
import { JourneyModule } from './journey/journey.module';
import { AssistantModule } from './assistant/assistant.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { RpcApiController } from './rpc-api.controller';
import { ObservabilityModule } from '../common/observability/observability.module';
import { EventBusModule } from '../common/event-bus/event-bus.module';
import { StreakModule } from '../streak/streak.module';
import { EsgModule } from '../esg/esg.module';
import { ABTestModule } from './ab-test/ab-test.module';
import { TelegramAppModule } from './telegram-app/telegram-app.module';
import { PredictionsModule } from './predictions/predictions.module';
import { DigestModule } from './digest/digest.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { SkillsModule } from './skills/skills.module';
import { DNAModule } from './dna/dna.module';
import { CrisisModule } from './crisis/crisis.module';
import { MissionModule } from './mission/mission.module';
import { ChallengesModule } from './challenges/challenges.module';
import { MentorshipModule } from './mentorship/mentorship.module';
import { MarketplaceModule } from './marketplace/marketplace.module';
import { StoriesModule } from './stories/stories.module';
import { CalendarModule } from './calendar/calendar.module';
import { GroupsModule } from './groups/groups.module';
import { SchedulingModule } from './scheduling/scheduling.module';

@Module({
  imports: [
    ObservabilityModule,
    EventBusModule,
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => validateEnv(config as NodeJS.ProcessEnv),
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const ttl = Number(config.get<string>('THROTTLER_TTL')) || 60000;
        const limit = Number(config.get<string>('THROTTLER_LIMIT')) || 10;
        const redisUrl = config.get<string>('REDIS_URL')?.trim();
        const storage = redisUrl
          ? new ThrottlerStorageRedisService(redisUrl)
          : undefined;
        return {
          throttlers: [{ name: 'default', ttl, limit }],
          ...(storage && { storage }),
        };
      },
    }),
    PrismaModule,
    RedisModule,
    BootstrapModule,
    AuthModule,
    BadgesModule,
    UsersModule,
    OrganizationsModule,
    OpportunitiesModule,
    OgImageModule,
    OrgVerificationModule,
    RecommendationsModule,
    ReviewsModule,
    ExportModule,
    ApplicationsModule,
    AuditModule,
    AdminModule,
    AnalyticsModule,
    ConversationsModule,
    FilesModule,
    HoursModule,
    MessagesModule,
    ModerationModule,
    ChatModule,
    NotificationsModule,
    HealthModule,
    RealtimeAnalyticsModule,
    JourneyModule,
    StreakModule,
    AssistantModule,
    EsgModule,
    ABTestModule,
    PredictionsModule,
    TelegramAppModule,
    DigestModule,
    SkillsModule,
    OnboardingModule,
    DNAModule,
    CrisisModule,
    MissionModule,
    StoriesModule,
    MarketplaceModule,
    MentorshipModule,
    ChallengesModule,
    CalendarModule,
    GroupsModule,
    SchedulingModule,
  ],
  controllers: [RpcApiController],
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
