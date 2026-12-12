export type UserRole = 'USER' | 'ADMIN';

export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'WORKSHOP' | 'OTHER';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  deletedAt: string | null;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPrice: string;
  totalPrice: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
  event: BookingEventSummary;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  status: 'success';
  data: T;
  message?: string;
}

export interface AuthResponseData {
  token: string;
  user: User;
}

export interface EventsListResponseData {
  events: Event[];
  pagination: PaginationMeta;
}

export interface BookingsListResponseData {
  bookings: Booking[];
  pagination: PaginationMeta;
}
