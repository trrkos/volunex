import { NotFoundException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BadgesService } from '../badges/badges.service';
import type { UpdateMeDto } from './dto/update-me.dto';

export type UserResponse = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  avatar: string | null;
  skills: string[];
  locale: string | null;
  impactHours: number;
  bio: string | null;
  city: string | null;
  phone: string | null;
  telegram: string | null;
  settings: unknown;
  createdAt: Date;
  updatedAt: Date;
};

function toUserResponse(row: {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  avatar: string | null;
  skills: string[];
  locale: string | null;
  impactHours: number;
  bio: string | null;
  city: string | null;
  phone: string | null;
  telegram: string | null;
  settings: unknown;
  createdAt: Date;
  updatedAt: Date;
}): UserResponse {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    avatar: row.avatar,
    skills: row.skills,
    locale: row.locale,
    impactHours: row.impactHours,
    bio: row.bio,
    city: row.city,
    phone: row.phone,
    telegram: row.telegram,
    settings: row.settings,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Minimal public profile when isPublic is false */
export type UserPublicMinimal = Pick<UserResponse, 'id' | 'name' | 'avatar'>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly badgesService: BadgesService,
  ) {}

  async findById(id: string, requestorId: string | null): Promise<UserResponse | UserPublicMinimal> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        avatar: true,
        skills: true,
        locale: true,
        impactHours: true,
        bio: true,
        city: true,
        phone: true,
        telegram: true,
        settings: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) throw new NotFoundException({ message: 'User not found', code: 'NOT_FOUND' });
    if (requestorId === user.id) return toUserResponse(user);
    const settings = (user.settings as { profile?: { isPublic?: boolean } } | null) ?? {};
    const isPublic = settings.profile?.isPublic !== false;
    if (isPublic) return toUserResponse(user);
    return { id: user.id, name: user.name, avatar: user.avatar };
  }

  async updateMe(userId: string, dto: UpdateMeDto): Promise<UserResponse> {
    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.bio !== undefined) data.bio = dto.bio;
    if (dto.city !== undefined) data.city = dto.city;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.telegram !== undefined) data.telegram = dto.telegram;
    if (dto.skills !== undefined) data.skills = dto.skills;
    if (dto.locale !== undefined) data.locale = dto.locale;
    if (dto.settings !== undefined) data.settings = dto.settings;
    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        avatar: true,
        skills: true,
        locale: true,
        impactHours: true,
        bio: true,
        city: true,
        phone: true,
        telegram: true,
        settings: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    this.badgesService.evaluate(userId).catch(() => {});

    return toUserResponse(user);
  }
}
