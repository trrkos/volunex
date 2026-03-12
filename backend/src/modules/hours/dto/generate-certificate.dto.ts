import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateCertificateDto {
  @ApiProperty({ maxLength: 100, example: 'January 2025' })
  @IsString()
  @MaxLength(100)
  periodLabel!: string;

  @ApiPropertyOptional({ example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @ApiPropertyOptional({ example: '2025-01-31' })
  @IsOptional()
  @IsDateString()
  periodEnd?: string;
}
