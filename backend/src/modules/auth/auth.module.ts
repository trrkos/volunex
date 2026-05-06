import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { NodemailerPasswordResetMailerService } from '../mail/nodemailer-password-reset-mailer.service';
import { PASSWORD_RESET_MAILER } from './password-reset-mailer.interface';
import { PasswordResetMailerStubService } from './password-reset-mailer-stub.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';

function isSmtpConfigured(config: ConfigService): boolean {
  const host = config.get<string>('SMTP_HOST');
  return Boolean(host?.trim());
}

@Module({
  controllers: [AuthController],
  imports: [
    ConfigModule,
    MailModule,
    UsersModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_ACCESS_SECRET');
        const expiresIn = config.get<string>('JWT_ACCESS_TTL') ?? '15m';
        if (!secret) throw new Error('JWT_ACCESS_SECRET is required');
        return { secret, signOptions: { expiresIn } as import('jsonwebtoken').SignOptions };
      },
      inject: [ConfigService],
    }),
  ],
  providers: [
    AuthService,
    JwtStrategy,
    PasswordResetMailerStubService,
    {
      provide: PASSWORD_RESET_MAILER,
      useFactory: (
        config: ConfigService,
        nodemailerMailer: NodemailerPasswordResetMailerService,
        stub: PasswordResetMailerStubService,
      ) => (isSmtpConfigured(config) ? nodemailerMailer : stub),
      inject: [ConfigService, NodemailerPasswordResetMailerService, PasswordResetMailerStubService],
    },
  ],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
