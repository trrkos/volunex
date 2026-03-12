import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export type ServiceStatus = 'ok' | 'error' | 'disabled';

export interface HealthResult {
  status: 'ok' | 'degraded' | 'error';
  timestamp: string;
  uptime: number;
  version: string;
  services: {
    database: ServiceStatus;
    redis: ServiceStatus;
    ml: ServiceStatus;
  };
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {}

  private getVersion(): string {
    try {
      const path = join(__dirname, '../../../package.json');
      const pkg = JSON.parse(readFileSync(path, 'utf-8')) as { version?: string };
      return pkg.version ?? '0.0.0';
    } catch {
      return '0.0.0';
    }
  }

  private async checkDatabase(): Promise<ServiceStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'ok';
    } catch {
      return 'error';
    }
  }

  private async checkRedis(): Promise<ServiceStatus> {
    if (!this.redis.isEnabled) return 'disabled';
    try {
      const ok = await this.redis.ping();
      return ok ? 'ok' : 'error';
    } catch {
      return 'error';
    }
  }

  private async checkMl(): Promise<ServiceStatus> {
    const baseUrl = this.config.get<string>('ML_SERVICE_URL')?.trim();
    if (!baseUrl) return 'disabled';
    try {
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/health`, {
        signal: AbortSignal.timeout(3000),
      });
      return res.ok ? 'ok' : 'error';
    } catch {
      return 'error';
    }
  }

  async check(): Promise<{ ok: true }> {
    await this.prisma.$queryRaw`SELECT 1`;
    if (this.redis.isEnabled) {
      const redisOk = await this.redis.ping();
      if (!redisOk) throw new Error('Redis unavailable');
    }
    return { ok: true };
  }

  async getDetailedHealth(): Promise<HealthResult> {
    const [database, redis, ml] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkMl(),
    ]);
    const services = { database, redis, ml };
    let status: HealthResult['status'] = 'ok';
    if (database === 'error') status = 'error';
    else if (redis === 'error' || ml === 'error') status = 'degraded';
    return {
      status,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: this.getVersion(),
      services,
    };
  }
}
