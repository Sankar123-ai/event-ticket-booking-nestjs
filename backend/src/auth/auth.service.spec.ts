import { JwtService } from '@nestjs/jwt';
import { PublicUser, Role } from '../common/domain-types';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const publicUser: PublicUser = {
    id: 'user-1',
    name: 'Demo User',
    email: 'user@eventhub.local',
    role: Role.USER,
    createdAt: new Date('2026-12-10T12:00:00.000Z'),
  };

  let users: { register: jest.Mock; validateCredentials: jest.Mock };
  let jwt: { signAsync: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    users = {
      register: jest.fn().mockResolvedValue(publicUser),
      validateCredentials: jest.fn().mockResolvedValue(publicUser),
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };
    service = new AuthService(
      users as unknown as UsersService,
      jwt as unknown as JwtService,
    );
  });

  it('registers via UsersService and issues a JWT with sub/email/role', async () => {
    const dto = {
      name: 'Demo User',
      email: 'user@eventhub.local',
      password: 'User@12345',
    };
    const result = await service.register(dto);
    expect(users.register).toHaveBeenCalledWith(dto);
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'user-1',
      email: 'user@eventhub.local',
      role: Role.USER,
    });
    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.user).toEqual({
      id: 'user-1',
      name: 'Demo User',
      email: 'user@eventhub.local',
      role: Role.USER,
      createdAt: '2026-12-10T12:00:00.000Z',
    });
  });

  it('logs in via credential validation and issues a JWT', async () => {
    const result = await service.login({
      email: 'user@eventhub.local',
      password: 'User@12345',
    });
    expect(users.validateCredentials).toHaveBeenCalledWith(
      'user@eventhub.local',
      'User@12345',
    );
    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.user.email).toBe('user@eventhub.local');
  });

  it('propagates credential failures without signing a token', async () => {
    users.validateCredentials.mockRejectedValue(new Error('bad creds'));
    await expect(
      service.login({ email: 'x@eventhub.local', password: 'nope' }),
    ).rejects.toThrow('bad creds');
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });
});
