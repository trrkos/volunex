import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Keys for `EmailLog.type` — transactional / digest emails. */
export const EMAIL_LOG_TYPE = {
  WEEKLY_DIGEST: 'WEEKLY_DIGEST',
  NEW_APPLICATION: 'NEW_APPLICATION',
  EVENT_REMINDER: 'EVENT_REMINDER',
  THANK_YOU: 'THANK_YOU',
  REVIEW_REQUEST: 'REVIEW_REQUEST',
  WAITLIST_PROMOTION: 'WAITLIST_PROMOTION',
} as const;

export type EmailLogType = (typeof EMAIL_LOG_TYPE)[keyof typeof EMAIL_LOG_TYPE];

@Injectable()
export class EmailLogService {
  constructor(private readonly prisma: PrismaService) {}

  async logEmail(userId: string, type: string, referenceId: string): Promise<void> {
    try {
      await this.prisma.emailLog.create({
        data: { userId, type, referenceId },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        return;
      }
      throw e;
    }
  }

  async wasEmailSent(userId: string, type: string, referenceId: string): Promise<boolean> {
    const row = await this.prisma.emailLog.findUnique({
      where: {
        userId_type_referenceId: { userId, type, referenceId },
      },
      select: { id: true },
    });
    return row != null;
  }
}
