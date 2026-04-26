import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('reviews')
@Controller('reviews')
@UseGuards(JwtAuthGuard)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.VOLUNTEER)
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Create or update a review for an opportunity' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createReview(
    @CurrentUser() user: JwtPayloadUser,
    @Body() body: CreateReviewDto,
  ) {
    return this.reviewsService.createReview({
      userId: user.id,
      ...body,
    });
  }

  @Get('opportunity/:opportunityId')
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'List reviews for an opportunity' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getOpportunityReviews(@Param('opportunityId') opportunityId: string) {
    return this.reviewsService.listOpportunityReviews(opportunityId);
  }

  @Get('opportunity/:opportunityId/sentiment')
  @ApiCookieAuth('access-token')
  @ApiOperation({ summary: 'Get sentiment summary for an opportunity' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getOpportunitySentiment(@Param('opportunityId') opportunityId: string) {
    return this.reviewsService.getOpportunitySentiment(opportunityId);
  }
}
