import { Injectable } from '@nestjs/common';
import { Booking as PrismaBooking } from '@prisma/client';
import { BookingAlreadyCancelledError } from '../common/domain-exceptions';
import { Booking, BookingStatus } from '../common/domain-types';
import { PrismaService } from '../common/prisma.service';
import { isUuid } from '../common/uuid';
import { BookingsRepository } from './bookings.repository';

function toDomain(row: PrismaBooking): Booking {
  return {
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    tickets: row.tickets,
    totalPricePaise: row.totalPricePaise,
    bookedAt: row.bookedAt,
    status:
      row.status === 'CANCELLED'
        ? BookingStatus.CANCELLED
        : BookingStatus.CONFIRMED,
    cancelledAt: row.cancelledAt,
  };
}

/** Prisma-backed BookingsRepository (≈ a Spring Data JPA repository). */
@Injectable()
export class PrismaBookingsRepository implements BookingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createWithSeatDecrement(booking: Booking): Promise<boolean> {
    // One transaction: the conditional UPDATE is the oversell
    // guard (UPDATE ... SET seats = seats - n WHERE id = ? AND
    // seats >= n). If it touches no row, another booking won the
    // seats and nothing is inserted.
    return this.prisma.$transaction(async (tx) => {
      const decremented = await tx.event.updateMany({
        where: {
          id: booking.eventId,
          seatsAvailable: { gte: booking.tickets },
        },
        data: {
          seatsAvailable: { decrement: booking.tickets },
          updatedAt: booking.bookedAt,
        },
      });
      if (decremented.count !== 1) return false;
      await tx.booking.create({
        data: {
          id: booking.id,
          userId: booking.userId,
          eventId: booking.eventId,
          tickets: booking.tickets,
          totalPricePaise: booking.totalPricePaise,
          bookedAt: booking.bookedAt,
          status: booking.status,
          cancelledAt: booking.cancelledAt,
        },
      });
      return true;
    });
  }

  async findById(id: string): Promise<Booking | null> {
    if (!isUuid(id)) return null;
    const row = await this.prisma.booking.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByUserId(userId: string): Promise<Booking[]> {
    const rows = await this.prisma.booking.findMany({
      where: { userId },
      orderBy: { bookedAt: 'desc' },
    });
    return rows.map(toDomain);
  }

  async cancelWithSeatRestore(
    booking: Booking,
    cancelledAt: Date,
  ): Promise<Booking> {
    return this.prisma.$transaction(async (tx) => {
      // Conditional flip: only a still-CONFIRMED booking restores
      // seats, so a racing double-cancel restores exactly once.
      const flipped = await tx.booking.updateMany({
        where: { id: booking.id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', cancelledAt },
      });
      if (flipped.count !== 1) {
        throw new BookingAlreadyCancelledError();
      }
      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          seatsAvailable: { increment: booking.tickets },
          updatedAt: cancelledAt,
        },
      });
      const row = await tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
      });
      return toDomain(row);
    });
  }
}
