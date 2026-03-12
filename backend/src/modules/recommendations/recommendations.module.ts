import { Module } from '@nestjs/common';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';
import { OpportunitiesModule } from '../opportunities/opportunities.module';
import { MlModule } from '../ml/ml.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [OpportunitiesModule, MlModule, AdminModule],
  controllers: [RecommendationsController],
  providers: [RecommendationsService],
  exports: [RecommendationsService],
})
export class RecommendationsModule {}
