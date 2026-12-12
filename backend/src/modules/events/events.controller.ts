import type { NextFunction, Request, Response } from 'express';
import { eventsService } from './events.service.js';
import type {
  AddSeatsInput,
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from './events.schemas.js';

export const eventsController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventsService.createEvent(req.body as CreateEventInput);
      res.status(201).json({
        status: 'success',
        data: { event },
      });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventsService.getEventById(req.params.id as string);
      res.status(200).json({
        status: 'success',
        data: { event },
      });
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await eventsService.listUpcomingEvents(
        req.query as unknown as ListEventsQuery,
      );
      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await eventsService.searchEvents(req.query as unknown as SearchEventsQuery);
      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const event = await eventsService.updateEvent(
        req.params.id as string,
        req.body as UpdateEventInput,
      );
      res.status(200).json({
        status: 'success',
        data: { event },
      });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await eventsService.deleteEvent(req.params.id as string);
      res.status(200).json({
        status: 'success',
        message: 'Event deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  },

  async addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { seats } = req.body as AddSeatsInput;
      const event = await eventsService.addSeats(req.params.id as string, seats);
      res.status(200).json({
        status: 'success',
        data: { event },
      });
    } catch (err) {
      next(err);
    }
  },
};
