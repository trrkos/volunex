import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpStatus,
  NotFoundException,
  Post,
  Res,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Response } from 'express';
import { TestValidateDto } from '../../common/dto/test-validate.dto';
import { HealthService } from './health.service';

@Controller()
@SkipThrottle()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('health')
  async health(@Res({ passthrough: true }) res: Response) {
    const result = await this.healthService.getDetailedHealth();
    if (result.status === 'error') {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return result;
  }

  /** POST with body validated; used to verify ApiError format. Отключён в production. */
  @Post('/health/validate-test')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  validateTest(@Body() body: TestValidateDto) {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException({ message: 'Not found', code: 'NOT_FOUND' });
    }
    if (!body?.name || String(body.name).trim() === '') {
      throw new BadRequestException({
        message: 'name must be a non-empty string',
        code: 'VALIDATION',
      });
    }
    return { ok: true };
  }
}
