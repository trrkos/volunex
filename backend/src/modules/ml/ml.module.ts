import { Module } from '@nestjs/common';
import { EmbeddingsService } from './embeddings.service';
import { MlService } from './ml.service';

@Module({
  providers: [MlService, EmbeddingsService],
  exports: [MlService, EmbeddingsService],
})
export class MlModule {}
