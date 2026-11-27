import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { readAuthCookie } from '../common/auth-cookies';
import { requireJwtSecrets } from '../common/jwt-secrets';
import { UsersService } from '../users/users.service';
import { RefreshSession } from './refresh-session.entity';

interface JwtPayload {
  sub: string;
  email: string;
  sid?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
    @InjectRepository(RefreshSession)
    private readonly sessions: Repository<RefreshSession>,
  ) {
    const { access } = requireJwtSecrets({
      NODE_ENV: config.get<string>('NODE_ENV') ?? process.env.NODE_ENV,
      JWT_ACCESS_SECRET:
        config.get<string>('JWT_ACCESS_SECRET') ?? process.env.JWT_ACCESS_SECRET,
      JWT_REFRESH_SECRET:
        config.get<string>('JWT_REFRESH_SECRET') ??
        process.env.JWT_REFRESH_SECRET,
    });
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: { headers?: { cookie?: string } }) =>
          readAuthCookie(req?.headers?.cookie, 'access') ?? null,
      ]),
      ignoreExpiration: false,
      secretOrKey: access,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload) {
    // Tokens issued before `sid` existed stay valid until they expire (15m).
    if (payload.sid) {
      const session = await this.sessions.findOne({
        where: { id: payload.sid },
      });
      if (
        !session ||
        session.revokedAt ||
        session.userId !== payload.sub ||
        session.absoluteExpiresAt.getTime() <= Date.now()
      ) {
        throw new UnauthorizedException({
          success: false,
          error: { code: 'SESSION_INVALID', message: 'Session is not valid' },
        });
      }
    }
    const user = await this.usersService.findByIdOrThrow(payload.sub);
    if (user.status !== 'active') {
      throw new UnauthorizedException({
        success: false,
        error: { code: 'ACCOUNT_DISABLED', message: 'Account is not active' },
      });
    }
    return user;
  }
}
