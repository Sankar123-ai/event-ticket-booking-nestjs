import { EventCategory, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';

/**
 * Database seed (Phase 6): creates the admin + demo user and a
 * realistic event catalogue. Idempotent by design — users upsert
 * by email, events by eventCode — so `npm run seed` is safe to
 * re-run locally, in CI smoke checks, and on the production host.
 *
 * Seats guard: re-seeding refreshes descriptive event fields
 * (name, venue, price, start time) but NEVER resets
 * seatsAvailable on an event that already has bookings. Demo
 * data must not resurrect seats real customers consumed.
 *
 * Event dates are computed relative to the seed run time, so
 * the demo catalogue never goes stale: exactly one past event,
 * one sold-out event, and one nearly sold out (2 seats).
 *
 * Spring mapping: this is the equivalent of a CommandLineRunner
 * / data.sql bootstrap, kept explicit and testable instead of
 * hidden in migrations.
 */

export interface SeedEnv {
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_NAME?: string;
  DEMO_USER_EMAIL?: string;
  DEMO_USER_PASSWORD?: string;
}

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: 'ADMIN' | 'USER';
}

interface SeedEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** Days from the seed clock; negative means the event is past. */
  dayOffset: number;
  /** UTC start hour on that day. */
  hourUtc: number;
  ticketPricePaise: number;
  seatsAvailable: number;
}

const BCRYPT_ROUNDS = 10;

export function parseSeedEnv(env: SeedEnv): {
  admin: SeedUser;
  demo: SeedUser;
} {
  const missing: string[] = [];
  if (!env.ADMIN_EMAIL) missing.push('ADMIN_EMAIL');
  if (!env.ADMIN_PASSWORD) missing.push('ADMIN_PASSWORD');
  if (missing.length > 0) {
    throw new Error(
      `Seed aborted: missing required env var(s): ${missing.join(', ')}. ` +
        'Set ADMIN_EMAIL and ADMIN_PASSWORD (see backend/.env.example) and re-run.',
    );
  }
  if (env.ADMIN_PASSWORD!.length < 8) {
    throw new Error(
      'Seed aborted: ADMIN_PASSWORD must be at least 8 characters.',
    );
  }
  return {
    admin: {
      name: env.ADMIN_NAME ?? 'EventHub Admin',
      email: env.ADMIN_EMAIL!,
      password: env.ADMIN_PASSWORD!,
      role: 'ADMIN',
    },
    demo: {
      name: 'Demo User',
      email: env.DEMO_USER_EMAIL ?? 'demo@eventhub.local',
      password: env.DEMO_USER_PASSWORD ?? 'DemoUser@123',
      role: 'USER',
    },
  };
}

export const SEED_EVENTS: SeedEvent[] = [
  // Concerts
  {
    eventCode: 'CON-101',
    name: 'Hyderabad Rock Fest',
    venue: 'Hyderabad Arena, Hyderabad',
    category: 'CONCERT',
    dayOffset: 4,
    hourUtc: 13,
    ticketPricePaise: 79900,
    seatsAvailable: 240,
  },
  {
    eventCode: 'CON-102',
    name: 'Monsoon Jazz Evening',
    venue: 'Shilpakala Vedika, Hyderabad',
    category: 'CONCERT',
    dayOffset: 9,
    hourUtc: 14,
    ticketPricePaise: 129900,
    seatsAvailable: 180,
  },
  {
    eventCode: 'CON-103',
    name: 'Bengaluru Indie Night',
    venue: 'Phoenix Mall of Asia, Bengaluru',
    category: 'CONCERT',
    dayOffset: 16,
    hourUtc: 13,
    ticketPricePaise: 99900,
    seatsAvailable: 320,
  },
  {
    eventCode: 'CON-104',
    name: 'Sold Out Symphony Night',
    venue: 'Chowdiah Memorial Hall, Bengaluru',
    category: 'CONCERT',
    dayOffset: 6,
    hourUtc: 14,
    ticketPricePaise: 149900,
    seatsAvailable: 0,
  },
  // Conferences
  {
    eventCode: 'CNF-201',
    name: 'DevCraft India Conference',
    venue: 'HICC Convention Centre, Hyderabad',
    category: 'CONFERENCE',
    dayOffset: 8,
    hourUtc: 4,
    ticketPricePaise: 249900,
    seatsAvailable: 500,
  },
  {
    eventCode: 'CNF-202',
    name: 'Hands-on TDD Workshop',
    venue: 'T-Hub, Hyderabad',
    category: 'CONFERENCE',
    dayOffset: 3,
    hourUtc: 5,
    ticketPricePaise: 99900,
    seatsAvailable: 40,
  },
  {
    eventCode: 'CNF-203',
    name: 'Chennai Cloud Summit',
    venue: 'Chennai Trade Centre, Chennai',
    category: 'CONFERENCE',
    dayOffset: 20,
    hourUtc: 4,
    ticketPricePaise: 199900,
    seatsAvailable: 400,
  },
  {
    eventCode: 'CNF-204',
    name: 'Pune Product Leaders Forum',
    venue: 'JW Marriott, Pune',
    category: 'CONFERENCE',
    dayOffset: 25,
    hourUtc: 5,
    ticketPricePaise: 299900,
    seatsAvailable: 150,
  },
  // Sports
  {
    eventCode: 'SPT-301',
    name: 'City Marathon Expo & Run',
    venue: 'Necklace Road, Hyderabad',
    category: 'SPORTS',
    dayOffset: 12,
    hourUtc: 1,
    ticketPricePaise: 49900,
    seatsAvailable: 1000,
  },
  {
    eventCode: 'SPT-302',
    name: 'Chennai Premier League T20',
    venue: 'MA Chidambaram Stadium, Chennai',
    category: 'SPORTS',
    dayOffset: 14,
    hourUtc: 14,
    ticketPricePaise: 59900,
    seatsAvailable: 800,
  },
  {
    eventCode: 'SPT-303',
    name: 'Bengaluru Cyclothon',
    venue: 'Cubbon Park, Bengaluru',
    category: 'SPORTS',
    dayOffset: 22,
    hourUtc: 1,
    ticketPricePaise: 39900,
    seatsAvailable: 600,
  },
  {
    eventCode: 'SPT-304',
    name: 'Pune Night Run 10K',
    venue: 'Balewadi Stadium, Pune',
    category: 'SPORTS',
    dayOffset: 5,
    hourUtc: 15,
    ticketPricePaise: 69900,
    seatsAvailable: 2,
  },
  // Theatre
  {
    eventCode: 'THR-401',
    name: 'A Midsummer Night Play',
    venue: 'Ravindra Bharathi, Hyderabad',
    category: 'THEATRE',
    dayOffset: 7,
    hourUtc: 14,
    ticketPricePaise: 35000,
    seatsAvailable: 180,
  },
  {
    eventCode: 'THR-402',
    name: 'The Glass Menagerie',
    venue: 'Ranga Shankara, Bengaluru',
    category: 'THEATRE',
    dayOffset: 18,
    hourUtc: 14,
    ticketPricePaise: 45000,
    seatsAvailable: 120,
  },
  {
    eventCode: 'THR-403',
    name: "Yesterday's Matinee (Past Show)",
    venue: 'Music Academy, Chennai',
    category: 'THEATRE',
    dayOffset: -2,
    hourUtc: 10,
    ticketPricePaise: 30000,
    seatsAvailable: 90,
  },
];

function startsAt(now: Date, dayOffset: number, hourUtc: number): Date {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() + dayOffset);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

async function upsertUser(
  prisma: PrismaClient,
  user: SeedUser,
  now: Date,
): Promise<void> {
  const passwordHash = await bcrypt.hash(user.password, BCRYPT_ROUNDS);
  await prisma.user.upsert({
    where: { email: user.email },
    // Re-running the seed resets the password to the env value:
    // deliberate, so a forgotten local admin password is fixed
    // by re-seeding with a known ADMIN_PASSWORD.
    update: { name: user.name, passwordHash, role: user.role },
    create: {
      id: randomUUID(),
      name: user.name,
      email: user.email,
      passwordHash,
      role: user.role,
      createdAt: now,
    },
  });
}

async function upsertEvent(
  prisma: PrismaClient,
  event: SeedEvent,
  now: Date,
): Promise<void> {
  const descriptive = {
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: startsAt(now, event.dayOffset, event.hourUtc),
    ticketPricePaise: event.ticketPricePaise,
  };
  const existing = await prisma.event.findUnique({
    where: { eventCode: event.eventCode },
    include: { _count: { select: { bookings: true } } },
  });
  if (!existing) {
    await prisma.event.create({
      data: {
        id: randomUUID(),
        eventCode: event.eventCode,
        ...descriptive,
        seatsAvailable: event.seatsAvailable,
        createdAt: now,
        updatedAt: now,
      },
    });
    return;
  }
  await prisma.event.update({
    where: { id: existing.id },
    data: {
      ...descriptive,
      updatedAt: now,
      // Seats guard: only reset seats while nobody has booked.
      ...(existing._count.bookings === 0
        ? { seatsAvailable: event.seatsAvailable }
        : {}),
    },
  });
}

export async function seedDatabase(
  prisma: PrismaClient,
  env: SeedEnv,
  now: Date = new Date(),
): Promise<{ users: number; events: number }> {
  const { admin, demo } = parseSeedEnv(env);
  await upsertUser(prisma, admin, now);
  await upsertUser(prisma, demo, now);
  for (const event of SEED_EVENTS) {
    await upsertEvent(prisma, event, now);
  }
  return { users: 2, events: SEED_EVENTS.length };
}

// CLI wrapper: `npm run seed` compiles this file and runs it
// against DATABASE_URL. Kept thin so tests import seedDatabase
// directly without process side effects.
async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await seedDatabase(prisma, process.env);
    console.log(
      `Seed complete: ${result.users} users, ${result.events} events upserted.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
