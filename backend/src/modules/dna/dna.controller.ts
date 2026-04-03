import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type JwtPayloadUser,
} from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { DNAService } from './dna.service';

class SubmitDNADto {
  answers!: { questionId: number; optionIndex: number }[];
}

class TeamCompatibilityDto {
  userIds!: string[];
}

@ApiTags('dna')
@Controller('dna')
export class DNAController {
  constructor(private readonly dna: DNAService) {}

  @Get('test')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get 15 DNA test questions' })
  getTest() {
    return this.dna.getDNATest();
  }

  @Post('submit')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Submit DNA test answers' })
  submit(@CurrentUser() user: JwtPayloadUser, @Body() dto: SubmitDNADto) {
    return this.dna.submitDNA(user.id, dto.answers);
  }

  @Get('my-profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get current user DNA profile' })
  getMyProfile(@CurrentUser() user: JwtPayloadUser) {
    return this.dna.getDNAProfile(user.id);
  }

  @Get('profile/:userId')
  @ApiOperation({ summary: 'Get public DNA badge for a user' })
  getPublicProfile(@Param('userId') userId: string) {
    return this.dna.getDNABadge(userId);
  }

  @Post('team-compatibility')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get team DNA compatibility analysis' })
  getTeamCompatibility(@Body() dto: TeamCompatibilityDto) {
    return this.dna.getTeamCompatibility(dto.userIds);
  }
}
