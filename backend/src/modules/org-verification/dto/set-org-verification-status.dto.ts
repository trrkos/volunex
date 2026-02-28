import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { OrgVerificationStatus } from '@prisma/client';

export class SetOrgVerificationStatusDto {
  @IsEnum(OrgVerificationStatus)
  status!: OrgVerificationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerNote?: string;
}
