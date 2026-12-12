import { apiClient } from '@/lib/apiClient';
import type { ApiSuccessResponse, Booking, BookingsListResponseData } from '@/types/api';

export const bookingService = {
  async bookTickets(eventId: string, tickets: number): Promise<Booking> {
    const res = await apiClient.post<ApiSuccessResponse<{ booking: Booking }>>(
      `/api/events/${eventId}/book`,
      { tickets },
    );
    return res.data.booking;
  },

  async getMyBookings(page = 1, limit = 10): Promise<BookingsListResponseData> {
    const res = await apiClient.get<ApiSuccessResponse<BookingsListResponseData>>(
      `/api/bookings/me?page=${page}&limit=${limit}`,
    );
    return res.data;
  },

  async cancelBooking(bookingId: string): Promise<Booking> {
    const res = await apiClient.post<ApiSuccessResponse<{ booking: Booking }>>(
      `/api/bookings/${bookingId}/cancel`,
    );
    return res.data.booking;
  },
};
