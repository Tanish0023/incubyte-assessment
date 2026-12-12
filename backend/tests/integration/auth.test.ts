import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import express from 'express';

process.env.JWT_SECRET = 'test-jwt-secret-key-for-integration-tests';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'USER' | 'ADMIN';
  createdAt: Date;
  updatedAt: Date;
}

const mockUsers = new Map<string, StoredUser>();

vi.mock('../../src/db/prisma.js', () => {
  function pickFields(user: StoredUser, select?: Record<string, boolean>) {
    if (!select) return { ...user };
    const picked: Record<string, unknown> = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (enabled && key in user) {
        picked[key] = user[key as keyof StoredUser];
      }
    }
    return picked;
  }

  return {
    prisma: {
      user: {
        findUnique: vi.fn(
          async ({
            where,
            select,
          }: {
            where: { id?: string; email?: string };
            select?: Record<string, boolean>;
          }) => {
            let found: StoredUser | undefined;
            if (where.id) {
              found = mockUsers.get(where.id);
            } else if (where.email) {
              for (const user of mockUsers.values()) {
                if (user.email === where.email) {
                  found = user;
                  break;
                }
              }
            }
            return found ? pickFields(found, select) : null;
          },
        ),
        create: vi.fn(
          async ({
            data,
            select,
          }: {
            data: { name: string; email: string; passwordHash: string; role?: 'USER' | 'ADMIN' };
            select?: Record<string, boolean>;
          }) => {
            for (const existing of mockUsers.values()) {
              if (existing.email === data.email) {
                const err = new Error('Unique constraint failed') as Error & { code: string };
                err.code = 'P2002';
                throw err;
              }
            }
            const now = new Date();
            const created: StoredUser = {
              id: randomUUID(),
              name: data.name,
              email: data.email,
              passwordHash: data.passwordHash,
              role: data.role ?? 'USER',
              createdAt: now,
              updatedAt: now,
            };
            mockUsers.set(created.id, created);
            return pickFields(created, select);
          },
        ),
      },
    },
  };
});

import app from '../../src/app.js';
import { authenticate, authorize } from '../../src/middleware/auth.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { signToken } from '../../src/utils/jwt.js';

describe('Auth API Integration', () => {
  beforeEach(() => {
    mockUsers.clear();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new USER, returns 201 with token, and never exposes passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Jane Doe',
        email: 'Jane@Example.com',
        password: 'Password123',
      });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(typeof res.body.data.token).toBe('string');
      expect(res.body.data.user).toMatchObject({
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'USER',
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('forces role to USER even if ADMIN is sent in request body', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123',
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('USER');
    });

    it('returns 400 on validation failures', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: 'weak',
      });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
      expect(res.body.message).toBe('Validation failed');
      expect(res.body.errors).toBeDefined();
    });

    it('returns 400 when required registration fields are missing', async () => {
      const res = await request(app).post('/api/auth/register').send({});

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
      expect(res.body.message).toBe('Validation failed');
      expect(res.body.errors).toHaveProperty('name');
      expect(res.body.errors).toHaveProperty('email');
      expect(res.body.errors).toHaveProperty('password');
    });

    it('returns 409 on duplicate email (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'Password123',
      });

      const dupRes = await request(app).post('/api/auth/register').send({
        name: 'Jane Two',
        email: 'JANE@example.com',
        password: 'Password123',
      });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body).toEqual({
        status: 'error',
        message: 'An account with this email already exists',
      });
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'Password123',
      });
    });

    it('returns 200 with token and user on valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'JANE@example.com',
        password: 'Password123',
      });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(typeof res.body.data.token).toBe('string');
      expect(res.body.data.user.email).toBe('jane@example.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('returns 400 on invalid payload', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: '',
      });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
    });

    it('returns 400 when login credentials are missing', async () => {
      const res = await request(app).post('/api/auth/login').send({});

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
      expect(res.body.message).toBe('Validation failed');
      expect(res.body.errors).toHaveProperty('email');
      expect(res.body.errors).toHaveProperty('password');
    });

    it('returns generic 401 for wrong password and unknown email', async () => {
      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'jane@example.com',
        password: 'WrongPassword1',
      });
      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123',
      });

      expect(wrongPass.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body.message).toBe('Invalid email or password');
      expect(unknownEmail.body.message).toBe('Invalid email or password');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 200 and user profile for valid token', async () => {
      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'Password123',
      });
      const token = regRes.body.data.token as string;

      const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.status).toBe('success');
      expect(meRes.body.data.user).toMatchObject({
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'USER',
      });
      expect(meRes.body.data.user.passwordHash).toBeUndefined();
    });

    it('returns 401 when token is missing, invalid, or expired', async () => {
      const missingRes = await request(app).get('/api/auth/me');
      expect(missingRes.status).toBe(401);

      const invalidRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer bad.token.here');
      expect(invalidRes.status).toBe(401);

      const expiredToken = jwt.sign(
        { sub: randomUUID(), role: 'USER' },
        process.env.JWT_SECRET as string,
        { expiresIn: '-10s' },
      );
      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });
  });

  describe('Role authorization integration', () => {
    it('returns 403 for USER and 200 for ADMIN on admin-protected route', async () => {
      const testApp = express();
      testApp.get('/admin-only', authenticate, authorize('ADMIN'), (_req, res) => {
        res.status(200).json({ status: 'success' });
      });
      testApp.use(errorHandler);

      const userToken = signToken({ sub: randomUUID(), role: 'USER' });
      const adminToken = signToken({ sub: randomUUID(), role: 'ADMIN' });

      const userRes = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);
      const adminRes = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(userRes.status).toBe(403);
      expect(adminRes.status).toBe(200);
    });
  });
});
