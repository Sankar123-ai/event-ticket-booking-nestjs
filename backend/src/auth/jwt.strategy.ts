import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { loadEnv } from '../common/env';
import { PublicUser, Role } from '../common/domain-types';
import { USERS_REPOSITORY } from '../common/tokens';
import { UsersRepository } from '../users/users.repository';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

/**
 * Verifies the Bearer JWT and loads the user it names
 * (≈ a Spring Security AuthenticationProvider backed by a
 * UserDetailsService). A token for a deleted user is rejected.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepository,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: loadEnv().JWT_SECRET,
    });
  }

  async validate(payload: JwtPayload): Promise<PublicUser> {
    const user = await this.users.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
