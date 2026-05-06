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
      embedding?: number[];
    };
    opportunities: Array<{
      id: string;
      title: string;
      description: string;
      city?: string;
      categories: string[];
      skills: string[];
      embedding?: number[];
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
      lat?: number;
      lng?: number;
      categories: string[];
      skills: string[];
      bio?: string;
      embedding?: number[];
    };
    opportunities: Array<{
      id: string;
      title: string;
      description: string;
      city?: string;
      lat?: number;
      lng?: number;
      categories: string[];
      skills: string[];
      embedding?: number[];
    }>;
    interactions: Array<{
      userId: string;
      opportunityId: string;
      weight: number;
    }>;
    volunteerReviewTexts?: string[];
    opportunityReviewMap?: Record<string, string[]>;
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
      reasonDetails: Array<{
        type: string;
        label: string;
        km?: number;
        similarity_pct?: number;
      }>;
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

  async embedTexts(
    texts: string[],
    type: 'query' | 'passage',
  ): Promise<number[][] | null> {
    try {
      const res = await fetch(`${this.baseUrl}/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts, type }),
        signal: AbortSignal.timeout(120000),
      });
      if (!res.ok) throw new Error(`ML embed error: ${res.status}`);
      const data = (await res.json()) as { embeddings?: number[][] };
      return data.embeddings ?? null;
    } catch (err) {
      this.logger.warn('Embedding ML unavailable', err);
      return null;
    }
  }

  async ragChat(payload: {
    message: string;
    context_items: Array<{
      id: string;
      title: string;
      description?: string;
      category?: string;
      city?: string;
      location?: string;
      date?: string;
      organizationName?: string;
      detailPath?: string;
    }>;
    conversation_history?: Array<{
      role: 'user' | 'assistant';
      content: string;
    }>;
    language?: 'ru' | 'en';
  }): Promise<{
    answer: string;
    method: 'rag' | 'rule_based_fallback';
    referenced_opportunity_ids: string[];
    context_count: number;
    llm_provider?: string | null;
  } | null> {
    try {
      const res = await fetch(`${this.baseUrl}/assistant/rag-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(35000),
      });
      if (!res.ok) throw new Error(`ML RAG assistant error: ${res.status}`);
      return res.json();
    } catch (err) {
      this.logger.warn('RAG assistant ML unavailable', err);
      return null;
    }
  }

  async getCfOnlyRecommendations(
    payload: Parameters<MlService['getHybridRecommendations']>[0],
  ): ReturnType<MlService['getHybridRecommendations']> {
    try {
      const res = await fetch(`${this.baseUrl}/recommendations/cf-only`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      const data = await res.json();
      return data.recommendations ?? [];
    } catch (err) {
      this.logger.warn('CF-only ML unavailable', err);
      return [];
    }
  }

  async getBertOnlyRecommendations(
    payload: Parameters<MlService['getHybridRecommendations']>[0],
  ): ReturnType<MlService['getHybridRecommendations']> {
    try {
      const res = await fetch(`${this.baseUrl}/recommendations/bert-only`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      const data = await res.json();
      return data.recommendations ?? [];
    } catch (err) {
      this.logger.warn('BERT-only ML unavailable', err);
      return [];
    }
  }

  async getReviewProfile(
    texts: string[],
  ): Promise<{ topKeywords: string[]; totalReviews: number }> {
    try {
      const res = await fetch(`${this.baseUrl}/review-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      return res.json();
    } catch (err) {
      this.logger.warn('Review profile unavailable', err);
      return { topKeywords: [], totalReviews: texts.length };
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

  async naturalSearch(payload: {
    query: string;
    opportunities: Array<{
      id: string;
      title: string;
      description: string;
      city?: string;
      categories: string[];
      skills: string[];
    }>;
    topN?: number;
  }): Promise<Array<{ opportunityId: string; score: number; title: string }>> {
    try {
      const res = await fetch(`${this.baseUrl}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: payload.query, opportunities: payload.opportunities, topN: payload.topN ?? 10 }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`ML search error: ${res.status}`);
      const data = await res.json();
      return data.results ?? [];
    } catch (err) {
      this.logger.warn('ML natural search unavailable', err);
      return [];
    }
  }

  async suggestTags(payload: {
    title: string;
    description: string;
    opportunities?: Array<{ id: string; title: string; description: string; category?: string }>;
  }): Promise<{
    categories: string[];
    tags: string[];
    target_audience: string;
    time_commitment: string;
    confidence: number;
    sdg_goals: string[];
  }> {
    const res = await fetch(`${this.baseUrl}/opportunities/suggest-tags`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      throw new Error(`ML tagging service error: ${res.status}`);
    }
    return res.json();
  }

  async findSimilarOpportunities(
    title: string,
    description: string,
    corpus: Array<{
      id: string;
      title: string;
      description: string;
      category?: string;
      city?: string;
      date?: string;
    }>,
    limit = 5,
  ): Promise<{
    similar: Array<{ id: string; title: string; similarity: number; category: string; city: string; date: string | null }>;
    isDuplicate: boolean;
  }> {
    try {
      const res = await fetch(`${this.baseUrl}/opportunities/find-similar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, limit, opportunities: corpus }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      return res.json();
    } catch (err) {
      this.logger.warn('find-similar ML unavailable', err);
      return { similar: [], isDuplicate: false };
    }
  }

  async suggestEventTiming(payload: {
    category: string;
    city?: string;
    durationHours?: number;
    targetVolunteers?: number;
    organizerId?: string;
    historicalData?: Array<{
      dayOfWeek: string;
      hour: number;
      applicationsCount: number;
      category: string;
      city?: string;
    }>;
  }): Promise<{
    recommendations: Array<{
      dayOfWeek: string;
      timeOfDay: string;
      score: number;
      expectedApplicants: number;
      reasoning: string;
    }>;
    bestSlot: {
      dayOfWeek: string;
      timeOfDay: string;
      score: number;
      expectedApplicants: number;
      reasoning: string;
    } | null;
    insights: string[];
  }> {
    try {
      const res = await fetch(`${this.baseUrl}/scheduling/suggest-timing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      return res.json();
    } catch (err) {
      this.logger.warn('Scheduling ML unavailable', err);
      return { recommendations: [], bestSlot: null, insights: [] };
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
