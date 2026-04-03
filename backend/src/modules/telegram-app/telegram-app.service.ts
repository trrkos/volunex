import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService, type TelegramUser, type BotCommandHandlers } from '../notifications/telegram.service';
import { ConfigService } from '@nestjs/config';

export interface BotOpportunity {
  id: string;
  title: string;
  category: string;
  location: string;
  date: string;
  spotsLeft: number;
}

const CATEGORY_EMOJI: Record<string, string> = {
  education: '📚',
  environment: '🌿',
  health: '❤️',
  animals: '🐾',
  culture: '🎭',
  sports: '⚽',
  community: '🤝',
  other: '✨',
};

@Injectable()
export class TelegramAppService implements BotCommandHandlers {
  private readonly frontendUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
    private readonly config: ConfigService,
  ) {
    this.frontendUrl = this.config.get<string>('FRONTEND_URL') ?? 'https://dobro.app';
  }

  async getOpportunitiesForBot(limit = 5): Promise<BotOpportunity[]> {
    const rows = await this.prisma.opportunity.findMany({
      where: {
        isHidden: { not: true },
        isArchived: { not: true },
        isClosed: { not: true },
        isDraft: { not: true },
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: limit,
      select: {
        id: true,
        title: true,
        category: true,
        location: true,
        date: true,
        spotsTotal: true,
        spotsFilled: true,
      },
    });

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      location: r.location ?? '',
      date: r.date,
      spotsLeft: Math.max(0, r.spotsTotal - r.spotsFilled),
    }));
  }

  formatOpportunityMessage(opp: BotOpportunity): string {
    const emoji = CATEGORY_EMOJI[opp.category] ?? '✨';
    const spots = opp.spotsLeft > 0 ? `${opp.spotsLeft} мест` : 'мест нет';
    const url = `${this.frontendUrl}/opportunities/${opp.id}`;
    return `${emoji} <b>${opp.title}</b>\n📍 ${opp.location || 'Онлайн'} · 📅 ${opp.date}\n🎟 ${spots}\n<a href="${url}">Подробнее →</a>`;
  }

  async onStart(chatId: number, user: TelegramUser): Promise<void> {
    const name = user.first_name ?? 'волонтёр';
    const text =
      `👋 Привет, <b>${name}</b>! Добро пожаловать в <b>Dobro</b> — платформу для волонтёров.\n\n` +
      `Что я умею:\n` +
      `/opportunities — список актуальных возможностей\n` +
      `/myapps — мои активные заявки\n` +
      `/help — помощь\n\n` +
      `Или открой мини-приложение кнопкой ниже 👇`;

    const replyMarkup = this.telegram.buildMiniAppKeyboard();
    await this.telegram.sendMessageToChat(chatId, text, replyMarkup);
  }

  async onOpportunities(chatId: number): Promise<void> {
    const opps = await this.getOpportunitiesForBot(5);
    if (opps.length === 0) {
      await this.telegram.sendMessageToChat(chatId, '😔 Пока нет доступных возможностей. Загляните позже!');
      return;
    }

    const header = `🌿 <b>Топ-${opps.length} возможностей</b>\n\n`;
    const cards = opps.map((o) => this.formatOpportunityMessage(o)).join('\n\n');
    await this.telegram.sendMessageToChat(chatId, header + cards);
  }

  async onMyApps(chatId: number, _telegramUserId: number): Promise<void> {
    const text =
      `📋 Чтобы просмотреть свои заявки, войдите в аккаунт в мини-приложении.\n\n` +
      `Если вы уже авторизованы, откройте раздел "Мои заявки".`;
    const replyMarkup = this.telegram.buildMiniAppKeyboard();
    await this.telegram.sendMessageToChat(chatId, text, replyMarkup);
  }

  async onHelp(chatId: number): Promise<void> {
    const text =
      `ℹ️ <b>Dobro Bot — справка</b>\n\n` +
      `/start — начало работы и кнопка мини-приложения\n` +
      `/opportunities — 5 ближайших возможностей\n` +
      `/myapps — мои заявки (требует авторизации)\n` +
      `/help — эта справка\n\n` +
      `По всем вопросам пишите на <a href="mailto:support@dobro.app">support@dobro.app</a>`;
    await this.telegram.sendMessageToChat(chatId, text);
  }
}
