import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { CreateInviteDto } from './dto/create-invite.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  create(@CurrentUser() user: JwtPayloadUser, @Body() dto: CreateOrganizationDto) {
    return this.organizations.create(user.id, dto);
  }

  @Get('my/members')
  findMyMembers(@CurrentUser() user: JwtPayloadUser) {
    return this.organizations.findMyMembers(user.id);
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.organizations.findById(id);
  }

  @Get(':id/members')
  findMembers(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.organizations.findMembers(id, user.id);
  }

  @Get(':id/invites')
  findInvites(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Query('pendingOnly') pendingOnly?: string,
  ) {
    return this.organizations.findInvites(id, user.id, pendingOnly !== 'false');
  }

  @Post(':id/invites')
  createInvite(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: CreateInviteDto,
  ) {
    return this.organizations.createInvite(id, dto, user.id);
  }

  @Post('invites/accept')
  acceptInvite(@CurrentUser() user: JwtPayloadUser, @Body() dto: AcceptInviteDto) {
    return this.organizations.acceptInvite(dto.token, user.id);
  }

  @Post('invites/:inviteId/revoke')
  revokeInvite(@Param('inviteId') inviteId: string, @CurrentUser() user: JwtPayloadUser) {
    return this.organizations.revokeInvite(inviteId, user.id);
  }
}
