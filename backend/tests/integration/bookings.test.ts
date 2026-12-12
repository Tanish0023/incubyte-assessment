import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import app from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { signToken } from '../../src/utils/jwt.js';

const testPrefix = `BK_TEST_${randomUUID().slice(0, 8)}`;
const createdEventIds: string[] = [];
const createdUserIds: string[] = [];

let user1Id: string;
let user1Token: string;
let user2Token: string;

function futureDate(daysFromNow: number): Date {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
}

function pastDate(daysAgo: number): Date {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
}

describe('Bookings API Integration', () => {
  beforeAll(async () => {
    const passwordHash = await bcrypt.hash('Password123', 4);
    const u1 = await prisma.user.create({
      data: {
        name: 'Booking User One',
        email: `${testPrefix.toLowerCase()}-u1@example.com`,
        passwordHash,
        role: 'USER',
      },
    });
    const u2 = await prisma.user.create({
      data: {
        name: 'Booking User Two',
        email: `${testPrefix.toLowerCase()}-u2@example.com`,
        passwordHash,
        role: 'USER',
      },
    });

    user1Id = u1.id;
    createdUserIds.push(u1.id, u2.id);
    user1Token = signToken({ sub: u1.id, role: 'USER' });
    user2Token = signToken({ sub: u2.id, role: 'USER' });
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { eventId: { in: createdEventIds } },
      });
      await prisma.event.deleteMany({
        where: { id: { in: createdEventIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('allows authenticated user to book tickets, deducts seats, and snapshots ticketPrice/totalPrice', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_BOOK1`,
          name: 'Decimal Price Concert',
          venue: 'Delhi',
          category: 'CONCERT',
          startsAt: futureDate(15),
          ticketPrice: '199.99',
          availableSeats: 10,
        },
      });
      createdEventIds.push(event.id);

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.booking).toMatchObject({
        userId: user1Id,
        eventId: event.id,
        tickets: 3,
        status: 'CONFIRMED',
      });
      expect(Number(res.body.data.booking.ticketPrice)).toBeCloseTo(199.99, 2);
      expect(Number(res.body.data.booking.totalPrice)).toBeCloseTo(599.97, 2);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.availableSeats).toBe(7);

      // Updating event price later must not alter the existing booking's ticketPrice/totalPrice
      await prisma.event.update({
        where: { id: event.id },
        data: { ticketPrice: '500.00' },
      });
      const bookingAfterPriceChange = await prisma.booking.findUnique({
        where: { id: res.body.data.booking.id },
      });
      expect(Number(bookingAfterPriceChange?.ticketPrice)).toBeCloseTo(199.99, 2);
      expect(Number(bookingAfterPriceChange?.totalPrice)).toBeCloseTo(599.97, 2);
    });

    it('rejects unauthenticated booking with 401 and invalid ticket counts with 400', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_BOOK2`,
          name: 'Validation Event',
          venue: 'Mumbai',
          category: 'THEATRE',
          startsAt: futureDate(12),
          ticketPrice: '100.00',
          availableSeats: 5,
        },
      });
      createdEventIds.push(event.id);

      const unauth = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
      expect(unauth.status).toBe(401);

      const zeroTickets = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 0 });
      expect(zeroTickets.status).toBe(400);

      const negativeTickets = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: -2 });
      expect(negativeTickets.status).toBe(400);

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.availableSeats).toBe(5);
    });

    it('rejects booking more seats than available (409) without changing seat availability', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_SEATS`,
          name: 'Limited Seats Event',
          venue: 'Pune',
          category: 'WORKSHOP',
          startsAt: futureDate(10),
          ticketPrice: '250.00',
          availableSeats: 4,
        },
      });
      createdEventIds.push(event.id);

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(409);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.availableSeats).toBe(4);
    });

    it('rejects booking past events (409) and deleted events (404)', async () => {
      const pastEvent = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_PASTBK`,
          name: 'Past Event',
          venue: 'Delhi',
          category: 'OTHER',
          startsAt: pastDate(1),
          ticketPrice: '100.00',
          availableSeats: 10,
        },
      });
      createdEventIds.push(pastEvent.id);

      const deletedEvent = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_DELBK`,
          name: 'Deleted Event',
          venue: 'Delhi',
          category: 'OTHER',
          startsAt: futureDate(10),
          ticketPrice: '100.00',
          availableSeats: 10,
          deletedAt: new Date(),
        },
      });
      createdEventIds.push(deletedEvent.id);

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 1 });
      expect(pastRes.status).toBe(409);

      const delRes = await request(app)
        .post(`/api/events/${deletedEvent.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 1 });
      expect(delRes.status).toBe(404);
    });

    it('prevents overbooking under concurrent booking requests', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_CONC_BK`,
          name: 'Concurrent Booking Event',
          venue: 'Bangalore',
          category: 'CONFERENCE',
          startsAt: futureDate(20),
          ticketPrice: '500.00',
          availableSeats: 5,
        },
      });
      createdEventIds.push(event.id);

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${user1Token}`)
          .send({ tickets: 3 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${user2Token}`)
          .send({ tickets: 3 }),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.availableSeats).toBe(2);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings with event details, sorted newest first, and paginated', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_MYBK`,
          name: 'My Bookings Event',
          venue: 'Jaipur',
          category: 'SPORTS',
          startsAt: futureDate(25),
          ticketPrice: '300.00',
          availableSeats: 20,
        },
      });
      createdEventIds.push(event.id);

      // User 1 makes 2 bookings; User 2 makes 1 booking
      const b1 = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 1 });
      const b2 = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 2 });
      const b3 = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 1 });

      expect(b1.status).toBe(201);
      expect(b2.status).toBe(201);
      expect(b3.status).toBe(201);

      const page1 = await request(app)
        .get('/api/bookings/me?page=1&limit=1')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(page1.status).toBe(200);
      expect(page1.body.data.bookings).toHaveLength(1);
      expect(page1.body.data.bookings[0].id).toBe(b2.body.data.booking.id);
      expect(page1.body.data.bookings[0].event).toMatchObject({
        id: event.id,
        name: 'My Bookings Event',
        venue: 'Jaipur',
      });
      expect(page1.body.data.pagination.total).toBeGreaterThanOrEqual(2);

      const u2List = await request(app)
        .get('/api/bookings/me?page=1&limit=20')
        .set('Authorization', `Bearer ${user2Token}`);
      const u2Ids = (u2List.body.data.bookings as Array<{ id: string }>).map((b) => b.id);
      expect(u2Ids).toContain(b3.body.data.booking.id);
      expect(u2Ids).not.toContain(b1.body.data.booking.id);
      expect(u2Ids).not.toContain(b2.body.data.booking.id);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows booking owner to cancel confirmed booking, restores seats, and rejects double cancellation', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_CANCEL1`,
          name: 'Cancellable Event',
          venue: 'Goa',
          category: 'CONCERT',
          startsAt: futureDate(15),
          ticketPrice: '400.00',
          availableSeats: 10,
        },
      });
      createdEventIds.push(event.id);

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking.id as string;

      // Another user cannot cancel
      const forbiddenRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user2Token}`);
      expect(forbiddenRes.status).toBe(403);

      // Owner cancels
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.booking.status).toBe('CANCELLED');

      const afterCancel = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterCancel?.availableSeats).toBe(10);

      // Double cancellation rejected
      const doubleRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(doubleRes.status).toBe(409);
    });

    it('rejects cancellation after event has started and handles invalid/nonexistent booking IDs', async () => {
      const pastEvent = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_PASTCAN`,
          name: 'Started Event',
          venue: 'Delhi',
          category: 'OTHER',
          startsAt: pastDate(1),
          ticketPrice: '100.00',
          availableSeats: 5,
        },
      });
      createdEventIds.push(pastEvent.id);

      const booking = await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: pastEvent.id,
          tickets: 2,
          ticketPrice: '100.00',
          totalPrice: '200.00',
          status: 'CONFIRMED',
        },
      });

      const pastCancel = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(pastCancel.status).toBe(409);

      const badId = await request(app)
        .post('/api/bookings/not-a-uuid/cancel')
        .set('Authorization', `Bearer ${user1Token}`);
      expect(badId.status).toBe(400);

      const missingId = await request(app)
        .post(`/api/bookings/${randomUUID()}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(missingId.status).toBe(404);
    });

    it('restores seats only once under concurrent cancellation requests', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_CONC_CAN`,
          name: 'Concurrent Cancel Event',
          venue: 'Chennai',
          category: 'THEATRE',
          startsAt: futureDate(14),
          ticketPrice: '200.00',
          availableSeats: 10,
        },
      });
      createdEventIds.push(event.id);

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.data.booking.id as string;

      const [c1, c2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${user1Token}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${user1Token}`),
      ]);

      const statuses = [c1.status, c2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const afterConcCancel = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterConcCancel?.availableSeats).toBe(10);
    });

    it('rolls back booking status if seat restoration fails inside the transaction', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_ROLLBACK`,
          name: 'Rollback Event',
          venue: 'Kolkata',
          category: 'WORKSHOP',
          startsAt: futureDate(18),
          ticketPrice: '150.00',
          availableSeats: 10,
        },
      });
      createdEventIds.push(event.id);

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking.id as string;

      const originalTx = prisma.$transaction.bind(prisma);
      const txSpy = vi.spyOn(prisma, '$transaction').mockImplementationOnce((async (
        fn: (txClient: unknown) => Promise<unknown>,
      ) => {
        return originalTx(async (tx) => {
          vi.spyOn(tx.event, 'update').mockRejectedValueOnce(new Error('Simulated DB failure'));
          return fn(tx);
        });
      }) as unknown as typeof prisma.$transaction);

      const failRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(failRes.status).toBe(500);

      txSpy.mockRestore();

      const bookingRecord = await prisma.booking.findUnique({ where: { id: bookingId } });
      const eventRecord = await prisma.event.findUnique({ where: { id: event.id } });
      expect(bookingRecord?.status).toBe('CONFIRMED');
      expect(eventRecord?.availableSeats).toBe(8);
    });
  });
});
