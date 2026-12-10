import { User } from '../../src/common/domain-types';
import { UsersRepository } from '../../src/users/users.repository';
import { clone, FakeStore } from './fake-store';

/** In-memory UsersRepository with database-faithful semantics. */
export class InMemoryUsersRepository implements UsersRepository {
  constructor(private readonly store: FakeStore) {}

  async create(user: User): Promise<User> {
    this.store.users.set(user.id, clone(user));
    return clone(user);
  }

  async findByEmail(email: string): Promise<User | null> {
    for (const user of this.store.users.values()) {
      if (user.email === email) return clone(user);
    }
    return null;
  }

  async findById(id: string): Promise<User | null> {
    const found = this.store.users.get(id);
    return found ? clone(found) : null;
  }
}
