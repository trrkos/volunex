import { IsArray, IsOptional, IsString } from 'class-validator';

export class CompleteOnboardingDto {
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  categories?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  skills?: string[];

  @IsString()
  @IsOptional()
  city?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  availability?: string[];

  @IsString()
  @IsOptional()
  hoursPerMonth?: string;
}
