import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { HourEntryStatus } from '@prisma/client';

export class SetHourEntryStatusDto {
  @IsEnum(HourEntryStatus)
  status!: HourEntryStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerNote?: string;
}
