import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { DigestService } from './digest.service';

@Controller('admin/digest')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class DigestController {
  constructor(private readonly digest: DigestService) {}

  @Post('send-now')
  async sendNow() {
    return this.digest.sendWeeklyDigestsNow();
  }

  @Post('send-test')
  async sendTest(
    @Query('email') email: string | undefined,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    const trimmed = email?.trim();
    if (!trimmed) {
      throw new BadRequestException({ message: 'email query required', code: 'BAD_REQUEST' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      throw new BadRequestException({ message: 'invalid email', code: 'BAD_REQUEST' });
    }
    return this.digest.sendTestDigest(trimmed, user.id);
  }

  @Get('stats')
  async stats() {
    return this.digest.getStats();
  }
}
