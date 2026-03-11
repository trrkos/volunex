import { Module } from '@nestjs/common';
import { RecommendationsService } from './recommendations.service';
import { OpportunitiesModule } from '../opportunities/opportunities.module';
import { MlModule } from '../ml/ml.module';

@Module({
  imports: [OpportunitiesModule, MlModule],
  providers: [RecommendationsService],
  exports: [RecommendationsService],
})
export class RecommendationsModule {}
