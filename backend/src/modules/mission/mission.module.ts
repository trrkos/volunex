import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DNAModule } from '../dna/dna.module';
import { MissionService } from './mission.service';
import { MissionGateway } from './mission.gateway';
import { MissionController } from './mission.controller';

@Module({
  imports: [
    PrismaModule,
    NotificationsModule,
    DNAModule,
    ConfigModule,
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
  controllers: [MissionController],
  providers: [MissionService, MissionGateway],
  exports: [MissionService],
})
export class MissionModule {}
