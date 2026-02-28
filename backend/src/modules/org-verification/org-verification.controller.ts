import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { OrgVerificationService } from './org-verification.service';
import { SubmitOrgVerificationDto } from './dto/submit-org-verification.dto';
import { SetOrgVerificationStatusDto } from './dto/set-org-verification-status.dto';
import { ListOrgVerificationQueryDto } from './dto/list-org-verification-query.dto';

@Controller('org-verification')
export class OrgVerificationController {
  constructor(private readonly orgVerification: OrgVerificationService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  submit(@CurrentUser() user: JwtPayloadUser, @Body() dto: SubmitOrgVerificationDto) {
    return this.orgVerification.submit(user.id, dto);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  setStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SetOrgVerificationStatusDto,
  ) {
    return this.orgVerification.setStatus(id, dto, user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  list(@Query() query: ListOrgVerificationQueryDto) {
    return this.orgVerification.list(query);
  }
}
