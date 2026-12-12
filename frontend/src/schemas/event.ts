import { z } from 'zod';

export const eventFormSchema = z.object({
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
    .optional(),
  venue: z
    .string()
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(200, 'Venue must be at most 200 characters'),
  category: z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'WORKSHOP', 'OTHER']),
  startsAt: z
    .string()
    .min(1, 'Start date and time is required')
    .refine((val) => {
      const date = new Date(val);
      return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
    }, 'Event date must be in the future'),
  ticketPrice: z.coerce
    .number({ message: 'Ticket price must be a number' })
    .finite('Ticket price must be valid')
    .min(0, 'Ticket price must not be negative'),
  availableSeats: z.coerce
    .number({ message: 'Available seats must be a number' })
    .int('Available seats must be a whole number')
    .min(0, 'Available seats must be a non-negative integer'),
});

export const addSeatsFormSchema = z.object({
  seats: z.coerce
    .number({ message: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .positive('Seats must be a positive integer'),
});

export type EventFormValues = {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'WORKSHOP' | 'OTHER';
  startsAt: string;
  ticketPrice: string | number;
  availableSeats: string | number;
};

export type AddSeatsFormValues = {
  seats: string | number;
};
