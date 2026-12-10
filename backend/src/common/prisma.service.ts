import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Prisma client as a Nest provider (≈ Spring's EntityManagerFactory /
 * JpaRepository infrastructure: one shared, connection-pooled client
 * for the whole application context). Connects on module init and
 * disconnects on shutdown so tests and the server release the pool
 * cleanly.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(@Optional() datasourceUrl?: string) {
    super({
      datasourceUrl: datasourceUrl ?? process.env.DATABASE_URL,
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
