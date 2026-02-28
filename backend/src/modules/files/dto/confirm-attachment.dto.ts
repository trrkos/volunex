import { IsEnum, IsInt, IsString, MaxLength, Min } from 'class-validator';
import { AttachmentKind } from '@prisma/client';

export class ConfirmAttachmentDto {
  @IsString()
  @MaxLength(512)
  key!: string;

  @IsString()
  @MaxLength(32)
  entityType!: string;

  @IsString()
  @MaxLength(36)
  entityId!: string;

  @IsEnum(AttachmentKind)
  kind!: AttachmentKind;

  @IsString()
  @MaxLength(255)
  name!: string;

  @IsString()
  @MaxLength(100)
  mimeType!: string;

  @IsInt()
  @Min(1)
  size!: number;
}
