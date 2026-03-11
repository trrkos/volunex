import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { BadgesService } from './badges.service';

@Controller('badges')
@UseGuards(JwtAuthGuard)
export class BadgesController {
  constructor(private readonly badges: BadgesService) {}

  @Get('my')
  async getMyBadges(@CurrentUser() user: JwtPayloadUser) {
    return this.badges.getUserBadges(user!.id);
  }

  @Get('user/:userId')
  async getUserBadges(@Param('userId') userId: string) {
    const all = await this.badges.getUserBadges(userId);
    return all.filter((b) => b.earned);
  }

  @Post('mark-seen')
  async markSeen(@CurrentUser() user: JwtPayloadUser) {
    await this.badges.markBadgesSeen(user!.id);
    return { ok: true };
  }

  @Get('new-count')
  async getNewCount(@CurrentUser() user: JwtPayloadUser) {
    const count = await this.badges.getNewBadgeCount(user!.id);
    return { count };
  }
}
