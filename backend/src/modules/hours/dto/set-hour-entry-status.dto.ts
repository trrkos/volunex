import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { HourEntryStatus } from '@prisma/client';

export class SetHourEntryStatusDto {
  @ApiProperty({ enum: HourEntryStatus })
  @IsEnum(HourEntryStatus)
  status!: HourEntryStatus;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerNote?: string;
}
