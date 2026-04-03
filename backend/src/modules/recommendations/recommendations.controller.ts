import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RecommendationsService } from './recommendations.service';

@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async list(
    @Query('limit') limitStr: string | undefined,
    @CurrentUser() user: JwtPayloadUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const limit = Math.min(
      Math.max(1, parseInt(limitStr ?? '12', 10) || 12),
      24,
    );
    const items = await this.recommendations.list(user.id, limit);
    const variant = items[0]?.abVariant;
    if (variant) {
      res.setHeader('X-AB-Variant', variant);
    }
    return { items };
  }
}
