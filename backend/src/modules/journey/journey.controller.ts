import { Controller, ForbiddenException, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { JourneyService } from './journey.service';

@ApiTags('journey')
@Controller('journey')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('access-token')
export class JourneyController {
  constructor(private readonly journey: JourneyService) {}

  private ensureCanReadJourney(requestor: JwtPayloadUser, userId: string): void {
    if (requestor.id === userId) return;
    if (requestor.role === UserRole.ADMIN || requestor.role === UserRole.MODERATOR) return;
    throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
  }

  @Get(':userId/heatmap')
  @ApiOperation({ summary: 'Activity heatmap for past 365 days' })
  @ApiResponse({ status: 200, description: 'Array of { date, hours }' })
  getHeatmap(@Param('userId') userId: string, @CurrentUser() requestor: JwtPayloadUser) {
    this.ensureCanReadJourney(requestor, userId);
    return this.journey.getHeatmap(userId);
  }

  @Get(':userId/stats')
  @ApiOperation({ summary: 'Aggregated impact stats' })
  @ApiResponse({ status: 200, description: 'Impact stats object' })
  getStats(@Param('userId') userId: string, @CurrentUser() requestor: JwtPayloadUser) {
    this.ensureCanReadJourney(requestor, userId);
    return this.journey.getStats(userId);
  }

  @Get(':userId/timeline')
  @ApiOperation({ summary: 'Unified activity timeline' })
  @ApiResponse({ status: 200, description: 'Array of timeline events' })
  getTimeline(
    @Param('userId') userId: string,
    @CurrentUser() requestor: JwtPayloadUser,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    this.ensureCanReadJourney(requestor, userId);
    return this.journey.getTimeline(
      userId,
      limit ? parseInt(limit, 10) : 15,
      offset ? parseInt(offset, 10) : 0,
    );
  }

  @Get(':userId/categories')
  @ApiOperation({ summary: 'Hours and projects per category' })
  @ApiResponse({ status: 200, description: 'Array of { category, hours, projects }' })
  getCategories(@Param('userId') userId: string, @CurrentUser() requestor: JwtPayloadUser) {
    this.ensureCanReadJourney(requestor, userId);
    return this.journey.getCategories(userId);
  }
}
