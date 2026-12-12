import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventKeys } from '@/hooks/useEvents';
import { bookingService } from '@/services/bookingService';

export const bookingKeys = {
  all: ['bookings'] as const,
  mine: (page: number, limit: number) => [...bookingKeys.all, 'me', { page, limit }] as const,
};

export function useMyBookings(page = 1, limit = 10) {
  return useQuery({
    queryKey: bookingKeys.mine(page, limit),
    queryFn: () => bookingService.getMyBookings(page, limit),
  });
}

export function useBookTickets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, tickets }: { eventId: string; tickets: number }) =>
      bookingService.bookTickets(eventId, tickets),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: bookingKeys.all });
      qc.invalidateQueries({ queryKey: eventKeys.all });
      qc.invalidateQueries({ queryKey: eventKeys.detail(variables.eventId) });
    },
  });
}

export function useCancelBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => bookingService.cancelBooking(bookingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bookingKeys.all });
      qc.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}
