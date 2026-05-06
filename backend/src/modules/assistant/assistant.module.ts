import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { PrismaModule } from '../prisma/prisma.module';
import { MlModule } from '../ml/ml.module';

@Module({
  imports: [PrismaModule, MlModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
