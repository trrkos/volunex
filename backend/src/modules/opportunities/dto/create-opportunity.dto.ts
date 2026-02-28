import { IsEnum, IsInt, IsOptional, IsString, IsArray, MaxLength, Min } from 'class-validator';
import { OpportunityType } from '@prisma/client';

export class CreateOpportunityDto {
  @IsString()
  @MaxLength(500)
  title!: string;

  @IsString()
  organizationId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  organizationName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  location?: string;

  @IsString()
  date!: string;

  @IsEnum(OpportunityType)
  type!: OpportunityType;

  @IsString()
  description!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  imageUrl?: string;

  @IsString()
  @MaxLength(100)
  category!: string;

  @IsInt()
  @Min(1)
  spotsTotal!: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
