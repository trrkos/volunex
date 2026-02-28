import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class SetVisibilityDto {
  @IsBoolean()
  hidden!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
