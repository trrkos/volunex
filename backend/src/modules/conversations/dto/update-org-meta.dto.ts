import { IsEnum, IsOptional, IsString } from 'class-validator';
import { OrgConversationState } from '@prisma/client';

export class UpdateOrgMetaDto {
  @IsOptional()
  @IsEnum(OrgConversationState)
  state?: OrgConversationState;

  @IsOptional()
  @IsString()
  internalNote?: string;
}
