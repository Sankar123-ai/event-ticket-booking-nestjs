import { FakeClock } from '../common/clock';
import { Role } from '../common/domain-types';
import {
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  ValidationError,
} from '../common/domain-exceptions';
import { FakeStore } from '../../test/fakes/fake-store';
import { InMemoryUsersRepository } from '../../test/fakes/in-memory-users.repository';
import { SequentialIdGenerator } from '../../test/fakes/sequential-id-generator';
import { UsersService } from './users.service';

const NOW = new Date('2026-12-10T12:00:00.000Z');

describe('UsersService', () => {
  let store: FakeStore;
  let service: UsersService;

  beforeEach(() => {
    store = new FakeStore();
    service = new UsersService(
      new InMemoryUsersRepository(store),
      new FakeClock(NOW),
      new SequentialIdGenerator(),
    );
  });

  describe('register', () => {
    it('registers a user with role USER and a hashed password', async () => {
      const user = await service.register({
        name: 'Bhargava Sankar',
        email: 'sankar@example.com',
        password: 'correct-horse-9',
      });
      expect(user.id).toBe('id-1');
      expect(user.role).toBe(Role.USER);
      expect(user.createdAt).toEqual(NOW);
      expect(user).not.toHaveProperty('passwordHash');
      const stored = store.users.get('id-1');
      expect(stored?.passwordHash).toBeDefined();
      expect(stored?.passwordHash).not.toBe('correct-horse-9');
      expect(stored?.passwordHash.startsWith('$2')).toBe(true);
    });

    it('normalises email to lowercase', async () => {
      const user = await service.register({
        name: 'Sankar',
        email: 'Sankar@Example.COM',
        password: 'correct-horse-9',
      });
      expect(user.email).toBe('sankar@example.com');
    });

    it('rejects a duplicate email with 409', async () => {
      await service.register({
        name: 'Sankar',
        email: 'sankar@example.com',
        password: 'correct-horse-9',
      });
      await expect(
        service.register({
          name: 'Other',
          email: 'SANKAR@example.com',
          password: 'another-password-1',
        }),
      ).rejects.toThrow(EmailAlreadyRegisteredError);
      expect(store.users.size).toBe(1);
    });

    it.each([
      ['empty name', { name: ' ', email: 'a@b.co', password: 'long-enough-1' }],
      [
        'invalid email',
        { name: 'A', email: 'not-an-email', password: 'long-enough-1' },
      ],
      ['short password', { name: 'A', email: 'a@b.co', password: 'short' }],
      ['7-char password', { name: 'A', email: 'a@b.co', password: '1234567' }],
    ])('rejects %s with a validation error', async (_label, input) => {
      await expect(service.register(input)).rejects.toThrow(ValidationError);
      expect(store.users.size).toBe(0);
    });

    it('accepts an exactly-8-character password', async () => {
      const user = await service.register({
        name: 'A',
        email: 'a@b.co',
        password: '12345678',
      });
      expect(user.email).toBe('a@b.co');
    });
  });

  describe('validateCredentials', () => {
    beforeEach(async () => {
      await service.register({
        name: 'Sankar',
        email: 'sankar@example.com',
        password: 'correct-horse-9',
      });
    });

    it('returns the user for correct credentials', async () => {
      const user = await service.validateCredentials(
        'sankar@example.com',
        'correct-horse-9',
      );
      expect(user.email).toBe('sankar@example.com');
      expect(user).not.toHaveProperty('passwordHash');
    });

    it('is case-insensitive on email', async () => {
      const user = await service.validateCredentials(
        'SANKAR@EXAMPLE.COM',
        'correct-horse-9',
      );
      expect(user.id).toBe('id-1');
    });

    it('rejects a wrong password with InvalidCredentialsError', async () => {
      await expect(
        service.validateCredentials('sankar@example.com', 'wrong-pass-1'),
      ).rejects.toThrow(InvalidCredentialsError);
    });

    it('rejects an unknown email with the same error (no probing)', async () => {
      const wrongPassword = await service
        .validateCredentials('sankar@example.com', 'wrong-pass-1')
        .catch((e: unknown) => e);
      const unknownEmail = await service
        .validateCredentials('nobody@example.com', 'whatever-123')
        .catch((e: unknown) => e);
      expect(unknownEmail).toBeInstanceOf(InvalidCredentialsError);
      expect((unknownEmail as Error).message).toBe(
        (wrongPassword as Error).message,
      );
    });
  });
});
