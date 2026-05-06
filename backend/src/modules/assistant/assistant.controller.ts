import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { AssistantService } from './assistant.service';
import { AssistantChatDto } from './dto/assistant-chat.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, JwtPayloadUser } from '../../common/decorators/current-user.decorator';

@ApiTags('assistant')
@ApiCookieAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post('chat')
  async chat(
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: AssistantChatDto,
  ) {
    return this.assistant.chat(user.id, dto.message, dto.conversationHistory ?? dto.history);
  }
}
