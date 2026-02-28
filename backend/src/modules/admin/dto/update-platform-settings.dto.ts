import {
  IsArray,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdatePlatformSettingsDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxFilesPerUpload?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxUploadSizeBytes?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedMimeTypes?: string[];

  @IsOptional()
  @IsObject()
  moderationSettings?: Record<string, unknown>;
}
