import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, type JwtPayloadUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CalendarService } from './calendar.service';

@ApiTags('calendar')
@Controller('calendar')
@UseGuards(JwtAuthGuard)
@ApiCookieAuth('access-token')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get('my')
  @ApiOperation({ summary: 'Get volunteer calendar for a month' })
  @ApiResponse({ status: 200, description: 'Calendar days with events' })
  getMyCalendar(
    @CurrentUser() user: JwtPayloadUser,
    @Query('month') month: string,
    @Query('year') year: string,
  ) {
    const m = parseInt(month, 10) || new Date().getMonth() + 1;
    const y = parseInt(year, 10) || new Date().getFullYear();
    return this.calendar.getVolunteerCalendar(user.id, m, y);
  }

  @Get('export.ics')
  @ApiOperation({ summary: 'Export volunteer calendar as ICS file' })
  @ApiResponse({ status: 200, description: 'ICS file' })
  async exportICS(
    @CurrentUser() user: JwtPayloadUser,
    @Res() res: Response,
  ) {
    const buffer = await this.calendar.exportToICS(user.id);
    res.set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="dobro-calendar.ics"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('check-conflict')
  @ApiOperation({ summary: 'Check schedule conflict for an opportunity' })
  @ApiResponse({ status: 200, description: 'Conflict check result' })
  checkConflict(
    @CurrentUser() user: JwtPayloadUser,
    @Query('opportunityId') opportunityId: string,
  ) {
    return this.calendar.checkConflict(user.id, opportunityId);
  }
}
