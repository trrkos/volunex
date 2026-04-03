import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CrisisService } from './crisis.service';
import { CrisisGateway } from './crisis.gateway';
import { CrisisController } from './crisis.controller';

@Module({
  imports: [
    PrismaModule,
    NotificationsModule,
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
  controllers: [CrisisController],
  providers: [CrisisService, CrisisGateway],
  exports: [CrisisService],
})
export class CrisisModule {}
