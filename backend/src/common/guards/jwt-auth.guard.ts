import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(err: Error | null, user: TUser | false): TUser {
    if (err) {
      throw new UnauthorizedException({ message: err.message, code: 'UNAUTHORIZED' });
    }
    if (!user) {
      throw new UnauthorizedException({ message: 'Unauthorized', code: 'UNAUTHORIZED' });
    }
    return user;
  }
}
