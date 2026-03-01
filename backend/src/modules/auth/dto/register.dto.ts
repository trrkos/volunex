import { IsEmail, IsEnum, IsString, Matches, MinLength } from 'class-validator';
import { UserRole } from '@prisma/client';

/** Минимум 10 символов, хотя бы одна буква и одна цифра. */
const PASSWORD_PATTERN = /^(?=.*[0-9])(?=.*[a-zA-Zа-яА-ЯёЁ]).{10,}$/;
const PASSWORD_MESSAGE = 'Пароль: минимум 10 символов, обязательно буквы и цифры';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(10, { message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsEnum(UserRole, { message: 'role must be VOLUNTEER or ORGANIZER' })
  role!: UserRole;
}
