import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PublicUser } from '../common/domain-types';
import { toUserResponse } from '../common/http-mappers';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.schemas';

export interface AuthResponse {
  accessToken: string;
  user: ReturnType<typeof toUserResponse>;
}

/**
 * Issues JWTs on register/login. Credential rules live in
 * UsersService; this service only turns a verified user into a
 * signed token (≈ Spring's AuthenticationManager + token issuer).
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const user = await this.users.register(dto);
    return this.issueToken(user);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.users.validateCredentials(dto.email, dto.password);
    return this.issueToken(user);
  }

  private async issueToken(user: PublicUser): Promise<AuthResponse> {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    return { accessToken, user: toUserResponse(user) };
  }
}
