import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ModerationTargetType } from '@prisma/client';

export class CreateModerationReportDto {
  @IsEnum(ModerationTargetType)
  targetType!: ModerationTargetType;

  @IsString()
  @MinLength(1)
  targetId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  targetLabel?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  details?: string;
}
