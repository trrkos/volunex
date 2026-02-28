import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { HoursService } from './hours.service';
import { CertificatesService } from './certificates.service';
import { AddHourEntryDto } from './dto/add-hour-entry.dto';
import { SetHourEntryStatusDto } from './dto/set-hour-entry-status.dto';
import { ListHoursQueryDto } from './dto/list-hours.dto';
import { GenerateCertificateDto } from './dto/generate-certificate.dto';

@Controller('hours')
export class HoursController {
  constructor(
    private readonly hours: HoursService,
    private readonly certificates: CertificatesService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  addEntry(@CurrentUser() user: JwtPayloadUser, @Body() dto: AddHourEntryDto) {
    return this.hours.addEntry(user.id, dto);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  setStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SetHourEntryStatusDto,
  ) {
    return this.hours.setStatus(id, dto, user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@Query() query: ListHoursQueryDto) {
    return this.hours.list(query);
  }
}

@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificates: CertificatesService) {}

  @Post('generate')
  @UseGuards(JwtAuthGuard)
  generate(@CurrentUser() user: JwtPayloadUser, @Body() dto: GenerateCertificateDto) {
    return this.certificates.generate(user.id, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: JwtPayloadUser) {
    return this.certificates.listForUser(user.id);
  }
}
