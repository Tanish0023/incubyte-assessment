import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import app from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { signToken } from '../../src/utils/jwt.js';

const testPrefix = `EVT_TEST_${randomUUID().slice(0, 8)}`;
const createdEventIds: string[] = [];
const createdUserIds: string[] = [];

let adminToken: string;
let userToken: string;

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API Integration', () => {
  beforeAll(async () => {
    const passwordHash = await bcrypt.hash('Password123', 4);
    const admin = await prisma.user.create({
      data: {
        name: 'Test Admin',
        email: `${testPrefix.toLowerCase()}-admin@example.com`,
        passwordHash,
        role: 'ADMIN',
      },
    });
    const normalUser = await prisma.user.create({
      data: {
        name: 'Test User',
        email: `${testPrefix.toLowerCase()}-user@example.com`,
        passwordHash,
        role: 'USER',
      },
    });

    createdUserIds.push(admin.id, normalUser.id);
    adminToken = signToken({ sub: admin.id, role: 'ADMIN' });
    userToken = signToken({ sub: normalUser.id, role: 'USER' });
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

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and returns 201', async () => {
      const eventCode = `${testPrefix}_001`;
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode,
          name: 'Tech Conference 2027',
          description: 'Annual technology conference',
          venue: 'Delhi',
          category: 'CONFERENCE',
          startsAt: futureIso(30),
          ticketPrice: 1500,
          availableSeats: 200,
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.event).toMatchObject({
        eventCode,
        name: 'Tech Conference 2027',
        venue: 'Delhi',
        category: 'CONFERENCE',
        availableSeats: 200,
      });
      expect(Number(res.body.data.event.ticketPrice)).toBe(1500);
      createdEventIds.push(res.body.data.event.id);
    });

    it('rejects normal USER with 403 and unauthenticated with 401', async () => {
      const payload = {
        eventCode: `${testPrefix}_UNAUTH`,
        name: 'Unauthorized Event',
        venue: 'Mumbai',
        category: 'CONCERT',
        startsAt: futureIso(10),
        ticketPrice: 500,
        availableSeats: 50,
      };

      const unauthRes = await request(app).post('/api/events').send(payload);
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(userRes.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      const eventCode = `${testPrefix}_DUP`;
      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode,
          name: 'First Event',
          venue: 'Delhi',
          category: 'WORKSHOP',
          startsAt: futureIso(15),
          ticketPrice: 100,
          availableSeats: 20,
        });
      expect(first.status).toBe(201);
      createdEventIds.push(first.body.data.event.id);

      const dup = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode,
          name: 'Duplicate Event',
          venue: 'Delhi',
          category: 'WORKSHOP',
          startsAt: futureIso(20),
          ticketPrice: 200,
          availableSeats: 30,
        });
      expect(dup.status).toBe(409);
      expect(dup.body.status).toBe('error');
    });

    it('rejects invalid event data (negative price, negative seats, past date)', async () => {
      const invalidPrice = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `${testPrefix}_BAD1`,
          name: 'Bad Price',
          venue: 'Delhi',
          category: 'OTHER',
          startsAt: futureIso(5),
          ticketPrice: -10,
          availableSeats: 10,
        });
      expect(invalidPrice.status).toBe(400);

      const invalidSeats = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `${testPrefix}_BAD2`,
          name: 'Bad Seats',
          venue: 'Delhi',
          category: 'OTHER',
          startsAt: futureIso(5),
          ticketPrice: 10,
          availableSeats: -5,
        });
      expect(invalidSeats.status).toBe(400);

      const pastDate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `${testPrefix}_BAD3`,
          name: 'Past Event',
          venue: 'Delhi',
          category: 'OTHER',
          startsAt: pastIso(2),
          ticketPrice: 10,
          availableSeats: 10,
        });
      expect(pastDate.status).toBe(400);
    });
  });

  describe('GET /api/events and GET /api/events/search', () => {
    let pastEventId: string;
    let deletedEventId: string;
    let concertId: string;
    let sportsId: string;

    beforeAll(async () => {
      const past = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_PAST`,
          name: `${testPrefix} Past Concert`,
          venue: 'Bangalore',
          category: 'CONCERT',
          startsAt: new Date(pastIso(5)),
          ticketPrice: 500,
          availableSeats: 100,
        },
      });
      pastEventId = past.id;
      createdEventIds.push(past.id);

      const deleted = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_DEL`,
          name: `${testPrefix} Deleted Event`,
          venue: 'Pune',
          category: 'THEATRE',
          startsAt: new Date(futureIso(25)),
          ticketPrice: 300,
          availableSeats: 50,
          deletedAt: new Date(),
        },
      });
      deletedEventId = deleted.id;
      createdEventIds.push(deleted.id);

      const concert = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_CONCERT`,
          name: `${testPrefix} Indie Rock Night`,
          venue: 'Mumbai Arena',
          category: 'CONCERT',
          startsAt: new Date(futureIso(10)),
          ticketPrice: 750,
          availableSeats: 120,
        },
      });
      concertId = concert.id;
      createdEventIds.push(concert.id);

      const sports = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_SPORTS`,
          name: `${testPrefix} City Marathon`,
          venue: 'Chennai Stadium',
          category: 'SPORTS',
          startsAt: new Date(futureIso(40)),
          ticketPrice: 2500,
          availableSeats: 300,
        },
      });
      sportsId = sports.id;
      createdEventIds.push(sports.id);
    });

    it('lists upcoming non-deleted events with pagination and excludes past/deleted events', async () => {
      const res = await request(app).get('/api/events?page=1&limit=50');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.pagination).toMatchObject({
        page: 1,
        limit: 50,
      });
      expect(typeof res.body.data.pagination.total).toBe('number');
      expect(typeof res.body.data.pagination.totalPages).toBe('number');

      const ids = (res.body.data.events as Array<{ id: string }>).map((e) => e.id);
      expect(ids).toContain(concertId);
      expect(ids).toContain(sportsId);
      expect(ids).not.toContain(pastEventId);
      expect(ids).not.toContain(deletedEventId);
    });

    it('searches events by name, venue, category, date range, price range, and combined filters', async () => {
      const byName = await request(app).get(
        `/api/events/search?name=${encodeURIComponent(`${testPrefix} Indie`)}`,
      );
      expect(byName.status).toBe(200);
      expect(byName.body.data.events).toHaveLength(1);
      expect(byName.body.data.events[0].id).toBe(concertId);

      const byVenue = await request(app).get('/api/events/search?venue=chennai');
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.data.events.some((e: { id: string }) => e.id === sportsId)).toBe(true);

      const byCategoryAndPrice = await request(app).get(
        `/api/events/search?name=${encodeURIComponent(testPrefix)}&category=CONCERT&minPrice=500&maxPrice=1000`,
      );
      expect(byCategoryAndPrice.status).toBe(200);
      expect(byCategoryAndPrice.body.data.events).toHaveLength(1);
      expect(byCategoryAndPrice.body.data.events[0].id).toBe(concertId);

      const byDateRange = await request(app).get(
        `/api/events/search?name=${encodeURIComponent(testPrefix)}&startDate=${encodeURIComponent(futureIso(35))}&endDate=${encodeURIComponent(futureIso(45))}`,
      );
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.data.events).toHaveLength(1);
      expect(byDateRange.body.data.events[0].id).toBe(sportsId);
    });

    it('rejects invalid date ranges and invalid price ranges with 400', async () => {
      const badDates = await request(app).get(
        `/api/events/search?startDate=${encodeURIComponent(futureIso(20))}&endDate=${encodeURIComponent(futureIso(5))}`,
      );
      expect(badDates.status).toBe(400);

      const badPrices = await request(app).get('/api/events/search?minPrice=1000&maxPrice=200');
      expect(badPrices.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id, DELETE /api/events/:id, POST /api/events/:id/add-seats', () => {
    let targetEventId: string;
    let otherEventCode: string;

    beforeAll(async () => {
      const ev1 = await prisma.event.create({
        data: {
          eventCode: `${testPrefix}_UPD1`,
          name: 'Updatable Event',
          venue: 'Hyderabad',
          category: 'WORKSHOP',
          startsAt: new Date(futureIso(18)),
          ticketPrice: 400,
          availableSeats: 40,
        },
      });
      targetEventId = ev1.id;
      createdEventIds.push(ev1.id);

      otherEventCode = `${testPrefix}_UPD2`;
      const ev2 = await prisma.event.create({
        data: {
          eventCode: otherEventCode,
          name: 'Other Event',
          venue: 'Kolkata',
          category: 'OTHER',
          startsAt: new Date(futureIso(22)),
          ticketPrice: 600,
          availableSeats: 60,
        },
      });
      createdEventIds.push(ev2.id);
    });

    it('allows ADMIN to partially update an event and preserves unspecified fields', async () => {
      const res = await request(app)
        .put(`/api/events/${targetEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Workshop Name',
          ticketPrice: 450,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.event).toMatchObject({
        id: targetEventId,
        name: 'Updated Workshop Name',
        venue: 'Hyderabad',
        availableSeats: 40,
      });
      expect(Number(res.body.data.event.ticketPrice)).toBe(450);
    });

    it('rejects duplicate eventCode and past startsAt during update', async () => {
      const dupRes = await request(app)
        .put(`/api/events/${targetEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: otherEventCode });
      expect(dupRes.status).toBe(409);

      const pastRes = await request(app)
        .put(`/api/events/${targetEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ startsAt: pastIso(1) });
      expect(pastRes.status).toBe(400);
    });

    it('allows ADMIN to add seats and rejects invalid seat counts', async () => {
      const badRes = await request(app)
        .post(`/api/events/${targetEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badRes.status).toBe(400);

      const okRes = await request(app)
        .post(`/api/events/${targetEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.event.availableSeats).toBe(65);
    });

    it('prevents non-admin from deleting and allows ADMIN to soft-delete while handling nonexistent IDs', async () => {
      const userDel = await request(app)
        .delete(`/api/events/${targetEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDel.status).toBe(403);

      const adminDel = await request(app)
        .delete(`/api/events/${targetEventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDel.status).toBe(200);

      const deletedRecord = await prisma.event.findUnique({ where: { id: targetEventId } });
      expect(deletedRecord?.deletedAt).not.toBeNull();

      const notFoundDel = await request(app)
        .delete(`/api/events/${randomUUID()}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(notFoundDel.status).toBe(404);
    });
  });
});
