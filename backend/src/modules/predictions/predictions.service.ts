import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HourEntryStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ActivityPrediction {
  date: string;
  predictedHours: number;
  confidence: number;
}

export interface ActivityForecast {
  predictions: ActivityPrediction[];
  trend: 'growing' | 'stable' | 'declining';
  peakMonth: string;
  totalPredictedHours: number;
  insights: string[];
}

@Injectable()
export class PredictionsService {
  private readonly logger = new Logger(PredictionsService.name);
  private readonly mlBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.mlBaseUrl = this.config.get<string>('ML_SERVICE_URL', 'http://localhost:8000');
  }

  async getMyActivityForecast(userId: string): Promise<ActivityForecast> {
    const since = new Date();
    since.setFullYear(since.getFullYear() - 1);

    const entries = await this.prisma.hourEntry.findMany({
      where: {
        volunteerId: userId,
        status: HourEntryStatus.VERIFIED,
        date: { gte: since },
      },
      select: { date: true, hours: true },
      orderBy: { date: 'asc' },
    });

    const historicalData = entries.map((e) => ({
      date: e.date.toISOString().slice(0, 10),
      hours: Number(e.hours),
    }));

    return this.callMlPredictions(userId, historicalData);
  }

  private async callMlPredictions(
    userId: string,
    historicalData: Array<{ date: string; hours: number }>,
  ): Promise<ActivityForecast> {
    try {
      const res = await fetch(`${this.mlBaseUrl}/predictions/volunteer-activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, historicalData }),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) throw new Error(`ML predictions error: ${res.status}`);
      return res.json() as Promise<ActivityForecast>;
    } catch (err) {
      this.logger.warn('ML predictions service unavailable, returning fallback', err);
      return this.buildFallbackForecast();
    }
  }

  private buildFallbackForecast(): ActivityForecast {
    const today = new Date();
    const predictions: ActivityPrediction[] = Array.from({ length: 3 }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth() + i + 1, 1);
      return {
        date: d.toISOString().slice(0, 10),
        predictedHours: 0,
        confidence: 0.3,
      };
    });
    return {
      predictions,
      trend: 'stable',
      peakMonth: '',
      totalPredictedHours: 0,
      insights: ['Недостаточно данных для прогноза.'],
    };
  }
}
