import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfferDto } from './dto/create-offer.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListOffersDto } from './dto/list-offers.dto';
import { ListRequestsDto } from './dto/list-requests.dto';

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

  async getSkillOffers(filters: ListOffersDto) {
    return this.prisma.skillOffer.findMany({
      where: {
        isActive: true,
        ...(filters.skillName && {
          skillName: { contains: filters.skillName, mode: 'insensitive' },
        }),
        ...(filters.category && { category: filters.category }),
        ...(filters.remote !== undefined && { remote: filters.remote }),
        ...(filters.city && {
          city: { contains: filters.city, mode: 'insensitive' },
        }),
      },
      include: {
        user: { select: { id: true, name: true, avatar: true, city: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOffer(userId: string, dto: CreateOfferDto) {
    return this.prisma.skillOffer.create({
      data: {
        userId,
        skillName: dto.skillName,
        description: dto.description,
        hoursAvail: dto.hoursAvail,
        remote: dto.remote ?? true,
        city: dto.city,
        category: dto.category,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
    });
  }

  async getSkillRequests(filters: ListRequestsDto) {
    return this.prisma.skillRequest.findMany({
      where: {
        status: 'OPEN',
        ...(filters.skillName && {
          skillName: { contains: filters.skillName, mode: 'insensitive' },
        }),
        ...(filters.deadline && {
          deadline: { lte: new Date(filters.deadline) },
        }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRequest(orgId: string, dto: CreateRequestDto) {
    return this.prisma.skillRequest.create({
      data: {
        orgId,
        skillName: dto.skillName,
        description: dto.description,
        hoursNeeded: dto.hoursNeeded,
        deadline: dto.deadline ? new Date(dto.deadline) : undefined,
        status: 'OPEN',
      },
    });
  }

  async matchOfferToRequest(offerId: string, requestId: string) {
    const [offer, request] = await Promise.all([
      this.prisma.skillOffer.findUnique({
        where: { id: offerId },
        include: { user: true },
      }),
      this.prisma.skillRequest.findUnique({ where: { id: requestId } }),
    ]);

    if (!offer) throw new NotFoundException('Skill offer not found');
    if (!request) throw new NotFoundException('Skill request not found');
    if (request.status !== 'OPEN') {
      throw new BadRequestException('Request is already matched or closed');
    }

    await this.prisma.skillRequest.update({
      where: { id: requestId },
      data: { offerId, status: 'MATCHED' },
    });

    return { offerId, requestId, status: 'MATCHED' };
  }
}
