import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class MatchDto {
  @ApiProperty()
  @IsString()
  offerId!: string;

  @ApiProperty()
  @IsString()
  requestId!: string;
}
