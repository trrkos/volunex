import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsObject, IsOptional } from 'class-validator';
import { ApplicationMethod } from '@prisma/client';

export class ApplyDto {
  @ApiProperty({ enum: ApplicationMethod })
  @IsEnum(ApplicationMethod)
  method!: ApplicationMethod;

  @ApiPropertyOptional({ description: 'Optional form data for FORM method' })
  @IsOptional()
  @IsObject()
  form?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Force apply despite schedule conflict' })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}
