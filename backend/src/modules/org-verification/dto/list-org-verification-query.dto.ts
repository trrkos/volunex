import { IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { OrgVerificationStatus } from '@prisma/client';

export class ListOrgVerificationQueryDto {
  @IsOptional()
  @IsEnum(OrgVerificationStatus)
  status?: OrgVerificationStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  cursor?: string;
}
