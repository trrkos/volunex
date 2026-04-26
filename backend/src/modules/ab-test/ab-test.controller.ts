import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsObject, IsOptional, IsString } from 'class-validator';
import {
  CurrentUser,
  type JwtPayloadUser,
} from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ABTestService } from './ab-test.service';

class TrackEventBody {
  @IsString()
  eventType!: string;

  @IsString()
  opportunityId!: string;

  @IsString()
  sessionId!: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

@Controller('ab-test')
export class ABTestController {
  constructor(private readonly abTestService: ABTestService) {}

  @Post('track')
  @UseGuards(JwtAuthGuard)
  async trackEvent(
    @CurrentUser() user: JwtPayloadUser,
    @Body() body: TrackEventBody,
  ) {
    await this.abTestService.trackEvent({
      userId: user.id,
      eventType: body.eventType,
      opportunityId: body.opportunityId,
      sessionId: body.sessionId,
      metadata: body.metadata,
    });
    return { ok: true };
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  async getStats(
    @Query('from') fromStr?: string,
    @Query('to') toStr?: string,
  ) {
    const now = new Date();
    const from = fromStr ? new Date(fromStr) : new Date(now.getTime() - 30 * 86400_000);
    const to = toStr ? new Date(toStr) : now;
    return this.abTestService.getStats(from, to);
  }

  @Get('variant')
  @UseGuards(JwtAuthGuard)
  async getVariant(@CurrentUser() user: JwtPayloadUser) {
    const variant = await this.abTestService.assignVariant(user.id);
    return { variant };
  }
}
