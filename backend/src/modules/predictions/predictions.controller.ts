import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PredictionsService } from './predictions.service';

@ApiTags('predictions')
@Controller('predictions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('access-token')
export class PredictionsController {
  constructor(private readonly predictions: PredictionsService) {}

  @Get('my-activity')
  @ApiOperation({ summary: 'Predict volunteer activity for the next 3 months' })
  @ApiResponse({ status: 200, description: 'Activity forecast from ML service' })
  getMyActivityForecast(@CurrentUser() user: JwtPayloadUser) {
    return this.predictions.getMyActivityForecast(user.id);
  }
}
