import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MlService } from '../ml/ml.service';
import { ReviewTargetType } from '@prisma/client';

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mlService: MlService,
  ) {}

  async createReview(data: {
    userId: string;
    opportunityId: string;
    rating: number;
    text?: string;
  }) {
    const opportunity = await this.prisma.opportunity.findUnique({
      where: { id: data.opportunityId },
      select: { organizationId: true },
    });
    if (!opportunity) {
      throw new Error('Opportunity not found');
    }

    const review = await this.prisma.review.upsert({
      where: {
        authorId_opportunityId: {
          authorId: data.userId,
          opportunityId: data.opportunityId,
        },
      },
      create: {
        authorId: data.userId,
        opportunityId: data.opportunityId,
        targetId: data.opportunityId,
        targetType: ReviewTargetType.OPPORTUNITY,
        rating: data.rating,
        text: data.text,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      update: {
        rating: data.rating,
        text: data.text,
        analyzedAt: null,
      },
    });

    this.analyzeSentiment(review.id).catch(() => {});
    this.recalcOrgRating(opportunity.organizationId).catch(() => {});

    return review;
  }

  private async recalcOrgRating(organizationId: string) {
    const rows = await this.prisma.review.findMany({
      where: {
        targetType: ReviewTargetType.OPPORTUNITY,
        opportunity: { organizationId },
      },
      select: { rating: true },
    });

    const count = rows.length;
    const avg = count > 0 ? rows.reduce((s, r) => s + r.rating, 0) / count : null;

    await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        avgRating: avg,
        reviewCount: count,
      },
    });
  }

  private async analyzeSentiment(reviewId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });
    if (!review) return;

    try {
      const result = await this.mlService.analyzeSentiment({
        text: review.text ?? undefined,
        rating: review.rating,
      });

      await this.prisma.review.update({
        where: { id: reviewId },
        data: {
          sentimentLabel: result.sentiment,
          sentimentScore: result.score,
          emotions: result.emotions,
          aspects: result.aspects as object,
          analyzedAt: new Date(),
        },
      });
    } catch (err) {
      this.logger.warn(`Sentiment analysis failed for review ${reviewId}`, err);
    }
  }

  async getOpportunitySentiment(opportunityId: string) {
    const reviews = await this.prisma.review.findMany({
      where: { opportunityId, analyzedAt: { not: null } },
      select: {
        rating: true,
        text: true,
        sentimentLabel: true,
        sentimentScore: true,
        emotions: true,
      },
    });

    if (!reviews.length) {
      return {
        overallScore: null,
        label: 'no_reviews',
        reviewCount: 0,
        positiveRatio: 0,
        negativeRatio: 0,
        topEmotions: [] as string[],
        sentimentBoost: 0,
      };
    }

    return this.mlService.getOpportunitySentiment(
      opportunityId,
      reviews.map((r) => ({ text: r.text, rating: r.rating })),
    );
  }

  async listOpportunityReviews(opportunityId: string) {
    return this.prisma.review.findMany({
      where: { opportunityId },
      include: {
        author: {
          select: { id: true, name: true, avatar: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
