import { IsString, IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class ListOffersDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  skillName?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  category?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  remote?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  city?: string;
}
