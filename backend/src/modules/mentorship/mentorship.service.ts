import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

const MENTOR_MIN_HOURS = 50;
const MENTOR_MAX_ACTIVE_MENTEES = 3;

const mentorSelect = {
  id: true,
  name: true,
  avatar: true,
  bio: true,
  mentorBio: true,
  mentorSince: true,
  impactHours: true,
  skills: true,
  volunteerDna: { select: { dnaType: true } },
  userBadges: {
    take: 3,
    orderBy: { earnedAt: 'desc' as const },
    select: { badge: { select: { id: true, name: true, emoji: true } } },
  },
  _count: {
    select: {
      mentorships: {
        where: { status: 'COMPLETED' },
      },
    },
  },
};

@Injectable()
export class MentorshipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async getAvailableMentors() {
    const mentors = await this.prisma.user.findMany({
      where: {
        isMentor: true,
        mentorships: {
          none: {
            status: 'ACTIVE',
          },
        },
      },
      select: {
        ...mentorSelect,
        mentorships: {
          where: { status: 'ACTIVE' },
          select: { id: true },
        },
      },
      orderBy: { impactHours: 'desc' },
    });

    return mentors
      .filter((m) => m.mentorships.length < MENTOR_MAX_ACTIVE_MENTEES)
      .map(({ mentorships: _m, ...mentor }) => ({
        ...mentor,
        activeMentees: _m.length,
        completedMentees: mentor._count.mentorships,
      }));
  }

  async applyForMentor(userId: string, bio: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isMentor: true, impactHours: true },
    });

    if (!user) throw new NotFoundException('User not found');
    if (user.isMentor) throw new ConflictException('Already a mentor');
    if (user.impactHours < MENTOR_MIN_HOURS) {
      throw new BadRequestException(
        `At least ${MENTOR_MIN_HOURS} volunteer hours required to become a mentor`,
      );
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        isMentor: true,
        mentorSince: new Date(),
        mentorBio: bio,
      },
      select: { id: true, isMentor: true, mentorSince: true, mentorBio: true },
    });
  }

  async requestMentorship(menteeId: string, mentorId: string) {
    if (menteeId === mentorId) {
      throw new BadRequestException('Cannot request mentorship from yourself');
    }

    const mentor = await this.prisma.user.findUnique({
      where: { id: mentorId },
      select: {
        isMentor: true,
        name: true,
        mentorships: { where: { status: 'ACTIVE' }, select: { id: true } },
      },
    });

    if (!mentor || !mentor.isMentor) {
      throw new NotFoundException('Mentor not found');
    }
    if (mentor.mentorships.length >= MENTOR_MAX_ACTIVE_MENTEES) {
      throw new ConflictException('Mentor has reached the maximum number of active mentees');
    }

    const existing = await this.prisma.mentorship.findUnique({
      where: { mentorId_menteeId: { mentorId, menteeId } },
    });
    if (existing) {
      throw new ConflictException('Mentorship already exists');
    }

    const mentorship = await this.prisma.mentorship.create({
      data: { mentorId, menteeId },
    });

    await this.notifications.create({
      userId: mentorId,
      type: NotificationType.SYSTEM,
      title: 'Новый запрос на менторство',
      body: 'Кто-то хочет стать вашим подопечным. Откройте страницу менторства для подробностей.',
      link: '/mentorship',
    });

    return mentorship;
  }

  async getMyMentorship(userId: string) {
    const [asMentor, asMentee] = await Promise.all([
      this.prisma.mentorship.findMany({
        where: { mentorId: userId, status: 'ACTIVE' },
        include: {
          mentee: {
            select: {
              id: true,
              name: true,
              avatar: true,
              impactHours: true,
              skills: true,
              volunteerDna: { select: { dnaType: true } },
            },
          },
        },
      }),
      this.prisma.mentorship.findFirst({
        where: { menteeId: userId, status: 'ACTIVE' },
        include: {
          mentor: { select: mentorSelect },
        },
      }),
    ]);

    return { asMentor, asMentee };
  }

  async completeMentorship(id: string, userId: string) {
    const mentorship = await this.prisma.mentorship.findUnique({
      where: { id },
    });

    if (!mentorship) throw new NotFoundException('Mentorship not found');
    if (mentorship.status !== 'ACTIVE') {
      throw new BadRequestException('Mentorship is not active');
    }
    if (mentorship.mentorId !== userId && mentorship.menteeId !== userId) {
      throw new ForbiddenException('Not a participant of this mentorship');
    }

    return this.prisma.mentorship.update({
      where: { id },
      data: { status: 'COMPLETED', endedAt: new Date() },
    });
  }
}
