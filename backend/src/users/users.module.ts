import { Module } from '@nestjs/common';
import { phase3Placeholder } from '../common/phase3-placeholder';
import { USERS_REPOSITORY } from '../common/tokens';
import { UsersService } from './users.service';

@Module({
  providers: [
    UsersService,
    {
      provide: USERS_REPOSITORY,
      useFactory: () => phase3Placeholder('UsersRepository'),
    },
  ],
  exports: [UsersService, USERS_REPOSITORY],
})
export class UsersModule {}
