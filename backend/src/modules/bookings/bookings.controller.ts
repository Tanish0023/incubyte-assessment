import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../../utils/errors.js';
import { bookingsService } from './bookings.service.js';
import type { BookTicketsInput, MyBookingsQuery } from './bookings.schemas.js';

export const bookingsController = {
  async book(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new HttpError(401, 'Authentication required');
      }
      const { tickets } = req.body as BookTicketsInput;
      const booking = await bookingsService.bookTickets(
        req.user.id,
        req.params.id as string,
        tickets,
      );
      res.status(201).json({
        status: 'success',
        data: { booking },
      });
    } catch (err) {
      next(err);
    }
  },

  async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new HttpError(401, 'Authentication required');
      }
      const result = await bookingsService.getMyBookings(
        req.user.id,
        req.query as unknown as MyBookingsQuery,
      );
      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new HttpError(401, 'Authentication required');
      }
      const booking = await bookingsService.cancelBooking(req.user.id, req.params.id as string);
      res.status(200).json({
        status: 'success',
        data: { booking },
      });
    } catch (err) {
      next(err);
    }
  },
};
