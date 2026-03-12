import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { isFeatureEnabled } from '../../config/env.validation';
import { AdminService } from './admin.service';
import { SetUserRoleDto } from './dto/set-user-role.dto';
import { SetUserStatusDto } from './dto/set-user-status.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { SetVisibilityDto } from './dto/set-visibility.dto';
import { UpdatePlatformSettingsDto } from './dto/update-platform-settings.dto';
import { MlSettingsDto } from './dto/ml-settings.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly config: ConfigService,
  ) {}

  @Get('companies')
  async listCompanies() {
    if (!isFeatureEnabled(this.config.get<string>('FEATURE_ESG'))) {
      throw new NotFoundException({ message: 'ESG not enabled', code: 'NOT_FOUND' });
    }
    return this.admin.listCompanies();
  }

  @Patch('users/:id/role')
  setUserRole(
    @Param('id') userId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SetUserRoleDto,
  ) {
    return this.admin.setUserRole(userId, dto, user.id);
  }

  @Patch('users/:id/status')
  setUserStatus(
    @Param('id') userId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SetUserStatusDto,
  ) {
    return this.admin.setUserStatus(userId, dto, user.id);
  }

  @Get('users')
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.admin.listUsers(query);
  }

  @Get('settings')
  getPlatformSettings() {
    return this.admin.getPlatformSettings();
  }

  @Patch('settings')
  updatePlatformSettings(
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: UpdatePlatformSettingsDto,
  ) {
    return this.admin.updatePlatformSettings(dto, user.id);
  }

  @Patch('opportunities/:id/visibility')
  setVisibility(
    @Param('id') opportunityId: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SetVisibilityDto,
  ) {
    return this.admin.setVisibility(opportunityId, dto, user.id);
  }

  @Get('ml-settings')
  getMlSettings() {
    return this.admin.getMlSettings();
  }

  @Post('ml-settings')
  updateMlSettings(
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: MlSettingsDto,
  ) {
    return this.admin.updateMlSettings(dto, user.id);
  }
}
