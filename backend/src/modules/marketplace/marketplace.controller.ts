import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { MarketplaceService } from './marketplace.service';
import { CreateOfferDto } from './dto/create-offer.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListOffersDto } from './dto/list-offers.dto';
import { ListRequestsDto } from './dto/list-requests.dto';
import { MatchDto } from './dto/match.dto';

@ApiTags('marketplace')
@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly marketplace: MarketplaceService) {}

  @Get('offers')
  @ApiOperation({ summary: 'List active skill offers' })
  getOffers(@Query() filters: ListOffersDto) {
    return this.marketplace.getSkillOffers(filters);
  }

  @Post('offers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('VOLUNTEER')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a skill offer (VOLUNTEER only)' })
  createOffer(
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: CreateOfferDto,
  ) {
    return this.marketplace.createOffer(user.id, dto);
  }

  @Get('requests')
  @ApiOperation({ summary: 'List open skill requests from NGOs' })
  getRequests(@Query() filters: ListRequestsDto) {
    return this.marketplace.getSkillRequests(filters);
  }

  @Post('requests')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ORGANIZER')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a skill request (ORGANIZER only)' })
  createRequest(
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: CreateRequestDto,
  ) {
    return this.marketplace.createRequest(user.id, dto);
  }

  @Post('match')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Match a volunteer offer to an NGO request' })
  match(@Body() dto: MatchDto) {
    return this.marketplace.matchOfferToRequest(dto.offerId, dto.requestId);
  }
}
