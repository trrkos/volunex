import { Injectable, OnModuleInit, OnModuleDestroy, Optional, Inject } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../modules/redis/redis.service';

const STREAM_PREFIX = 'volunex:events:';
const CONSUMER_GROUP = 'volunex';
const CONSUMER_NAME = 'worker-1';
const BLOCK_MS = 5000;

type Handler = (payload: unknown) => void | Promise<void>;

@Injectable()
export class EventBusService implements OnModuleInit, OnModuleDestroy {
  private readonly handlers = new Map<string, Handler[]>();
  private readonly activeConsumers = new Set<string>();
  private running = false;

  constructor(
    @Optional()
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis | null,
  ) {}

  private get useRedis(): boolean {
    return this.redis != null;
  }

  async publish(topic: string, payload: Record<string, unknown>): Promise<void> {
    if (this.useRedis) {
      const stream = `${STREAM_PREFIX}${topic}`;
      await this.redis!.xadd(stream, '*', 'payload', JSON.stringify(payload));
      return;
    }
    const list = this.handlers.get(topic);
    if (!list?.length) return;
    for (const h of list) {
      try {
        await h(payload);
      } catch {
        // ignore
      }
    }
  }

  subscribe(topic: string, handler: Handler): void {
    const list = this.handlers.get(topic) ?? [];
    list.push(handler);
    this.handlers.set(topic, list);
    if (this.running && this.redis) {
      void this.ensureConsumer(topic);
    }
  }

  async onModuleInit(): Promise<void> {
    if (!this.redis) return;
    this.running = true;
    // Allow other modules (gateways, audit) to register subscribers first
    await new Promise((r) => setTimeout(r, 50));
    const topics = Array.from(this.handlers.keys());
    if (topics.length === 0) return;
    for (const topic of topics) {
      await this.ensureConsumer(topic);
    }
  }

  private async ensureConsumer(topic: string): Promise<void> {
    if (!this.redis || this.activeConsumers.has(topic)) return;
    this.activeConsumers.add(topic);
    const stream = `${STREAM_PREFIX}${topic}`;
    try {
      await this.redis.xgroup('CREATE', stream, CONSUMER_GROUP, '0', 'MKSTREAM').catch(() => {});
    } catch {
      // group may already exist
    }
    this.runConsumer(stream, topic);
  }

  private runConsumer(stream: string, topic: string): void {
    if (!this.redis) return;
    const loop = async () => {
      while (this.running && this.redis) {
        try {
          const result = await this.redis.xreadgroup(
            'GROUP',
            CONSUMER_GROUP,
            CONSUMER_NAME,
            'BLOCK',
            BLOCK_MS,
            'STREAMS',
            stream,
            '>',
          );
          if (!Array.isArray(result) || result.length === 0) continue;
          // ioredis types xreadgroup as unknown[] — guard then cast for iteration
          const entries = result as [string, [string, string[]][]][];
          for (const [, messages] of entries) {
            for (const [id, fields] of messages) {
              let payload: unknown = null;
              for (let i = 0; i < fields.length; i += 2) {
                if (fields[i] === 'payload') {
                  try {
                    payload = JSON.parse(fields[i + 1]);
                  } catch {
                    payload = fields[i + 1];
                  }
                  break;
                }
              }
              const handlers = this.handlers.get(topic) ?? [];
              for (const h of handlers) {
                try {
                  await h(payload);
                } catch {
                  // continue
                }
              }
              await this.redis.xack(stream, CONSUMER_GROUP, id);
            }
          }
        } catch {
          if (this.running) await new Promise((r) => setTimeout(r, 1000));
        }
      }
    };
    loop();
  }

  onModuleDestroy(): void {
    this.running = false;
  }
}
