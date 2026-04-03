import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class RespondCrisisDto {
  @ApiProperty()
  @IsBoolean()
  accept!: boolean;
}
