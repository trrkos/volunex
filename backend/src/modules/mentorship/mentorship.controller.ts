import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { MentorshipService } from './mentorship.service';

class BecomeMentorDto {
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  bio!: string;
}

@ApiTags('mentorship')
@ApiBearerAuth('access-token')
@Controller('mentorship')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ whitelist: true }))
export class MentorshipController {
  constructor(private readonly mentorshipService: MentorshipService) {}

  @Get('mentors')
  @ApiOperation({ summary: 'List available mentors' })
  getAvailableMentors() {
    return this.mentorshipService.getAvailableMentors();
  }

  @Post('become-mentor')
  @ApiOperation({ summary: 'Apply to become a mentor' })
  applyForMentor(@CurrentUser() user: JwtPayloadUser, @Body() dto: BecomeMentorDto) {
    return this.mentorshipService.applyForMentor(user.id, dto.bio);
  }

  @Post('request/:mentorId')
  @ApiOperation({ summary: 'Request mentorship from a mentor' })
  requestMentorship(
    @CurrentUser() user: JwtPayloadUser,
    @Param('mentorId') mentorId: string,
  ) {
    return this.mentorshipService.requestMentorship(user.id, mentorId);
  }

  @Get('mine')
  @ApiOperation({ summary: 'Get my active mentorship(s)' })
  getMyMentorship(@CurrentUser() user: JwtPayloadUser) {
    return this.mentorshipService.getMyMentorship(user.id);
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'Mark a mentorship as completed' })
  completeMentorship(
    @CurrentUser() user: JwtPayloadUser,
    @Param('id') id: string,
  ) {
    return this.mentorshipService.completeMentorship(id, user.id);
  }
}
