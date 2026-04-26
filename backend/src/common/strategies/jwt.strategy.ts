import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { ACCESS_TOKEN_COOKIE } from '../auth/auth-cookies';
import type { JwtPayloadUser } from '../decorators/current-user.decorator';

interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  status: string;
}

/**
 * Validates JWT and attaches user to request. Used by JwtAuthGuard.
 * In Step 4 AuthModule will issue tokens with this payload shape.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    const secret = config.get<string>('JWT_ACCESS_SECRET');
    if (!secret) throw new Error('JWT_ACCESS_SECRET is required');
    super({
      jwtFromRequest: (req: Request) => {
        const raw = req?.headers?.cookie;
        if (!raw) return null;
        const cookies = Object.fromEntries(
          raw.split(';').map((part) => {
            const trimmed = part.trim();
            const index = trimmed.indexOf('=');
            if (index < 0) return [trimmed, ''];
            return [trimmed.slice(0, index), decodeURIComponent(trimmed.slice(index + 1))];
          }),
        );
        return cookies[ACCESS_TOKEN_COOKIE] || null;
      },
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  validate(payload: JwtPayload): JwtPayloadUser {
    if (!payload.sub || !payload.email || !payload.role || !payload.status) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED' });
    }
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      status: payload.status,
    };
  }
}
