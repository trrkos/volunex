import { IsString, MinLength } from 'class-validator';

export class AssignModerationDto {
  @IsString()
  @MinLength(1)
  assignedToUserId!: string;
}
