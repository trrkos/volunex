import { IsNumber, Min, Max } from 'class-validator';

export class MlSettingsDto {
  @IsNumber()
  @Min(0)
  @Max(1)
  bertWeight!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  cfWeight!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  rulesWeight!: number;
}

export interface MlSettings {
  bertWeight: number;
  cfWeight: number;
  rulesWeight: number;
}
