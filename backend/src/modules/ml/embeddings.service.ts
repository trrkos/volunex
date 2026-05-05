import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MlService } from './ml.service';

const EMBEDDING_DIMENSIONS = 768;

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mlService: MlService,
  ) {}

  async updateOpportunityEmbedding(id: string): Promise<void> {
    try {
      const opportunity = await this.prisma.opportunity.findUnique({
        where: { id },
        select: {
          title: true,
          description: true,
          location: true,
          category: true,
          tags: true,
        },
      });
      if (!opportunity) return;

      const text = this.joinText([
        opportunity.title,
        opportunity.description,
        opportunity.location,
        opportunity.category,
        ...(opportunity.tags ?? []),
      ]);
      const embedding = await this.embedPassage(text);
      if (!embedding) return;

      await this.prisma.$executeRawUnsafe(
        'UPDATE opportunities SET embedding = $1::vector WHERE id = $2',
        this.toVectorLiteral(embedding),
        id,
      );
    } catch (err) {
      this.logger.warn(`Failed to update opportunity embedding ${id}`, err);
    }
  }

  async updateUserEmbedding(id: string): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
        select: {
          city: true,
          skills: true,
          bio: true,
        },
      });
      if (!user) return;

      const text = this.joinText([
        user.city,
        ...(user.skills ?? []),
        user.bio,
      ]);
      const embedding = await this.embedPassage(text);
      if (!embedding) return;

      await this.prisma.$executeRawUnsafe(
        'UPDATE users SET profile_embedding = $1::vector WHERE id = $2',
        this.toVectorLiteral(embedding),
        id,
      );
    } catch (err) {
      this.logger.warn(`Failed to update user embedding ${id}`, err);
    }
  }

  private async embedPassage(text: string): Promise<number[] | null> {
    if (!text.trim()) return null;
    const embeddings = await this.mlService.embedTexts([text], 'passage');
    return embeddings?.[0] ?? null;
  }

  private joinText(parts: Array<string | null | undefined>): string {
    return parts
      .map((part) => part?.trim())
      .filter((part): part is string => !!part)
      .join(' ');
  }

  private toVectorLiteral(embedding: number[]): string {
    if (embedding.length !== EMBEDDING_DIMENSIONS) {
      throw new Error(`Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${embedding.length}`);
    }
    const values = embedding.map((value) => {
      const numberValue = Number(value);
      if (!Number.isFinite(numberValue)) {
        throw new Error('Embedding contains non-finite value');
      }
      return numberValue.toString();
    });
    return `[${values.join(',')}]`;
  }
}
