import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ message: 'Tickets must be a number' })
    .int('Tickets must be an integer')
    .positive('Tickets must be a positive integer'),
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID format'),
});

export const myBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type MyBookingsQuery = z.infer<typeof myBookingsQuerySchema>;
