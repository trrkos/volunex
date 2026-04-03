import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { OgImageController } from './og-image.controller';
import { OgImageService } from './og-image.service';

@Module({
  imports: [PrismaModule],
  controllers: [OgImageController],
  providers: [OgImageService],
})
export class OgImageModule {}
