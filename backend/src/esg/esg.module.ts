import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MailModule } from '../modules/mail/mail.module';
import { PrismaModule } from '../modules/prisma/prisma.module';
import { EsgController } from './esg.controller';
import { EsgPdfService } from './esg-pdf.service';
import { EsgService } from './esg.service';

@Module({
  imports: [ConfigModule, PrismaModule, MailModule],
  controllers: [EsgController],
  providers: [EsgService, EsgPdfService],
  exports: [EsgService, EsgPdfService],
})
export class EsgModule {}
