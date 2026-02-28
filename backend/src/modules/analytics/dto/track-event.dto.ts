import { IsOptional, IsString, IsObject, MinLength, MaxLength } from 'class-validator';

export class TrackEventDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  occurredAt?: string; // ISO

  @IsOptional()
  @IsObject()
  props?: Record<string, unknown>;
}
