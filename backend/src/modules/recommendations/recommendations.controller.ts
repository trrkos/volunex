import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RecommendationsService } from './recommendations.service';

@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(
    @Query('limit') limitStr: string | undefined,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    const limit = Math.min(
      Math.max(1, parseInt(limitStr ?? '12', 10) || 12),
      24,
    );
    return this.recommendations.list(user.id, limit).then((items) => ({ items }));
  }
}
