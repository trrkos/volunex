import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class SemanticSearchDto {
  @ApiProperty({ description: 'Free-text search query', example: 'помощь животным в приюте' })
  @IsString()
  @IsNotEmpty({ message: 'query must be a non-empty string' })
  query!: string;

  @ApiPropertyOptional({ description: 'Max results to return (1–50)', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(50)
  topN?: number = 10;
}
