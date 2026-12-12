import jwt, { type SignOptions } from 'jsonwebtoken';
import type { UserRole } from '@prisma/client';
import { env, getJwtSecret } from '../config/env.js';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export function signToken(payload: { sub: string; role: UserRole }): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? env.jwtExpiresIn) as SignOptions['expiresIn'];
  return jwt.sign({ sub: payload.sub, role: payload.role }, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn,
  });
}

export function verifyToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
  });

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.sub !== 'string' ||
    (decoded.role !== 'USER' && decoded.role !== 'ADMIN')
  ) {
    throw new Error('Invalid token payload');
  }

  return decoded as AuthTokenPayload;
}
