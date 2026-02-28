import { IsEnum, IsObject, IsOptional, IsString, MinLength } from 'class-validator';
import { UserRole } from '@prisma/client';

export class CreateAuditEventDto {
  @IsString()
  @MinLength(1)
  actorId!: string;

  @IsEnum(UserRole)
  actorRole!: UserRole;

  @IsString()
  @MinLength(1)
  action!: string;

  @IsString()
  @MinLength(1)
  targetType!: string;

  @IsString()
  @MinLength(1)
  targetId!: string;

  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}
