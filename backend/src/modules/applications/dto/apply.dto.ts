import { IsEnum, IsObject, IsOptional } from 'class-validator';
import { ApplicationMethod } from '@prisma/client';

export class ApplyDto {
  @IsEnum(ApplicationMethod)
  method!: ApplicationMethod;

  @IsOptional()
  @IsObject()
  form?: Record<string, unknown>;
}
