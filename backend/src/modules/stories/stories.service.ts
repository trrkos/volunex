import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type CreateStoryInput = {
  organizationId: string;
  title: string;
  content: string;
  imageUrl?: string | null;
  images?: string[];
  opportunityId?: string | null;
  taggedUserIds?: string[];
  isPublished?: boolean;
};

@Injectable()
export class StoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async createStory(dto: CreateStoryInput, authorId: string) {
    return this.prisma.story.create({
      data: {
        organizationId: dto.organizationId,
        authorId,
        title: dto.title,
        content: dto.content,
        imageUrl: dto.imageUrl ?? null,
        images: dto.images ?? [],
        opportunityId: dto.opportunityId ?? null,
        taggedUserIds: dto.taggedUserIds ?? [],
        isPublished: dto.isPublished ?? true,
      },
    });
  }

  async getStoriesFeed(limit: number, offset: number) {
    const stories = await this.prisma.story.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
    return this.enrichStories(stories);
  }

  async getOrgStories(organizationId: string) {
    const stories = await this.prisma.story.findMany({
      where: { organizationId, isPublished: true },
      orderBy: { createdAt: 'desc' },
    });
    return this.enrichStories(stories);
  }

  async likeStory(storyId: string, _userId: string) {
    const exists = await this.prisma.story.findUnique({ where: { id: storyId } });
    if (!exists) {
      throw new NotFoundException({ message: 'Story not found', code: 'NOT_FOUND' });
    }
    return this.prisma.story.update({
      where: { id: storyId },
      data: { likesCount: { increment: 1 } },
    });
  }

  async deleteStory(id: string, requesterId: string) {
    const story = await this.prisma.story.findUnique({ where: { id } });
    if (!story) {
      throw new NotFoundException({ message: 'Story not found', code: 'NOT_FOUND' });
    }

    const requester = await this.prisma.user.findUnique({
      where: { id: requesterId },
      select: { role: true },
    });
    const isAdmin = requester?.role === UserRole.ADMIN;
    const isAuthor = story.authorId === requesterId;

    if (!isAdmin && !isAuthor) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' });
    }

    return this.prisma.story.delete({ where: { id } });
  }

  private async enrichStories(
    stories: Array<{
      id: string;
      organizationId: string;
      authorId: string;
      title: string;
      content: string;
      imageUrl: string | null;
      images: string[];
      opportunityId: string | null;
      taggedUserIds: string[];
      likesCount: number;
      viewsCount: number;
      isPublished: boolean;
      createdAt: Date;
      updatedAt: Date;
    }>,
  ) {
    const organizationIds = [...new Set(stories.map((story) => story.organizationId))];
    const authorIds = [...new Set(stories.map((story) => story.authorId))];
    const opportunityIds = [
      ...new Set(
        stories
          .map((story) => story.opportunityId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const taggedUserIds = [
      ...new Set(stories.flatMap((story) => story.taggedUserIds).filter(Boolean)),
    ];

    const [organizations, authors, opportunities, taggedUsers] = await Promise.all([
      this.prisma.organization.findMany({
        where: { id: { in: organizationIds } },
        select: { id: true, name: true, isVerified: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: authorIds } },
        select: { id: true, name: true, avatar: true },
      }),
      this.prisma.opportunity.findMany({
        where: { id: { in: opportunityIds } },
        select: { id: true, title: true, category: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: taggedUserIds } },
        select: { id: true, name: true, avatar: true },
      }),
    ]);

    const orgById = new Map(organizations.map((org) => [org.id, org]));
    const authorById = new Map(authors.map((author) => [author.id, author]));
    const opportunityById = new Map(opportunities.map((opportunity) => [opportunity.id, opportunity]));
    const taggedUserById = new Map(taggedUsers.map((user) => [user.id, user]));

    return stories.map((story) => ({
      ...story,
      organization: orgById.get(story.organizationId) ?? null,
      author: authorById.get(story.authorId) ?? null,
      opportunity: story.opportunityId ? opportunityById.get(story.opportunityId) ?? null : null,
      taggedUsers: story.taggedUserIds
        .map((id) => taggedUserById.get(id))
        .filter((user): user is { id: string; name: string; avatar: string | null } =>
          Boolean(user),
        ),
    }));
  }
}
