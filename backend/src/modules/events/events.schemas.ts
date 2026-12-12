import { z } from 'zod';

export const eventCategorySchema = z.enum([
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'WORKSHOP',
  'OTHER',
]);

const futureDateSchema = z.coerce
  .date({ message: 'Invalid date format' })
  .refine((date) => date.getTime() > Date.now(), {
    message: 'Event date must be in the future',
  });

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format'),
});

export const createEventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1, 'Event code is required')
    .max(64, 'Event code must be at most 64 characters'),
  name: z
    .string()
    .trim()
    .min(2, 'Event name must be at least 2 characters')
    .max(200, 'Event name must be at most 200 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be at most 2000 characters')
    .optional()
    .nullable(),
  venue: z
    .string()
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(200, 'Venue must be at most 200 characters'),
  category: eventCategorySchema,
  startsAt: futureDateSchema,
  ticketPrice: z.coerce
    .number({ message: 'Ticket price must be a number' })
    .finite('Ticket price must be finite')
    .min(0, 'Ticket price must not be negative'),
  availableSeats: z.coerce
    .number({ message: 'Available seats must be a number' })
    .int('Available seats must be an integer')
    .min(0, 'Available seats must be a non-negative integer'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({ message: 'Seats must be a number' })
    .int('Seats must be an integer')
    .positive('Seats must be a positive integer'),
});

export const listEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: eventCategorySchema.optional(),
    startDate: z.coerce.date({ message: 'Invalid startDate' }).optional(),
    endDate: z.coerce.date({ message: 'Invalid endDate' }).optional(),
    minPrice: z.coerce.number().min(0, 'minPrice must not be negative').optional(),
    maxPrice: z.coerce.number().min(0, 'maxPrice must not be negative').optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate.getTime() > data.endDate.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate must be earlier than or equal to endDate',
      });
    }
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice must be less than or equal to maxPrice',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
