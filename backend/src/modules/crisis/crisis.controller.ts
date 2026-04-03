import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CrisisService } from './crisis.service';
import { CreateCrisisDto } from './dto/create-crisis.dto';
import { RespondCrisisDto } from './dto/respond-crisis.dto';
import { NearbyCrisisQueryDto } from './dto/nearby-crisis-query.dto';

@ApiTags('crisis')
@Controller('crisis')
export class CrisisController {
  constructor(private readonly crisisService: CrisisService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @UsePipes(new ValidationPipe({ whitelist: true }))
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new crisis alert' })
  create(
    @Body() dto: CreateCrisisDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.crisisService.createCrisis(dto, user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List active crises' })
  getActive() {
    return this.crisisService.getActiveCrises();
  }

  @Get('nearby')
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Find crises near a location' })
  getNearby(@Query() query: NearbyCrisisQueryDto) {
    return this.crisisService.getNearbyCrises(query.lat, query.lng, query.radius ?? 50);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get crisis by ID' })
  getById(@Param('id') id: string) {
    return this.crisisService.getCrisisById(id);
  }

  @Post(':id/respond')
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true }))
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Respond to a crisis (accept/decline)' })
  respond(
    @Param('id') id: string,
    @Body() dto: RespondCrisisDto,
    @CurrentUser() user: JwtPayloadUser,
  ) {
    return this.crisisService.respondToCrisis(id, user.id, dto.accept);
  }

  @Patch(':id/resolve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ORGANIZER, UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Resolve a crisis' })
  resolve(@Param('id') id: string) {
    return this.crisisService.resolveCrisis(id);
  }

  @Get(':id/volunteers')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List volunteers for a crisis' })
  getVolunteers(@Param('id') id: string) {
    return this.crisisService.getCrisisVolunteers(id);
  }
}
