import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { TelegramService, type TelegramUpdate } from '../notifications/telegram.service';
import { TelegramAppService } from './telegram-app.service';

@ApiTags('telegram')
@Controller('telegram')
export class TelegramAppController {
  constructor(
    private readonly telegramService: TelegramService,
    private readonly telegramAppService: TelegramAppService,
  ) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Telegram bot webhook endpoint' })
  async handleWebhookUpdate(@Body() update: TelegramUpdate): Promise<void> {
    await this.telegramService.handleWebhookUpdate(update, this.telegramAppService);
  }

  @Get('setup-webhook')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Register Telegram webhook URL (admin only)' })
  async setupWebhook(
    @Query('domain') domain: string,
  ): Promise<{ ok: boolean; description?: string }> {
    return this.telegramService.setupWebhook(domain);
  }
}
