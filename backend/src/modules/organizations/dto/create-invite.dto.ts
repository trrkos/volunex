import { IsEmail, IsEnum } from 'class-validator';
import { OrgMemberRole } from '@prisma/client';

export class CreateInviteDto {
  @IsEmail()
  email!: string;

  @IsEnum(OrgMemberRole)
  role!: OrgMemberRole;
}
