import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateCertificateDto {
  @IsString()
  @MaxLength(100)
  periodLabel!: string;

  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @IsOptional()
  @IsDateString()
  periodEnd?: string;
}
