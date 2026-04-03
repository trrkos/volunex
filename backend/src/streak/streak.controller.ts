import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { StreakService } from './streak.service';

@ApiTags('streak')
@Controller('streak')
export class StreakController {
  constructor(private readonly streakService: StreakService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get current user streak stats' })
  @ApiResponse({ status: 200, description: 'Success' })
  getMyStreak(@CurrentUser() user: JwtPayloadUser) {
    return this.streakService.getStreakStats(user.id);
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Get public streak stats by user id' })
  @ApiResponse({ status: 200, description: 'Success' })
  getPublicStreak(@Param('userId') userId: string) {
    return this.streakService.getPublicStats(userId);
  }
}
