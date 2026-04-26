import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { SkillsService } from './skills.service';

@ApiTags('skills')
@Controller('skills')
@UseGuards(JwtAuthGuard)
@ApiCookieAuth('access-token')
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Get('my-graph')
  @ApiOperation({ summary: 'Skill graph for the current user' })
  @ApiResponse({ status: 200, description: 'Skill graph with nodes and edges' })
  getMyGraph(@CurrentUser() user: JwtPayloadUser) {
    return this.skills.getSkillGraph(user.id);
  }

  @Get(':userId/graph')
  @ApiOperation({ summary: 'Public skill graph for a user' })
  @ApiResponse({ status: 200, description: 'Skill graph with nodes and edges' })
  getUserGraph(@Param('userId') userId: string) {
    return this.skills.getSkillGraph(userId);
  }
}
