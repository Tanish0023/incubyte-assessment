import type { Event } from '@prisma/client';
import { HttpError } from '../../utils/errors.js';
import { eventsRepository } from './events.repository.js';
import type {
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from './events.schemas.js';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const eventsService = {
  async createEvent(input: CreateEventInput): Promise<Event> {
    const existing = await eventsRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new HttpError(409, 'An event with this eventCode already exists');
    }

    return eventsRepository.create(input);
  },

  async getEventById(id: string): Promise<Event> {
    const event = await eventsRepository.findActiveById(id);
    if (!event) {
      throw new HttpError(404, 'Event not found');
    }
    return event;
  },

  async listUpcomingEvents(
    query: ListEventsQuery,
  ): Promise<{ events: Event[]; pagination: PaginationMeta }> {
    const { events, total } = await eventsRepository.listUpcoming(query);
    return {
      events,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async searchEvents(
    query: SearchEventsQuery,
  ): Promise<{ events: Event[]; pagination: PaginationMeta }> {
    const { events, total } = await eventsRepository.searchUpcoming(query);
    return {
      events,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await eventsRepository.findActiveById(id);
    if (!existing) {
      throw new HttpError(404, 'Event not found');
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const codeOwner = await eventsRepository.findByEventCode(input.eventCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new HttpError(409, 'An event with this eventCode already exists');
      }
    }

    return eventsRepository.updateById(id, input);
  },

  async deleteEvent(id: string): Promise<void> {
    const deletedCount = await eventsRepository.softDeleteById(id);
    if (deletedCount === 0) {
      throw new HttpError(404, 'Event not found');
    }
  },

  async addSeats(id: string, seats: number): Promise<Event> {
    const updated = await eventsRepository.addSeatsAtomic(id, seats);
    if (!updated) {
      throw new HttpError(404, 'Event not found');
    }
    return updated;
  },
};
