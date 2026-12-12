import { bookingsRepository } from './bookings.repository.js';
import type { MyBookingsQuery } from './bookings.schemas.js';

export const bookingsService = {
  async bookTickets(userId: string, eventId: string, tickets: number) {
    return bookingsRepository.createBookingAtomic(userId, eventId, tickets);
  },

  async getMyBookings(userId: string, query: MyBookingsQuery) {
    const { bookings, total } = await bookingsRepository.listByUserId(userId, query);
    return {
      bookings,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async cancelBooking(userId: string, bookingId: string) {
    return bookingsRepository.cancelBookingAtomic(userId, bookingId);
  },
};
