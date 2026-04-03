import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { ChallengesService } from './challenges.service';

@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challenges: ChallengesService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: JwtPayloadUser) {
    return this.challenges.getChallenges(user?.id);
  }

  @Get('public')
  listPublic() {
    return this.challenges.getChallenges();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.challenges.getChallenge(id, user?.id);
  }

  @Post(':id/join')
  @UseGuards(JwtAuthGuard)
  join(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.challenges.joinChallenge(id, user!.id);
  }

  @Get(':id/leaderboard')
  leaderboard(@Param('id') id: string) {
    return this.challenges.getChallengeLeaderboard(id);
  }
}
