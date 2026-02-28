import { IsDefined, IsString, MinLength } from 'class-validator';

/** Used only to verify validation error format (e.g. in health check). */
export class TestValidateDto {
  @IsDefined()
  @IsString()
  @MinLength(1)
  name!: string;
}
