import { Module } from '@nestjs/common';
import { ABTestController } from './ab-test.controller';
import { ABTestService } from './ab-test.service';

@Module({
  controllers: [ABTestController],
  providers: [ABTestService],
  exports: [ABTestService],
})
export class ABTestModule {}
