import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { GroupsService } from './groups.service';

class CreateGroupDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

class GroupApplyDto {
  @IsString()
  opportunityId!: string;
}

@ApiTags('groups')
@ApiBearerAuth('access-token')
@Controller('groups')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ whitelist: true }))
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a volunteer group' })
  createGroup(@CurrentUser() user: JwtPayloadUser, @Body() dto: CreateGroupDto) {
    return this.groupsService.createGroup(user.id, dto);
  }

  @Get('join/:code')
  @ApiOperation({ summary: 'Join a group by invite code' })
  joinByInviteCode(@CurrentUser() user: JwtPayloadUser, @Param('code') code: string) {
    return this.groupsService.joinByInviteCode(user.id, code);
  }

  @Post(':id/apply')
  @ApiOperation({ summary: 'Apply to an opportunity as a group' })
  applyAsGroup(
    @CurrentUser() user: JwtPayloadUser,
    @Param('id') groupId: string,
    @Body() dto: GroupApplyDto,
  ) {
    return this.groupsService.applyAsGroup(groupId, dto.opportunityId, user.id);
  }

  @Get('mine')
  @ApiOperation({ summary: 'Get groups the current user belongs to' })
  getMyGroups(@CurrentUser() user: JwtPayloadUser) {
    return this.groupsService.getMyGroups(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get group details by ID' })
  getGroupById(@Param('id') id: string) {
    return this.groupsService.getGroupById(id);
  }

  @Post(':id/leave')
  @ApiOperation({ summary: 'Leave a group' })
  leaveGroup(@CurrentUser() user: JwtPayloadUser, @Param('id') groupId: string) {
    return this.groupsService.leaveGroup(groupId, user.id);
  }

  @Get(':id/invite-link')
  @ApiOperation({ summary: 'Get invite link for a group' })
  generateInviteLink(@CurrentUser() user: JwtPayloadUser, @Param('id') groupId: string) {
    return this.groupsService.generateInviteLink(groupId, user.id);
  }
}
