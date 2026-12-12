import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { setAuthToken } from '@/lib/apiClient';
import { queryClient } from '@/lib/queryClient';
import { authService } from '@/services/authService';
import { eventService } from '@/services/eventService';

vi.mock('@/services/authService', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    getMe: vi.fn(),
  },
}));

vi.mock('@/services/eventService', () => ({
  eventService: {
    listUpcoming: vi.fn(),
    search: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
  },
}));

describe('App routing & route guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
    setAuthToken(null);
    vi.mocked(eventService.listUpcoming).mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
    });
  });

  it('redirects / to /events and renders Upcoming Events', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(screen.getByText('EventPass')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /my-bookings to /login', async () => {
    window.history.pushState({}, '', '/my-bookings');
    render(<App />);

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('blocks non-admin users from /admin with Access Denied', async () => {
    setAuthToken('user-jwt');
    vi.mocked(authService.getMe).mockResolvedValue({
      id: 'u1',
      name: 'Regular User',
      email: 'user@example.com',
      role: 'USER',
      createdAt: new Date().toISOString(),
    });

    window.history.pushState({}, '', '/admin');
    render(<App />);

    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
  });

  it('allows ADMIN users to access /admin and redirects authenticated users away from /login', async () => {
    setAuthToken('admin-jwt');
    vi.mocked(authService.getMe).mockResolvedValue({
      id: 'a1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'ADMIN',
      createdAt: new Date().toISOString(),
    });

    window.history.pushState({}, '', '/admin');
    const { unmount } = render(<App />);

    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
    unmount();

    window.history.pushState({}, '', '/login');
    render(<App />);
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });
});
