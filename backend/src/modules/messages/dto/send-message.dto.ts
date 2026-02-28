import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SendMessageDto {
  @IsString()
  @MaxLength(10000)
  text!: string;

  @IsOptional()
  attachments?: unknown[];
}
