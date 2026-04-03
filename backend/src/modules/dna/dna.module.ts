import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { DNAService } from './dna.service';
import { DNAController } from './dna.controller';

@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [DNAController],
  providers: [DNAService],
  exports: [DNAService],
})
export class DNAModule {}
