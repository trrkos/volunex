import { IsEmail, IsEnum, IsString, MinLength } from 'class-validator';
import { UserRole } from '@prisma/client';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsEnum(UserRole, { message: 'role must be VOLUNTEER or ORGANIZER' })
  role!: UserRole;
}
