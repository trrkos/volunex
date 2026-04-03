import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { OptionalJwtGuard } from '../../common/guards/optional-jwt.guard';
import { UserRole } from '@prisma/client';
import { AnalyticsService } from './analytics.service';
import { TrackEventDto } from './dto/track-event.dto';
import { ListProductEventsQueryDto } from './dto/list-product-events-query.dto';

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ORGANIZER)
export class AnalyticsOrganizerController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('organizer')
  getOrganizerStats(@CurrentUser() user: JwtPayloadUser) {
    return this.analytics.getOrganizerStats(user.id);
  }

  @Get('organizer/funnel')
  getOrganizerFunnel(
    @CurrentUser() user: JwtPayloadUser,
    @Query('opportunityId') opportunityId?: string,
  ) {
    return this.analytics.getOrganizerFunnel(
      user.id,
      opportunityId?.trim() || undefined,
    );
  }
}

@Controller('events')
@UseGuards(OptionalJwtGuard)
export class AnalyticsEventsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Post('track')
  track(
    @CurrentUser() user: JwtPayloadUser | null,
    @Body() dto: TrackEventDto,
  ) {
    return this.analytics.track(dto, user?.id ?? null, user?.role ?? null);
  }
}

@Controller('admin/analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AnalyticsAdminController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('events')
  listEvents(@Query() query: ListProductEventsQueryDto) {
    return this.analytics.list(query);
  }
}

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AnalyticsAbController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('ab-comparison')
  getAbComparison(@Query('volunteerId') volunteerId?: string) {
    return this.analytics.getAbComparison(volunteerId?.trim() || undefined);
  }
}
