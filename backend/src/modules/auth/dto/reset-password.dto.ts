import { IsString, Matches, MinLength } from 'class-validator';

const PASSWORD_PATTERN = /^(?=.*[0-9])(?=.*[a-zA-Zа-яА-ЯёЁ]).{10,}$/;
const PASSWORD_MESSAGE = 'Пароль: минимум 10 символов, обязательно буквы и цифры';

export class ResetPasswordDto {
  @IsString()
  @MinLength(1, { message: 'token is required' })
  token!: string;

  @IsString()
  @MinLength(10, { message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  newPassword!: string;
}
