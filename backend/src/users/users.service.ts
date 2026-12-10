import { Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { z } from 'zod';
import { Clock } from '../common/clock';
import {
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
} from '../common/domain-exceptions';
import { PublicUser, Role } from '../common/domain-types';
import { IdGenerator } from '../common/id-generator';
import { CLOCK, ID_GENERATOR, USERS_REPOSITORY } from '../common/tokens';
import { parseInput } from '../common/validation';
import { UsersRepository } from './users.repository';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

const BCRYPT_ROUNDS = 10;
// Compared against when the email is unknown so response timing
// does not reveal whether an account exists.
const DUMMY_HASH =
  '$2b$10$C6UzMDM.H6dfI/f/IKcEeO7ZKJkJqJqJqJqJqJqJqJqJqJqJqJqJq';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'must not be empty'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('must be a valid email address')),
  password: z.string().min(8, 'must be at least 8 characters'),
});

// @Injectable ≈ Spring @Service: account rules, no HTTP or JWT yet.
@Injectable()
export class UsersService {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * Registers a new account. Registration always creates a USER —
   * admins come only from the seed script / env allowlist, so
   * nobody can self-promote through the API. The returned user
   * never carries the password hash.
   */
  async register(input: RegisterInput): Promise<PublicUser> {
    const data = parseInput(registerSchema, input);
    const existing = await this.users.findByEmail(data.email);
    if (existing) {
      throw new EmailAlreadyRegisteredError(data.email);
    }
    const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
    const user = await this.users.create({
      id: this.ids.next(),
      name: data.name,
      email: data.email,
      passwordHash,
      role: Role.USER,
      createdAt: this.clock.now(),
    });
    return toPublicUser(user);
  }

  /**
   * Verifies email + password for login (JWT issuance is Phase 3).
   * Unknown email and wrong password produce the identical error,
   * and a dummy bcrypt comparison keeps timing similar, so the
   * endpoint cannot be used to probe registered emails.
   */
  async validateCredentials(
    email: string,
    password: string,
  ): Promise<PublicUser> {
    const normalised = email.trim().toLowerCase();
    const user = await this.users.findByEmail(normalised);
    const matches = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !matches) {
      throw new InvalidCredentialsError();
    }
    return toPublicUser(user);
  }
}

function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}
