import { apiClient } from '@/lib/apiClient';
import type { ApiSuccessResponse, AuthResponseData, User } from '@/types/api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponseData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/api/auth/login',
      payload,
    );
    return res.data;
  },

  async register(payload: RegisterPayload): Promise<AuthResponseData> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/api/auth/register',
      payload,
    );
    return res.data;
  },

  async getMe(): Promise<User> {
    const res = await apiClient.get<ApiSuccessResponse<{ user: User }>>('/api/auth/me');
    return res.data.user;
  },
};
