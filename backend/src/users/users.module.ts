import { Module } from '@nestjs/common';
import { USERS_REPOSITORY } from '../common/tokens';
import { PrismaUsersRepository } from './prisma-users.repository';
import { UsersService } from './users.service';

@Module({
  providers: [
    UsersService,
    { provide: USERS_REPOSITORY, useClass: PrismaUsersRepository },
  ],
  exports: [UsersService, USERS_REPOSITORY],
})
export class UsersModule {}
