import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TelegramAppController } from './telegram-app.controller';
import { TelegramAppService } from './telegram-app.service';
import { TelegramService } from '../notifications/telegram.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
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
  controllers: [TelegramAppController],
  providers: [TelegramAppService, TelegramService],
})
export class TelegramAppModule {}
