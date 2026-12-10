import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { loadEnv } from './common/env';

// Spring mapping: bootstrap() is the equivalent of
// SpringApplication.run(...) — it creates the application context
// (Nest's DI container) from the root module and starts the server.
async function bootstrap() {
  const env = loadEnv(); // fail fast on invalid configuration
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(env.PORT);
}
void bootstrap();
