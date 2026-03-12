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

  async getHybridRecommendations(payload: {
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
    interactions: Array<{
      userId: string;
      opportunityId: string;
      weight: number;
    }>;
    topN?: number;
    weights?: { bert: number; cf: number; rules: number };
  }): Promise<
    Array<{
      opportunityId: string;
      title: string;
      finalScore: number;
      bertScore: number | null;
      cfScore: number | null;
      ruleScore: number;
      reasons: string[];
      algorithm: string;
    }>
  > {
    try {
      const body = {
        ...payload,
        weights: payload.weights ?? { bert: 0.4, cf: 0.4, rules: 0.2 },
      };
      const res = await fetch(`${this.baseUrl}/hybrid-recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      const data = await res.json();
      return data.recommendations ?? [];
    } catch (err) {
      this.logger.warn('Hybrid ML unavailable', err);
      return [];
    }
  }

  async analyzeSentiment(review: {
    text?: string;
    rating?: number;
  }): Promise<{
    sentiment: string;
    score: number;
    confidence: number;
    emotions: string[];
    aspects: Record<string, string>;
    summary: string;
  }> {
    try {
      const res = await fetch(`${this.baseUrl}/sentiment/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviews: [{ text: review.text, rating: review.rating }],
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      const data = await res.json();
      return data.results[0];
    } catch {
      const score = review.rating ? (review.rating - 1) / 4 : 0.5;
      return {
        sentiment:
          score >= 0.65 ? 'positive' : score <= 0.35 ? 'negative' : 'neutral',
        score,
        confidence: 0.5,
        emotions: [],
        aspects: {},
        summary: 'Анализ по рейтингу',
      };
    }
  }

  async getOpportunitySentiment(
    opportunityId: string,
    reviews: Array<{ text?: string | null; rating: number }>,
  ): Promise<{
    overallScore: number | null;
    label: string;
    reviewCount: number;
    positiveRatio: number;
    negativeRatio: number;
    topEmotions: string[];
    sentimentBoost: number;
  }> {
    try {
      const res = await fetch(`${this.baseUrl}/sentiment/opportunity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opportunityId, reviews }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      return res.json();
    } catch {
      const avg = reviews.length
        ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
        : 3;
      const score = (avg - 1) / 4;
      return {
        overallScore: score,
        label:
          score >= 0.65 ? 'positive' : score <= 0.35 ? 'negative' : 'neutral',
        reviewCount: reviews.length,
        positiveRatio:
          reviews.length > 0
            ? reviews.filter((r) => r.rating >= 4).length / reviews.length
            : 0,
        negativeRatio:
          reviews.length > 0
            ? reviews.filter((r) => r.rating <= 2).length / reviews.length
            : 0,
        topEmotions: [],
        sentimentBoost: 0,
      };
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
