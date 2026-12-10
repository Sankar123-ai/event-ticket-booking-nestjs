import { Global, Module } from '@nestjs/common';
import { SystemClock } from './clock';
import { RandomUuidGenerator } from './id-generator';
import { CLOCK, ID_GENERATOR } from './tokens';

// @Global ≈ a Spring @Configuration whose beans are visible
// everywhere without importing the module in each feature module.
@Global()
@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: RandomUuidGenerator },
  ],
  exports: [CLOCK, ID_GENERATOR],
})
export class CommonModule {}
