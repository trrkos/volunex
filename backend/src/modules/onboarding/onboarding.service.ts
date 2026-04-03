import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CompleteOnboardingDto } from './dto/complete-onboarding.dto';

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  async complete(userId: string, dto: CompleteOnboardingDto): Promise<{ success: true; recommendationsCount: number }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('User not found');

    const existingSettings = (user.settings as Record<string, unknown>) ?? {};

    const updatedSettings = {
      ...existingSettings,
      onboarding: {
        completed: true,
        completedAt: new Date().toISOString(),
      },
      matching: {
        ...((existingSettings.matching as Record<string, unknown>) ?? {}),
        categories: dto.categories ?? [],
        availability: dto.availability ?? [],
        hoursPerMonth: dto.hoursPerMonth ?? '5-10',
      },
    };

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        city: dto.city?.trim() || user.city,
        skills: dto.skills ?? user.skills,
        settings: updatedSettings,
      },
    });

    const recommendationsCount = await this.prisma.opportunity.count({
      where: {
        isHidden: { not: true },
        ...(dto.categories && dto.categories.length > 0
          ? { category: { in: dto.categories } }
          : {}),
      },
    });

    return { success: true, recommendationsCount };
  }
}
