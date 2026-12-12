import { z } from 'zod';

export function createBookingSchema(maxSeats: number) {
  return z.object({
    tickets: z.coerce
      .number({ message: 'Ticket count must be a number' })
      .int('Ticket count must be a whole number')
      .min(1, 'Select at least 1 ticket')
      .max(Math.max(1, maxSeats), `Only ${maxSeats} seat${maxSeats === 1 ? '' : 's'} available`),
  });
}

export interface BookingFormValues {
  tickets: number;
}
