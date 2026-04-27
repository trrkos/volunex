import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationsController } from './notifications.controller';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsService } from './notifications.service';
import { TelegramService } from './telegram.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EventBusModule } from '../../common/event-bus/event-bus.module';
import { MailModule } from '../mail/mail.module';
import { EmailLogService } from '../digest/email-log.service';

@Module({
  imports: [
    PrismaModule,
    EventBusModule,
    MailModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_ACCESS_SECRET');
        if (!secret) throw new Error('JWT_ACCESS_SECRET is required');
        return { secret, signOptions: { expiresIn: 900 } };
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsGateway, TelegramService, EmailLogService],
  exports: [NotificationsService, TelegramService],
})
export class NotificationsModule {}
