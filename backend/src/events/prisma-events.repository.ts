import { Injectable } from '@nestjs/common';
import {
  Event as PrismaEvent,
  EventCategory as PrismaEventCategory,
  Prisma,
} from '@prisma/client';
import {
  EventCodeAlreadyExistsError,
  EventHasBookingHistoryError,
} from '../common/domain-exceptions';
import { Event, EventCategory, Page } from '../common/domain-types';
import { PrismaService } from '../common/prisma.service';
import { isUuid } from '../common/uuid';
import {
  EventSearchFilters,
  EventsRepository,
  Pagination,
} from './events.repository';

// Prisma enums are uppercase; domain/API categories are lowercase.
// Mapping lives only in this repository layer (≈ a JPA converter).
const TO_PRISMA_CATEGORY: Record<EventCategory, PrismaEventCategory> = {
  [EventCategory.CONCERT]: PrismaEventCategory.CONCERT,
  [EventCategory.CONFERENCE]: PrismaEventCategory.CONFERENCE,
  [EventCategory.SPORTS]: PrismaEventCategory.SPORTS,
  [EventCategory.THEATRE]: PrismaEventCategory.THEATRE,
};

const TO_DOMAIN_CATEGORY: Record<PrismaEventCategory, EventCategory> = {
  [PrismaEventCategory.CONCERT]: EventCategory.CONCERT,
  [PrismaEventCategory.CONFERENCE]: EventCategory.CONFERENCE,
  [PrismaEventCategory.SPORTS]: EventCategory.SPORTS,
  [PrismaEventCategory.THEATRE]: EventCategory.THEATRE,
};

function toDomain(row: PrismaEvent): Event {
  return {
    id: row.id,
    eventCode: row.eventCode,
    name: row.name,
    venue: row.venue,
    category: TO_DOMAIN_CATEGORY[row.category],
    startsAt: row.startsAt,
    ticketPricePaise: row.ticketPricePaise,
    seatsAvailable: row.seatsAvailable,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toRow(event: Event): PrismaEvent {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: TO_PRISMA_CATEGORY[event.category],
    startsAt: event.startsAt,
    ticketPricePaise: event.ticketPricePaise,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

function isForeignKeyViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2003'
  );
}

/** Prisma-backed EventsRepository (≈ a Spring Data JPA repository). */
@Injectable()
export class PrismaEventsRepository implements EventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(event: Event): Promise<Event> {
    try {
      const row = await this.prisma.event.create({ data: toRow(event) });
      return toDomain(row);
    } catch (error) {
      // The service pre-checks the code, but the unique index is
      // the real guard against races — map it to the same 409.
      if (isUniqueViolation(error)) {
        throw new EventCodeAlreadyExistsError(event.eventCode);
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Event | null> {
    if (!isUuid(id)) return null;
    const row = await this.prisma.event.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: string[]): Promise<Event[]> {
    const valid = ids.filter(isUuid);
    if (valid.length === 0) return [];
    const rows = await this.prisma.event.findMany({
      where: { id: { in: valid } },
    });
    return rows.map(toDomain);
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    const row = await this.prisma.event.findUnique({
      where: { eventCode },
    });
    return row ? toDomain(row) : null;
  }

  async update(event: Event): Promise<Event> {
    try {
      const row = await this.prisma.event.update({
        where: { id: event.id },
        data: toRow(event),
      });
      return toDomain(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new EventCodeAlreadyExistsError(event.eventCode);
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.prisma.event.delete({ where: { id } });
    } catch (error) {
      // Belt and braces: the service pre-checks booking history,
      // but if a booking lands between check and delete, the FK
      // constraint fires — map it to the same 409 so a database
      // error can never surface as a 500.
      if (isForeignKeyViolation(error)) {
        throw new EventHasBookingHistoryError();
      }
      throw error;
    }
  }

  async listUpcoming(
    now: Date,
    filters: EventSearchFilters,
    pagination: Pagination,
  ): Promise<Page<Event>> {
    const where: Prisma.EventWhereInput = {
      startsAt: {
        gt: now,
        ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
        ...(filters.dateTo ? { lte: filters.dateTo } : {}),
      },
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q, mode: 'insensitive' } },
              { eventCode: { contains: filters.q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(filters.venue
        ? { venue: { contains: filters.venue, mode: 'insensitive' } }
        : {}),
      ...(filters.category
        ? { category: TO_PRISMA_CATEGORY[filters.category] }
        : {}),
      ...(filters.minPricePaise !== undefined ||
      filters.maxPricePaise !== undefined
        ? {
            ticketPricePaise: {
              ...(filters.minPricePaise !== undefined
                ? { gte: filters.minPricePaise }
                : {}),
              ...(filters.maxPricePaise !== undefined
                ? { lte: filters.maxPricePaise }
                : {}),
            },
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: { startsAt: 'asc' },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.event.count({ where }),
    ]);
    return {
      data: rows.map(toDomain),
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  async incrementSeats(
    id: string,
    tickets: number,
    updatedAt: Date,
  ): Promise<Event> {
    const row = await this.prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: tickets }, updatedAt },
    });
    return toDomain(row);
  }

  async hasConfirmedBookings(eventId: string): Promise<boolean> {
    const count = await this.prisma.booking.count({
      where: { eventId, status: 'CONFIRMED' },
    });
    return count > 0;
  }

  async countBookingsForEvent(eventId: string): Promise<number> {
    return this.prisma.booking.count({ where: { eventId } });
  }
}
