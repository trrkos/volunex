import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ConversationsService } from './conversations.service';
import { ListConversationsQueryDto } from './dto/list-conversations.dto';
import { UpdateOrgMetaDto } from './dto/update-org-meta.dto';
import { UpdateOrgAssignmentDto } from './dto/update-org-assignment.dto';

@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: JwtPayloadUser, @Query() query: ListConversationsQueryDto) {
    return this.conversations.listForUser(user.id, query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.conversations.findOne(id, user.id);
  }
}

@Controller('organizations')
export class OrgConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Patch(':orgId/conversations/:conversationId/meta')
  @UseGuards(JwtAuthGuard)
  updateMeta(
    @Param('orgId') orgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: UpdateOrgMetaDto,
  ) {
    return this.conversations.updateOrgMeta(orgId, conversationId, dto, user.id);
  }

  @Patch(':orgId/conversations/:conversationId/assignment')
  @UseGuards(JwtAuthGuard)
  updateAssignment(
    @Param('orgId') orgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: UpdateOrgAssignmentDto,
  ) {
    return this.conversations.updateOrgAssignment(orgId, conversationId, dto, user.id);
  }
}
