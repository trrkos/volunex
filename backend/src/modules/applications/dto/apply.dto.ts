import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsObject, IsOptional } from 'class-validator';
import { ApplicationMethod } from '@prisma/client';

export class ApplyDto {
  @ApiProperty({ enum: ApplicationMethod })
  @IsEnum(ApplicationMethod)
  method!: ApplicationMethod;

  @ApiPropertyOptional({ description: 'Optional form data for FORM method' })
  @IsOptional()
  @IsObject()
  form?: Record<string, unknown>;
}
