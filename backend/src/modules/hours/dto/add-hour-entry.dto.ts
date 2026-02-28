import { IsDateString, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class AddHourEntryDto {
  @IsString()
  opportunityId!: string;

  @IsDateString()
  date!: string;

  @IsNumber()
  @Min(0.01)
  hours!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
