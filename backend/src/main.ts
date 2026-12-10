import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

// Spring mapping: bootstrap() is the equivalent of
// SpringApplication.run(...) — it creates the application context
// (Nest's DI container) from the root module and starts the server.
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
