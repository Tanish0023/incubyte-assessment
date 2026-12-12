import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-jwt-secret-key-for-middleware-tests';
process.env.NODE_ENV = 'test';

import { authenticate, authorize } from '../../src/middleware/auth.js';
import { signToken } from '../../src/utils/jwt.js';

function createMockReq(headers: Record<string, string> = {}, user?: Request['user']): Request {
  return {
    headers,
    user,
  } as unknown as Request;
}

const mockRes = {} as Response;

describe('authenticate middleware', () => {
  it('attaches req.user and calls next() on valid Bearer token', () => {
    const token = signToken({ sub: 'user-1', role: 'USER' });
    const req = createMockReq({ authorization: `Bearer ${token}` });
    const next = vi.fn() as unknown as NextFunction;

    authenticate(req, mockRes, next);

    expect(req.user).toEqual({ id: 'user-1', role: 'USER' });
    expect(next).toHaveBeenCalledWith();
  });

  it('passes 401 error to next() when Authorization header is missing', () => {
    const req = createMockReq({});
    const next = vi.fn();

    authenticate(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, message: 'Authentication required' }),
    );
  });

  it('passes 401 error to next() when scheme is not Bearer', () => {
    const req = createMockReq({ authorization: 'Basic abc123' });
    const next = vi.fn();

    authenticate(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, message: 'Authentication required' }),
    );
  });

  it('passes 401 error to next() when token is invalid', () => {
    const req = createMockReq({ authorization: 'Bearer invalid.token.value' });
    const next = vi.fn();

    authenticate(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, message: 'Invalid or expired token' }),
    );
  });

  it('passes 401 error to next() when token is expired', () => {
    const expired = jwt.sign({ sub: 'user-1', role: 'USER' }, process.env.JWT_SECRET as string, {
      expiresIn: '-5s',
    });
    const req = createMockReq({ authorization: `Bearer ${expired}` });
    const next = vi.fn();

    authenticate(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, message: 'Invalid or expired token' }),
    );
  });
});

describe('authorize middleware', () => {
  it('calls next() when user has an allowed role', () => {
    const req = createMockReq({}, { id: 'admin-1', role: 'ADMIN' });
    const next = vi.fn();

    authorize('ADMIN')(req, mockRes, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('passes 403 error to next() when user role is not allowed', () => {
    const req = createMockReq({}, { id: 'user-1', role: 'USER' });
    const next = vi.fn();

    authorize('ADMIN')(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 403, message: 'Insufficient permissions' }),
    );
  });

  it('passes 401 error to next() when req.user is missing', () => {
    const req = createMockReq({});
    const next = vi.fn();

    authorize('ADMIN')(req, mockRes, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 401, message: 'Authentication required' }),
    );
  });
});
