import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { HttpError } from '../../utils/errors.js';
import type { MyBookingsQuery } from './bookings.schemas.js';

const bookingEventSelect = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  startsAt: true,
  deletedAt: true,
} as const;

export const bookingsRepository = {
  async createBookingAtomic(userId: string, eventId: string, tickets: number) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();

      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          deletedAt: null,
          startsAt: { gt: now },
          availableSeats: { gte: tickets },
        },
        data: {
          availableSeats: { decrement: tickets },
        },
      });

      if (updated.count !== 1) {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event || event.deletedAt !== null) {
          throw new HttpError(404, 'Event not found');
        }
        if (event.startsAt.getTime() <= now.getTime()) {
          throw new HttpError(409, 'Event has already started');
        }
        throw new HttpError(409, 'Insufficient seats available');
      }

      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new HttpError(404, 'Event not found');
      }

      const ticketPrice = new Prisma.Decimal(event.ticketPrice);
      const totalPrice = ticketPrice.mul(tickets);

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          ticketPrice,
          totalPrice,
          status: 'CONFIRMED',
        },
        include: {
          event: { select: bookingEventSelect },
        },
      });
    });
  },

  async listByUserId(userId: string, query: MyBookingsQuery) {
    const where: Prisma.BookingWhereInput = { userId };
    const skip = (query.page - 1) * query.limit;

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: {
          event: { select: bookingEventSelect },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.booking.count({ where }),
    ]);

    return { bookings, total };
  },

  async cancelBookingAtomic(userId: string, bookingId: string) {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: { select: bookingEventSelect } },
      });

      if (!booking) {
        throw new HttpError(404, 'Booking not found');
      }

      if (booking.userId !== userId) {
        throw new HttpError(403, 'You are not authorized to cancel this booking');
      }

      if (booking.status !== 'CONFIRMED') {
        throw new HttpError(409, 'Booking is already cancelled');
      }

      if (booking.event.startsAt.getTime() <= Date.now()) {
        throw new HttpError(409, 'Cannot cancel booking after event has started');
      }

      const transitioned = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
        },
        data: {
          status: 'CANCELLED',
        },
      });

      if (transitioned.count !== 1) {
        throw new HttpError(409, 'Booking is already cancelled');
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          availableSeats: { increment: booking.tickets },
        },
      });

      return tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: { select: bookingEventSelect } },
      });
    });
  },
};
