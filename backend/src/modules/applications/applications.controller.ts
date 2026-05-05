import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ApplicationsService } from './applications.service';
import { ApplyDto } from './dto/apply.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { ListApplicationsQueryDto } from './dto/list-applications.dto';

@ApiTags('applications')
@Controller()
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post('opportunities/:opportunityId/apply')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Apply to an opportunity' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  apply(
    @Param('opportunityId') opportunityId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: ApplyDto,
  ) {
    return this.applications.apply(user.id, opportunityId, dto);
  }

  @Post('applications/:id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Cancel application' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  cancel(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.applications.cancel(id, user.id);
  }

  @Post('applications/:id/conversation')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Ensure an application conversation exists' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  ensureConversation(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.applications.ensureConversation(id, user.id);
  }

  @Patch('applications/:id/status')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Update application status' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.applications.updateStatus(id, dto, user.id);
  }

  @Get('applications')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'List applications' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  list(@Query() query: ListApplicationsQueryDto) {
    return this.applications.list(query);
  }
}
