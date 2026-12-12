import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { setAuthToken } from '@/lib/apiClient';
import { EventDetailPage } from '@/pages/EventDetailPage';
import { EventsPage } from '@/pages/EventsPage';
import { authService } from '@/services/authService';
import { bookingService } from '@/services/bookingService';
import { eventService } from '@/services/eventService';
import type { Event } from '@/types/api';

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

vi.mock('@/services/bookingService', () => ({
  bookingService: {
    bookTickets: vi.fn(),
    getMyBookings: vi.fn(),
    cancelBooking: vi.fn(),
  },
}));

const sampleEvent: Event = {
  id: '11111111-1111-1111-1111-111111111111',
  eventCode: 'EVT001',
  name: 'Tech Conference 2027',
  description: 'Annual tech summit',
  venue: 'Delhi',
  category: 'CONFERENCE',
  startsAt: new Date(Date.now() + 86400000 * 10).toISOString(),
  ticketPrice: '1500',
  availableSeats: 5,
  deletedAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function renderPage(initialPath: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/my-bookings" element={<h1>My Bookings Page</h1>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('EventsPage and EventDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAuthToken(null);
  });

  it('lists upcoming events and triggers search when category filter changes', async () => {
    vi.mocked(eventService.listUpcoming).mockResolvedValue({
      events: [sampleEvent],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });
    vi.mocked(eventService.search).mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
    });

    renderPage('/events');

    expect(await screen.findByText('Tech Conference 2027')).toBeInTheDocument();
    expect(screen.getByText('5 seats available')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/filter by category/i), {
      target: { value: 'CONCERT' },
    });

    await waitFor(() => {
      expect(eventService.search).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'CONCERT' }),
      );
    });
    expect(await screen.findByText(/no matching events/i)).toBeInTheDocument();
  });

  it('validates ticket quantity, calculates total price, and submits booking', async () => {
    setAuthToken('user-jwt');
    vi.mocked(authService.getMe).mockResolvedValue({
      id: 'u1',
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'USER',
      createdAt: new Date().toISOString(),
    });
    vi.mocked(eventService.getById).mockResolvedValue(sampleEvent);
    vi.mocked(bookingService.bookTickets).mockResolvedValue({
      id: 'b1',
      userId: 'u1',
      eventId: sampleEvent.id,
      tickets: 2,
      ticketPrice: '1500',
      totalPrice: '3000',
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      event: {
        id: sampleEvent.id,
        eventCode: sampleEvent.eventCode,
        name: sampleEvent.name,
        venue: sampleEvent.venue,
        category: sampleEvent.category,
        startsAt: sampleEvent.startsAt,
        deletedAt: null,
      },
    });

    renderPage(`/events/${sampleEvent.id}`);

    expect(
      await screen.findByRole('heading', { name: 'Tech Conference 2027' }),
    ).toBeInTheDocument();

    const input = screen.getByLabelText(/number of tickets/i);
    fireEvent.change(input, { target: { value: '10' } });
    fireEvent.blur(input);
    expect(await screen.findByText(/only 5 seats available/i)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '2' } });
    expect(screen.getByText('₹3,000')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookingService.bookTickets).toHaveBeenCalledWith(sampleEvent.id, 2);
      expect(screen.getByRole('heading', { name: /my bookings page/i })).toBeInTheDocument();
    });
  });
});
