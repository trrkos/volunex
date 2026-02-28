import { IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ModerationReportStatus, ModerationTargetType } from '@prisma/client';

export class ListModerationQueryDto {
  @IsOptional()
  @IsEnum(ModerationReportStatus)
  status?: ModerationReportStatus;

  @IsOptional()
  @IsEnum(ModerationTargetType)
  targetType?: ModerationTargetType;

  @IsOptional()
  assignedToUserId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  cursor?: string;
}
