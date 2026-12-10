import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';

// Spring mapping: a NestJS module is roughly a Spring @Configuration
// class — it declares which controllers and providers (beans) exist
// and how they are wired together, similar to component scanning.
@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
