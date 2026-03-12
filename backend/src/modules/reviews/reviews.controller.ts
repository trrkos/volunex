import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ReviewsService } from './reviews.service';

@Controller('reviews')
@UseGuards(JwtAuthGuard)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.VOLUNTEER)
  async createReview(
    @CurrentUser() user: JwtPayloadUser,
    @Body()
    body: {
      opportunityId: string;
      rating: number;
      text?: string;
    },
  ) {
    return this.reviewsService.createReview({
      userId: user.id,
      ...body,
    });
  }

  @Get('opportunity/:opportunityId')
  async getOpportunityReviews(@Param('opportunityId') opportunityId: string) {
    return this.reviewsService.listOpportunityReviews(opportunityId);
  }

  @Get('opportunity/:opportunityId/sentiment')
  async getOpportunitySentiment(@Param('opportunityId') opportunityId: string) {
    return this.reviewsService.getOpportunitySentiment(opportunityId);
  }
}
