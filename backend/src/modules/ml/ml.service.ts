import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MlService {
  private readonly logger = new Logger(MlService.name);
  private readonly baseUrl: string;

  constructor(private config: ConfigService) {
    this.baseUrl = this.config.get<string>('ML_SERVICE_URL', 'http://localhost:8000');
  }

  async getRecommendations(payload: {
    volunteer: {
      userId: string;
      city?: string;
      categories: string[];
      skills: string[];
      bio?: string;
    };
    opportunities: Array<{
      id: string;
      title: string;
      description: string;
      city?: string;
      categories: string[];
      skills: string[];
    }>;
    topN?: number;
  }): Promise<Array<{ opportunityId: string; score: number; reasons: string[] }>> {
    try {
      const res = await fetch(`${this.baseUrl}/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) throw new Error(`ML service error: ${res.status}`);
      const data = await res.json();
      return data.recommendations ?? [];
    } catch (err) {
      this.logger.warn('ML service unavailable, returning empty recommendations', err);
      return [];
    }
  }

  async getCandidateMatches(payload: {
    opportunity: {
      id: string;
      title: string;
      description: string;
      city?: string;
      categories: string[];
      skills: string[];
    };
    candidates: Array<{
      applicationId: string;
      userId: string;
      city?: string;
      categories: string[];
      skills: string[];
      bio?: string;
    }>;
  }): Promise<Array<{ applicationId: string; userId: string; score: number; reasons: string[] }>> {
    try {
      const res = await fetch(`${this.baseUrl}/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) throw new Error(`ML service error: ${res.status}`);
      const data = await res.json();
      return data.matches ?? [];
    } catch (err) {
      this.logger.warn('ML service unavailable, returning empty matches', err);
      return [];
    }
  }
}
