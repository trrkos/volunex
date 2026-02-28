import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { MessagesService } from './messages.service';
import { SendMessageDto } from './dto/send-message.dto';
import { ListMessagesQueryDto } from './dto/list-messages.dto';

@Controller('conversations')
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Post(':id/messages')
  @UseGuards(JwtAuthGuard)
  send(
    @Param('id') conversationId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SendMessageDto,
  ) {
    return this.messages.send(conversationId, user.id, dto);
  }

  @Get(':id/messages')
  @UseGuards(JwtAuthGuard)
  list(
    @Param('id') conversationId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.messages.list(conversationId, user.id, query);
  }

  @Patch(':id/read')
  @UseGuards(JwtAuthGuard)
  markRead(@Param('id') conversationId: string, @CurrentUser() user: JwtPayloadUser) {
    return this.messages.markRead(conversationId, user.id);
  }
}
