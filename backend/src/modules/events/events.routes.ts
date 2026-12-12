import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { bookingsController } from '../bookings/bookings.controller.js';
import { bookTicketsSchema } from '../bookings/bookings.schemas.js';
import { eventsController } from './events.controller.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './events.schemas.js';

const router: Router = Router();

router.get('/', validateQuery(listEventsQuerySchema), eventsController.list);
router.get('/search', validateQuery(searchEventsQuerySchema), eventsController.search);
router.get('/:id', validateParams(eventIdParamSchema), eventsController.getById);

router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validateBody(createEventSchema),
  eventsController.create,
);

router.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(updateEventSchema),
  eventsController.update,
);

router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  eventsController.remove,
);

router.post(
  '/:id/add-seats',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(addSeatsSchema),
  eventsController.addSeats,
);

router.post(
  '/:id/book',
  authenticate,
  validateParams(eventIdParamSchema),
  validateBody(bookTicketsSchema),
  bookingsController.book,
);

export default router;
