import { Body, Controller, Get, NotFoundException, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { HoursService } from './hours.service';
import { CertificatesService } from './certificates.service';
import { PdfService } from './pdf.service';
import { AddHourEntryDto } from './dto/add-hour-entry.dto';
import { SetHourEntryStatusDto } from './dto/set-hour-entry-status.dto';
import { ListHoursQueryDto } from './dto/list-hours.dto';
import { GenerateCertificateDto } from './dto/generate-certificate.dto';

@ApiTags('hours')
@Controller('hours')
export class HoursController {
  constructor(
    private readonly hours: HoursService,
    private readonly certificates: CertificatesService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Add hour entry' })
  @ApiResponse({ status: 201, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  addEntry(@CurrentUser() user: JwtPayloadUser, @Body() dto: AddHourEntryDto) {
    return this.hours.addEntry(user.id, dto);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Set hour entry status (approve/reject)' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  setStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayloadUser,
    @Body() dto: SetHourEntryStatusDto,
  ) {
    return this.hours.setStatus(id, dto, user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List hour entries' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  list(@Query() query: ListHoursQueryDto) {
    return this.hours.list(query);
  }
}

@ApiTags('certificates')
@Controller('certificates')
export class CertificatesController {
  constructor(
    private readonly certificates: CertificatesService,
    private readonly pdf: PdfService,
  ) {}

  @Post('generate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Generate certificate' })
  @ApiResponse({ status: 201, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  generate(@CurrentUser() user: JwtPayloadUser, @Body() dto: GenerateCertificateDto) {
    return this.certificates.generate(user.id, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List certificates for current user' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  list(@CurrentUser() user: JwtPayloadUser) {
    return this.certificates.listForUser(user.id);
  }

  @Get('verify/:id')
  @ApiOperation({ summary: 'Publicly verify a certificate by ID (no auth required)' })
  @ApiResponse({ status: 200, description: 'Certificate data' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async verify(@Param('id') id: string) {
    const cert = await this.certificates.findById(id);
    if (!cert) throw new NotFoundException({ message: 'Certificate not found', code: 'NOT_FOUND' });
    return cert;
  }

  @Get(':id/pdf')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Download certificate as PDF' })
  @ApiResponse({ status: 200, description: 'PDF file' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async downloadPdf(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const result = await this.certificates.findByIdWithVolunteerName(id);
    if (!result) throw new NotFoundException({ message: 'Certificate not found', code: 'NOT_FOUND' });
    const pdfBuffer = await this.pdf.generateCertificatePdf(result.cert, result.volunteerName);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="certificate_${result.cert.periodLabel}_${result.cert.id}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });
    res.end(pdfBuffer);
  }
}
