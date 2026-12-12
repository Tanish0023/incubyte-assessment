import { describe, expect, it, vi, beforeEach } from 'vitest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';

process.env.JWT_SECRET = 'test-jwt-secret-key-for-unit-tests';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

import { authService } from '../../src/modules/auth/auth.service.js';
import { authRepository } from '../../src/modules/auth/auth.repository.js';
import { signToken, verifyToken } from '../../src/utils/jwt.js';

vi.mock('../../src/modules/auth/auth.repository.js', () => ({
  authRepository: {
    findByEmailForAuth: vi.fn(),
    findPublicByEmail: vi.fn(),
    findPublicById: vi.fn(),
    createUser: vi.fn(),
  },
}));

describe('JWT utilities', () => {
  it('signs a token containing sub and role and verifies it', () => {
    const token = signToken({ sub: 'user-123', role: 'USER' });
    const payload = verifyToken(token);

    expect(payload.sub).toBe('user-123');
    expect(payload.role).toBe('USER');
    expect(typeof payload.exp).toBe('number');
  });

  it('rejects a tampered token', () => {
    const token = signToken({ sub: 'user-123', role: 'USER' });
    const tampered = `${token.slice(0, -4)}xxxx`;

    expect(() => verifyToken(tampered)).toThrow();
  });

  it('rejects an expired token', () => {
    const expiredToken = jwt.sign(
      { sub: 'user-123', role: 'USER' },
      process.env.JWT_SECRET as string,
      { expiresIn: '-10s' },
    );

    expect(() => verifyToken(expiredToken)).toThrow();
  });

  it('fails safely when JWT_SECRET is missing', () => {
    const previousSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = '';
    try {
      expect(() => signToken({ sub: 'user-123', role: 'USER' })).toThrow(
        'JWT_SECRET environment variable is not configured',
      );
    } finally {
      process.env.JWT_SECRET = previousSecret;
    }
  });
});

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('register', () => {
    it('normalizes email, hashes password with bcrypt, forces USER role, and omits passwordHash', async () => {
      vi.mocked(authRepository.findPublicByEmail).mockResolvedValue(null);
      vi.mocked(authRepository.createUser).mockImplementation(async (data) => ({
        id: 'uuid-1',
        name: data.name,
        email: data.email,
        role: 'USER',
        createdAt: new Date('2026-12-12T00:00:00.000Z'),
      }));

      const result = await authService.register({
        name: 'Jane Doe',
        email: '  Jane.Doe@Example.COM ',
        password: 'Password123',
      });

      expect(authRepository.findPublicByEmail).toHaveBeenCalledWith('jane.doe@example.com');
      expect(authRepository.createUser).toHaveBeenCalledTimes(1);

      const createArg = vi.mocked(authRepository.createUser).mock.calls[0][0];
      expect(createArg.email).toBe('jane.doe@example.com');
      expect(createArg.passwordHash).not.toBe('Password123');
      expect(await bcrypt.compare('Password123', createArg.passwordHash)).toBe(true);

      expect(result.user.role).toBe('USER');
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(verifyToken(result.token)).toMatchObject({ sub: 'uuid-1', role: 'USER' });
    });

    it('throws 409 conflict when email is already registered', async () => {
      vi.mocked(authRepository.findPublicByEmail).mockResolvedValue({
        id: 'uuid-existing',
        name: 'Existing',
        email: 'jane@example.com',
        role: 'USER',
        createdAt: new Date(),
      });

      await expect(
        authService.register({
          name: 'Jane',
          email: 'jane@example.com',
          password: 'Password123',
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        message: 'An account with this email already exists',
      });
    });
  });

  describe('login', () => {
    it('returns token and public user on valid credentials', async () => {
      const passwordHash = await bcrypt.hash('Password123', 4);
      vi.mocked(authRepository.findByEmailForAuth).mockResolvedValue({
        id: 'uuid-1',
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'USER',
        passwordHash,
        createdAt: new Date('2026-12-12T00:00:00.000Z'),
      });

      const result = await authService.login({
        email: 'JANE@example.com',
        password: 'Password123',
      });

      expect(authRepository.findByEmailForAuth).toHaveBeenCalledWith('jane@example.com');
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.email).toBe('jane@example.com');
      expect(verifyToken(result.token)).toMatchObject({ sub: 'uuid-1', role: 'USER' });
    });

    it('throws generic 401 when email does not exist', async () => {
      vi.mocked(authRepository.findByEmailForAuth).mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'missing@example.com',
          password: 'Password123',
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        message: 'Invalid email or password',
      });
    });

    it('throws the same generic 401 when password is incorrect', async () => {
      const passwordHash = await bcrypt.hash('CorrectPassword1', 4);
      vi.mocked(authRepository.findByEmailForAuth).mockResolvedValue({
        id: 'uuid-1',
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'USER',
        passwordHash,
        createdAt: new Date(),
      });

      await expect(
        authService.login({
          email: 'jane@example.com',
          password: 'WrongPassword1',
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        message: 'Invalid email or password',
      });
    });
  });
});
