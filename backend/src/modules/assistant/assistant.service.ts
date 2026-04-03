import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface UserContext {
  city: string | null;
  skills: string[];
  preferredCategories: string[];
}

interface AssistantResponse {
  reply: string;
  opportunities: Array<Record<string, unknown>> | null;
  intent: string;
  followUpSuggestions: string[];
}

const HISTORY_KEY_PREFIX = 'assistant:';
const MAX_HISTORY = 20;
const HISTORY_TTL = 86400; // 24h

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);
  private readonly mlBaseUrl: string;

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {
    this.mlBaseUrl = this.config.get<string>('ML_SERVICE_URL', 'http://localhost:8000');
  }

  async chat(
    userId: string,
    message: string,
    clientHistory?: ChatMessage[],
  ): Promise<AssistantResponse> {
    const userContext = await this.getUserContext(userId);
    const history = await this.getHistory(userId, clientHistory);
    const opportunities = await this.getOpportunities();

    const payload = {
      message,
      userId,
      history,
      userContext,
      opportunities,
    };

    let result: AssistantResponse;
    try {
      const res = await fetch(`${this.mlBaseUrl}/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(3000),
      });

      if (!res.ok) throw new Error(`ML assistant error: ${res.status}`);
      result = await res.json();
    } catch (err) {
      this.logger.warn('ML assistant unavailable, returning fallback', err);
      result = {
        reply: 'Извините, ассистент временно недоступен. Попробуйте воспользоваться поиском на странице возможностей.',
        opportunities: null,
        intent: 'error',
        followUpSuggestions: ['Открыть возможности', 'Попробовать снова'],
      };
    }

    await this.appendHistory(userId, [
      { role: 'user', content: message },
      { role: 'assistant', content: result.reply },
    ]);

    return result;
  }

  private async getUserContext(userId: string): Promise<UserContext> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { city: true, skills: true },
      });

      const categories = await this.getUserCategories(userId);

      return {
        city: user?.city ?? null,
        skills: user?.skills ?? [],
        preferredCategories: categories,
      };
    } catch (err) {
      this.logger.warn('Failed to load user context', err);
      return { city: null, skills: [], preferredCategories: [] };
    }
  }

  private async getUserCategories(userId: string): Promise<string[]> {
    try {
      const applications = await this.prisma.application.findMany({
        where: { volunteerId: userId },
        select: { opportunity: { select: { category: true } } },
        take: 20,
        orderBy: { createdAt: 'desc' },
      });

      const counts = new Map<string, number>();
      for (const app of applications) {
        const cat = app.opportunity?.category;
        if (cat) counts.set(cat, (counts.get(cat) ?? 0) + 1);
      }

      return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([cat]) => cat);
    } catch {
      return [];
    }
  }

  private async getOpportunities(): Promise<Array<Record<string, unknown>>> {
    try {
      const opps = await this.prisma.opportunity.findMany({
        where: { isHidden: { not: true } },
        take: 50,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          location: true,
          date: true,
          type: true,
          tags: true,
        },
      });

      return opps.map((o) => ({
        ...o,
        city: o.location ?? '',
        categories: o.category ? [o.category] : [],
        skills: o.tags ?? [],
      }));
    } catch (err) {
      this.logger.warn('Failed to load opportunities for assistant', err);
      return [];
    }
  }

  private async getHistory(
    userId: string,
    clientHistory?: ChatMessage[],
  ): Promise<ChatMessage[]> {
    if (!this.redis.isEnabled) {
      this.logger.warn('Redis unavailable — using stateless assistant mode');
      return clientHistory?.slice(-MAX_HISTORY) ?? [];
    }

    try {
      const key = `${HISTORY_KEY_PREFIX}${userId}`;
      const raw = await this.redis.get(key);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatMessage[];
        return parsed.slice(-MAX_HISTORY);
      }
    } catch (err) {
      this.logger.warn('Failed to read chat history from Redis', err);
    }

    return clientHistory?.slice(-MAX_HISTORY) ?? [];
  }

  private async appendHistory(userId: string, messages: ChatMessage[]): Promise<void> {
    if (!this.redis.isEnabled) return;

    try {
      const key = `${HISTORY_KEY_PREFIX}${userId}`;
      const raw = await this.redis.get(key);
      const existing: ChatMessage[] = raw ? JSON.parse(raw) : [];
      const updated = [...existing, ...messages].slice(-MAX_HISTORY);
      await this.redis.setex(key, HISTORY_TTL, JSON.stringify(updated));
    } catch (err) {
      this.logger.warn('Failed to save chat history to Redis', err);
    }
  }
}
