import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  text?: string;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

export interface TelegramUser {
  id: number;
  first_name: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
  type: string;
}

export interface TelegramInlineKeyboardButton {
  text: string;
  url?: string;
  web_app?: { url: string };
  callback_data?: string;
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly token: string | undefined;
  private readonly chatId: string | undefined;
  private readonly miniAppUrl: string | undefined;

  constructor(private readonly config: ConfigService) {
    this.token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    this.chatId = this.config.get<string>('TELEGRAM_ADMIN_CHAT_ID');
    this.miniAppUrl = this.config.get<string>('TELEGRAM_MINI_APP_URL');
  }

  isConfigured(): boolean {
    return Boolean(this.token?.trim() && this.chatId?.trim());
  }

  async sendMessage(text: string): Promise<void> {
    if (!this.isConfigured()) {
      this.logger.warn('Telegram not configured; skipping message.');
      return;
    }
    await this.sendMessageToChat(this.chatId!, text);
  }

  async sendMessageToChat(
    chatId: string | number,
    text: string,
    replyMarkup?: object,
  ): Promise<void> {
    if (!this.token?.trim()) {
      this.logger.warn('Telegram not configured; skipping message.');
      return;
    }
    try {
      const url = `https://api.telegram.org/bot${this.token}/sendMessage`;
      const body: Record<string, unknown> = {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
      };
      if (replyMarkup) {
        body.reply_markup = replyMarkup;
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        const responseBody = await res.text().catch(() => '');
        this.logger.warn(`Telegram API error ${res.status}: ${responseBody}`);
      }
    } catch (err) {
      this.logger.warn(
        `Failed to send Telegram message: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async setupWebhook(domain: string): Promise<{ ok: boolean; description?: string }> {
    if (!this.token?.trim()) {
      return { ok: false, description: 'TELEGRAM_BOT_TOKEN is not configured' };
    }
    const webhookUrl = `${domain}/telegram/webhook`;
    try {
      const url = `https://api.telegram.org/bot${this.token}/setWebhook`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: webhookUrl, allowed_updates: ['message', 'callback_query'] }),
        signal: AbortSignal.timeout(10000),
      });
      const data = (await res.json()) as { ok: boolean; description?: string };
      if (data.ok) {
        this.logger.log(`Telegram webhook set to ${webhookUrl}`);
      } else {
        this.logger.warn(`Failed to set webhook: ${data.description}`);
      }
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`setupWebhook error: ${message}`);
      return { ok: false, description: message };
    }
  }

  async handleWebhookUpdate(
    update: TelegramUpdate,
    botHandlers: BotCommandHandlers,
  ): Promise<void> {
    const message = update.message;
    if (!message?.text || !message.from) return;

    const chatId = message.chat.id;
    const text = message.text.trim();

    if (text.startsWith('/start')) {
      await botHandlers.onStart(chatId, message.from);
    } else if (text.startsWith('/opportunities')) {
      await botHandlers.onOpportunities(chatId);
    } else if (text.startsWith('/myapps')) {
      await botHandlers.onMyApps(chatId, message.from.id);
    } else if (text.startsWith('/help')) {
      await botHandlers.onHelp(chatId);
    }
  }

  buildMiniAppKeyboard(): object {
    if (!this.miniAppUrl) return {};
    return {
      inline_keyboard: [
        [
          {
            text: '🌿 Открыть Dobro',
            web_app: { url: this.miniAppUrl },
          },
        ],
      ],
    };
  }
}

export interface BotCommandHandlers {
  onStart(chatId: number, user: TelegramUser): Promise<void>;
  onOpportunities(chatId: number): Promise<void>;
  onMyApps(chatId: number, telegramUserId: number): Promise<void>;
  onHelp(chatId: number): Promise<void>;
}
