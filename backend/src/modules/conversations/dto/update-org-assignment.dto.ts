import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { OrgConversationPriority } from '@prisma/client';

export class UpdateOrgAssignmentDto {
  @IsOptional()
  @IsString()
  assignedToUserId?: string | null;

  @IsOptional()
  @IsDateString()
  slaDueAt?: string | null;

  @IsOptional()
  @IsEnum(OrgConversationPriority)
  priority?: OrgConversationPriority | null;
}
