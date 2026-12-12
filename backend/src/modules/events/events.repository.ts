import { Prisma, type Event } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import type {
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from './events.schemas.js';

export const eventsRepository = {
  async findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({
      where: { eventCode },
    });
  },

  async findActiveById(id: string): Promise<Event | null> {
    return prisma.event.findFirst({
      where: { id, deletedAt: null },
    });
  },

  async create(input: CreateEventInput): Promise<Event> {
    return prisma.event.create({
      data: {
        eventCode: input.eventCode,
        name: input.name,
        description: input.description ?? null,
        venue: input.venue,
        category: input.category,
        startsAt: input.startsAt,
        ticketPrice: new Prisma.Decimal(input.ticketPrice),
        availableSeats: input.availableSeats,
      },
    });
  },

  async listUpcoming(query: ListEventsQuery): Promise<{ events: Event[]; total: number }> {
    const now = new Date();
    const where: Prisma.EventWhereInput = {
      deletedAt: null,
      startsAt: { gt: now },
    };

    const skip = (query.page - 1) * query.limit;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { startsAt: query.sortOrder },
        skip,
        take: query.limit,
      }),
      prisma.event.count({ where }),
    ]);

    return { events, total };
  },

  async searchUpcoming(query: SearchEventsQuery): Promise<{ events: Event[]; total: number }> {
    const now = new Date();
    const minStart =
      query.startDate && query.startDate.getTime() > now.getTime() ? query.startDate : now;

    const startsAtFilter: Prisma.DateTimeFilter = query.startDate ? { gte: minStart } : { gt: now };

    if (query.endDate) {
      startsAtFilter.lte = query.endDate;
    }

    const where: Prisma.EventWhereInput = {
      deletedAt: null,
      startsAt: startsAtFilter,
    };

    if (query.name) {
      where.name = { contains: query.name, mode: 'insensitive' };
    }
    if (query.venue) {
      where.venue = { contains: query.venue, mode: 'insensitive' };
    }
    if (query.category) {
      where.category = query.category;
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(query.minPrice !== undefined ? { gte: new Prisma.Decimal(query.minPrice) } : {}),
        ...(query.maxPrice !== undefined ? { lte: new Prisma.Decimal(query.maxPrice) } : {}),
      };
    }

    const skip = (query.page - 1) * query.limit;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { startsAt: 'asc' },
        skip,
        take: query.limit,
      }),
      prisma.event.count({ where }),
    ]);

    return { events, total };
  },

  async updateById(id: string, input: UpdateEventInput): Promise<Event> {
    const data: Prisma.EventUpdateInput = {
      ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.ticketPrice !== undefined
        ? { ticketPrice: new Prisma.Decimal(input.ticketPrice) }
        : {}),
      ...(input.availableSeats !== undefined ? { availableSeats: input.availableSeats } : {}),
    };

    return prisma.event.update({
      where: { id },
      data,
    });
  },

  async softDeleteById(id: string): Promise<number> {
    const result = await prisma.event.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return result.count;
  },

  async addSeatsAtomic(id: string, seats: number): Promise<Event | null> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.event.updateMany({
        where: { id, deletedAt: null },
        data: { availableSeats: { increment: seats } },
      });

      if (updated.count !== 1) {
        return null;
      }

      return tx.event.findUnique({ where: { id } });
    });
  },
};
