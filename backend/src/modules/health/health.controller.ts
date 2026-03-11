import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  ServiceUnavailableException,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { TestValidateDto } from '../../common/dto/test-validate.dto';
import { HealthService } from './health.service';

@Controller()
@SkipThrottle()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('health')
  async health() {
    try {
      await this.healthService.check();
      return { ok: true };
    } catch (e: unknown) {
      const message =
        process.env.NODE_ENV === 'development' && e instanceof Error
          ? e.message
          : 'Database unavailable';
      throw new ServiceUnavailableException({ message, code: 'NETWORK' });
    }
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
