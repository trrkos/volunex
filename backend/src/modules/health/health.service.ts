import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async check(): Promise<{ ok: true }> {
    await this.prisma.$queryRaw`SELECT 1`;
    if (this.redis.isEnabled) {
      const redisOk = await this.redis.ping();
      if (!redisOk) throw new Error('Redis unavailable');
    }
    return { ok: true };
  }
}
