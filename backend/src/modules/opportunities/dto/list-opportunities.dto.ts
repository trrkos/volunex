import { IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class ListOpportunitiesQueryDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  category?: string;

  /** Frontend sends 'Event' | 'Remote' | 'Long-term'; service normalizes to Prisma enum */
  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  organizerId?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  @IsString()
  cursor?: string;
}
