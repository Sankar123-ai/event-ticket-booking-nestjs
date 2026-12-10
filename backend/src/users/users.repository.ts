import { User } from '../common/domain-types';

/** Persistence port for users (Prisma implementation in Phase 3). */
export interface UsersRepository {
  create(user: User): Promise<User>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
}
