import bcrypt from 'bcrypt';
import { HttpError } from '../../utils/errors.js';
import { signToken } from '../../utils/jwt.js';
import { authRepository, type PublicUser } from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

function getSaltRounds(): number {
  return process.env.NODE_ENV === 'test' ? 4 : 12;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const existing = await authRepository.findPublicByEmail(email);

    if (existing) {
      throw new HttpError(409, 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, getSaltRounds());

    // Public registration always creates USER accounts to prevent privilege escalation.
    const user = await authRepository.createUser({
      name: input.name.trim(),
      email,
      passwordHash,
      role: 'USER',
    });

    const token = signToken({ sub: user.id, role: user.role });
    return { token, user };
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const record = await authRepository.findByEmailForAuth(email);

    if (!record) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const isValid = await bcrypt.compare(input.password, record.passwordHash);
    if (!isValid) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const user: PublicUser = {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
      createdAt: record.createdAt,
    };

    const token = signToken({ sub: user.id, role: user.role });
    return { token, user };
  },

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await authRepository.findPublicById(userId);
    if (!user) {
      throw new HttpError(401, 'Authentication required');
    }
    return user;
  },
};
