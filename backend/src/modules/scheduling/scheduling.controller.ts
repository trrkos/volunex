import { Body, Controller, Post, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { SchedulingService } from './scheduling.service';
import { SuggestTimingDto } from './dto/suggest-timing.dto';

@ApiTags('scheduling')
@Controller('scheduling')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth('access-token')
export class SchedulingController {
  constructor(private readonly scheduling: SchedulingService) {}

  @Post('suggest-timing')
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @UsePipes(new ValidationPipe({ whitelist: true }))
  @ApiOperation({ summary: 'Get AI timing recommendations for a new event' })
  @ApiResponse({ status: 200, description: 'Timing recommendations from ML service' })
  suggestTiming(
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SuggestTimingDto,
  ) {
    return this.scheduling.suggestTiming(user.id, dto);
  }
}
