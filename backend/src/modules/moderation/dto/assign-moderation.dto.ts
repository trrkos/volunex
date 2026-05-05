import { IsOptional, IsString, MinLength } from 'class-validator';

export class AssignModerationDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  assignedToUserId?: string | null;
}
