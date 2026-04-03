import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { StoriesService } from './stories.service';

class CreateStoryDto {
  @IsString()
  organizationId!: string;

  @IsString()
  @MaxLength(180)
  title!: string;

  @IsString()
  content!: string;

  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUrl({}, { each: true })
  images?: string[];

  @IsOptional()
  @IsString()
  opportunityId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  taggedUserIds?: string[];

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

@ApiTags('stories')
@Controller('stories')
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Public stories feed' })
  @ApiResponse({ status: 200, description: 'Published stories list' })
  getStoriesFeed(
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
  ) {
    return this.stories.getStoriesFeed(limit, offset);
  }

  @Get('org/:orgId')
  @ApiOperation({ summary: 'Public organization stories' })
  @ApiResponse({ status: 200, description: 'Organization stories list' })
  getOrgStories(@Param('orgId') organizationId: string) {
    return this.stories.getOrgStories(organizationId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create story (organizer/admin)' })
  @ApiResponse({ status: 201, description: 'Story created' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createStory(@Body() dto: CreateStoryDto, @CurrentUser() user: JwtPayloadUser) {
    return this.stories.createStory(dto, user.id);
  }

  @Post(':id/like')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Like story (auth)' })
  @ApiResponse({ status: 200, description: 'Story liked' })
  likeStory(@Param('id') storyId: string, @CurrentUser() user: JwtPayloadUser) {
    return this.stories.likeStory(storyId, user.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete story (author or admin)' })
  @ApiResponse({ status: 200, description: 'Story deleted' })
  deleteStory(@Param('id') id: string, @CurrentUser() user: JwtPayloadUser) {
    return this.stories.deleteStory(id, user.id);
  }
}
