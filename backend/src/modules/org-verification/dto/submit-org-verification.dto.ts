import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SubmitOrgVerificationDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  orgName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  inn?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  contactName!: string;

  @IsEmail()
  contactEmail!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  contactPhone?: string;

  @IsOptional()
  @IsString()
  organizationId?: string;
}
