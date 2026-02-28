import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ApplicationsService } from './applications.service';
import { ApplyDto } from './dto/apply.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { ListApplicationsQueryDto } from './dto/list-applications.dto';

@Controller()
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post('opportunities/:opportunityId/apply')
  @UseGuards(JwtAuthGuard)
  apply(
    @Param('opportunityId') opportunityId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: ApplyDto,
  ) {
    return this.applications.apply(user.id, opportunityId, dto);
  }

  @Post('applications/:id/cancel')
  @UseGuards(JwtAuthGuard)
  cancel(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.applications.cancel(id, user.id);
  }

  @Patch('applications/:id/status')
  @UseGuards(JwtAuthGuard)
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.applications.updateStatus(id, dto, user.id);
  }

  @Get('applications')
  @UseGuards(JwtAuthGuard)
  list(@Query() query: ListApplicationsQueryDto) {
    return this.applications.list(query);
  }
}
