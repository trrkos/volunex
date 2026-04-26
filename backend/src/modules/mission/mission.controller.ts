import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { MissionService } from './mission.service';
import { CreateMissionDto } from './dto/create-mission.dto';
import { AssignVolunteerDto } from './dto/assign-volunteer.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';

@ApiTags('mission')
@Controller('mission')
export class MissionController {
  constructor(private readonly missionService: MissionService) {}

  @Post(':crisisId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @UsePipes(new ValidationPipe({ whitelist: true }))
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Create a mission for a crisis' })
  create(
    @Param('crisisId') crisisId: string,
    @Body() dto: CreateMissionDto,
  ) {
    return this.missionService.createMission(crisisId, dto);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Get missions for current volunteer' })
  getMyMissions(@CurrentUser() user: JwtPayloadUser) {
    return this.missionService.getMissionsByVolunteer(user.id);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Get mission by ID' })
  getById(@Param('id') id: string) {
    return this.missionService.getMissionById(id);
  }

  @Post(':id/volunteers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @UsePipes(new ValidationPipe({ whitelist: true }))
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Assign a volunteer to a mission' })
  assignVolunteer(
    @Param('id') id: string,
    @Body() dto: AssignVolunteerDto,
  ) {
    return this.missionService.assignVolunteer(id, dto.userId, dto.role);
  }

  @Patch(':id/tasks/:taskId')
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true }))
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Update task status' })
  updateTaskStatus(
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskStatusDto,
  ) {
    return this.missionService.updateTaskStatus(taskId, dto.status);
  }

  @Post(':id/debrief')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Generate AI debrief for a mission' })
  generateDebrief(@Param('id') id: string) {
    return this.missionService.generateAIDebrief(id);
  }
}
