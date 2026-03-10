import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtGuard } from '../../common/guards/optional-jwt.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { OpportunitiesService } from './opportunities.service';
import { CreateOpportunityDto } from './dto/create-opportunity.dto';
import { UpdateOpportunityDto } from './dto/update-opportunity.dto';
import { ListOpportunitiesQueryDto } from './dto/list-opportunities.dto';

@Controller('opportunities')
export class OpportunitiesController {
  constructor(private readonly opportunities: OpportunitiesService) {}

  @Get()
  @UseGuards(OptionalJwtGuard)
  list(
    @Query() query: ListOpportunitiesQueryDto,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    const role = (user?.role as UserRole) ?? null;
    return this.opportunities.list(query, role);
  }

  @Get(':id')
  @UseGuards(OptionalJwtGuard)
  getById(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser | null,
  ) {
    const role = (user?.role as UserRole) ?? null;
    return this.opportunities.findById(id, role, user?.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER)
  create(@CurrentUser() user: JwtPayloadUser, @Body() dto: CreateOpportunityDto) {
    return this.opportunities.create(user.id, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: UpdateOpportunityDto,
  ) {
    return this.opportunities.update(id, dto, user.id);
  }
}
