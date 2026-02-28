import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ModerationReportStatus } from '@prisma/client';

export class SetModerationStatusDto {
  @IsEnum(ModerationReportStatus)
  status!: ModerationReportStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
