import { IsString, IsInt, IsBoolean, IsOptional, MinLength, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOfferDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  skillName!: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  description!: string;

  @ApiProperty({ description: 'Hours available per month', minimum: 1, maximum: 200 })
  @IsInt()
  @Min(1)
  @Max(200)
  hoursAvail!: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  remote?: boolean = true;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  category?: string;
}
