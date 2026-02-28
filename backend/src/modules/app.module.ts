import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { APP_FILTER } from '@nestjs/core';
import { validateEnv } from '../config/env.validation';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { AdminModule } from './admin/admin.module';
import { ApplicationsModule } from './applications/applications.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuditModule } from './audit/audit.module';
import { BootstrapModule } from './bootstrap/bootstrap.module';
import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';
import { ConversationsModule } from './conversations/conversations.module';
import { FilesModule } from './files/files.module';
import { HealthModule } from './health/health.module';
import { HoursModule } from './hours/hours.module';
import { MessagesModule } from './messages/messages.module';
import { ModerationModule } from './moderation/moderation.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OpportunitiesModule } from './opportunities/opportunities.module';
import { OrgVerificationModule } from './org-verification/org-verification.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { UsersModule } from './users/users.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { RpcApiController } from './rpc-api.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => validateEnv(config as NodeJS.ProcessEnv),
    }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 100 }]),
    PrismaModule,
    RedisModule,
    BootstrapModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    OpportunitiesModule,
    OrgVerificationModule,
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
  ],
  controllers: [RpcApiController],
  providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
})
export class AppModule {}
