import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { setAuthToken } from '@/lib/apiClient';
import { AdminPage } from '@/pages/AdminPage';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import { authService } from '@/services/authService';
import { bookingService } from '@/services/bookingService';
import { eventService } from '@/services/eventService';
import type { Booking, Event } from '@/types/api';

vi.mock('@/services/authService', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    getMe: vi.fn(),
  },
}));

vi.mock('@/services/bookingService', () => ({
  bookingService: {
    bookTickets: vi.fn(),
    getMyBookings: vi.fn(),
    cancelBooking: vi.fn(),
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

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const sampleBooking: Booking = {
  id: 'b-1',
  userId: 'u-1',
  eventId: 'e-1',
  tickets: 2,
  ticketPrice: '500',
  totalPrice: '1000',
  status: 'CONFIRMED',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  event: {
    id: 'e-1',
    eventCode: 'EVT001',
    name: 'Indie Concert',
    venue: 'Mumbai',
    category: 'CONCERT',
    startsAt: new Date(Date.now() + 86400000 * 5).toISOString(),
    deletedAt: null,
  },
};

const sampleAdminEvent: Event = {
  id: 'e-1',
  eventCode: 'EVT001',
  name: 'Indie Concert',
  description: 'Live music',
  venue: 'Mumbai',
  category: 'CONCERT',
  startsAt: new Date(Date.now() + 86400000 * 5).toISOString(),
  ticketPrice: '500',
  availableSeats: 50,
  deletedAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('MyBookingsPage and AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAuthToken(null);
  });

  it('displays booking history and cancels a confirmed booking after confirmation', async () => {
    vi.mocked(bookingService.getMyBookings).mockResolvedValue({
      bookings: [sampleBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    vi.mocked(bookingService.cancelBooking).mockResolvedValue({
      ...sampleBooking,
      status: 'CANCELLED',
    });

    renderWithProviders(<MyBookingsPage />);

    expect(await screen.findByText('Indie Concert')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(bookingService.cancelBooking).toHaveBeenCalledWith('b-1');
    });
  });

  it('allows admin to open Create Event form, validate, and submit a new event', async () => {
    setAuthToken('admin-jwt');
    vi.mocked(authService.getMe).mockResolvedValue({
      id: 'a1',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'ADMIN',
      createdAt: new Date().toISOString(),
    });
    vi.mocked(eventService.listUpcoming).mockResolvedValue({
      events: [sampleAdminEvent],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(eventService.create).mockResolvedValue({
      ...sampleAdminEvent,
      id: 'e-2',
      eventCode: 'EVT002',
      name: 'Dev Summit',
    });

    renderWithProviders(<AdminPage />);

    expect(await screen.findByText('Indie Concert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Submit empty form to verify Zod validation
    const submitButtons = screen.getAllByRole('button', { name: /create event/i });
    fireEvent.click(submitButtons[submitButtons.length - 1]);
    expect(await screen.findByText(/event code is required/i)).toBeInTheDocument();

    // Fill valid values
    fireEvent.change(screen.getByLabelText(/event code/i), { target: { value: 'EVT002' } });
    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: 'Dev Summit' } });
    fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: 'Bangalore' } });
    fireEvent.change(screen.getByLabelText(/start date & time/i), {
      target: { value: '2028-06-15T10:00' },
    });
    fireEvent.change(screen.getByLabelText(/ticket price/i), { target: { value: '1200' } });
    fireEvent.change(screen.getByLabelText(/available seats/i), { target: { value: '100' } });

    fireEvent.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(eventService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'EVT002',
          name: 'Dev Summit',
          venue: 'Bangalore',
          ticketPrice: 1200,
          availableSeats: 100,
        }),
      );
    });
  });
});
