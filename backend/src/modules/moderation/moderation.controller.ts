import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { ModerationService } from './moderation.service';
import { SetModerationStatusDto } from './dto/set-moderation-status.dto';
import { AssignModerationDto } from './dto/assign-moderation.dto';
import { ListModerationQueryDto } from './dto/list-moderation-query.dto';
import { CreateModerationReportDto } from './dto/create-moderation-report.dto';

@Controller('moderation')
@UseGuards(JwtAuthGuard)
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('reports')
  @UseGuards(RolesGuard)
  @Roles(UserRole.MODERATOR, UserRole.ADMIN)
  listReports(@Query() query: ListModerationQueryDto) {
    return this.moderation.list(query);
  }

  @Get('my-reports')
  listMyReports(@CurrentUser() user: JwtPayloadUser, @Query() query: ListModerationQueryDto) {
    return this.moderation.listForReporter(user.id, query);
  }

  @Patch('reports/:id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.MODERATOR, UserRole.ADMIN)
  setStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SetModerationStatusDto,
  ) {
    return this.moderation.setStatus(id, dto, user.id);
  }

  @Patch('reports/:id/assign')
  @UseGuards(RolesGuard)
  @Roles(UserRole.MODERATOR, UserRole.ADMIN)
  assign(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: AssignModerationDto,
  ) {
    return this.moderation.assign(id, dto.assignedToUserId ?? null, user.id);
  }

  @Post('reports')
  createReport(
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: CreateModerationReportDto,
  ) {
    return this.moderation.create(user.id, dto);
  }
}
