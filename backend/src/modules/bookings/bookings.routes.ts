import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import { bookingsController } from './bookings.controller.js';
import { bookingIdParamSchema, myBookingsQuerySchema } from './bookings.schemas.js';

const router: Router = Router();

router.get('/me', authenticate, validateQuery(myBookingsQuerySchema), bookingsController.listMine);

router.post(
  '/:id/cancel',
  authenticate,
  validateParams(bookingIdParamSchema),
  bookingsController.cancel,
);

export default router;
