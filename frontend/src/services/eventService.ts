import { apiClient } from '@/lib/apiClient';
import type { ApiSuccessResponse, Event, EventCategory, EventsListResponseData } from '@/types/api';

export interface ListEventsParams {
  page?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc';
}

export interface SearchEventsParams {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  startDate?: string;
  endDate?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
  page?: number;
  limit?: number;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  description?: string | null;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  availableSeats: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

function buildQueryString(params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export const eventService = {
  async listUpcoming(params: ListEventsParams = {}): Promise<EventsListResponseData> {
    const qs = buildQueryString({
      page: params.page,
      limit: params.limit,
      sortOrder: params.sortOrder,
    });
    const res = await apiClient.get<ApiSuccessResponse<EventsListResponseData>>(`/api/events${qs}`);
    return res.data;
  },

  async search(params: SearchEventsParams): Promise<EventsListResponseData> {
    const qs = buildQueryString({
      name: params.name,
      venue: params.venue,
      category: params.category || undefined,
      startDate: params.startDate,
      endDate: params.endDate,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      page: params.page,
      limit: params.limit,
    });
    const res = await apiClient.get<ApiSuccessResponse<EventsListResponseData>>(
      `/api/events/search${qs}`,
    );
    return res.data;
  },

  async getById(id: string): Promise<Event> {
    const res = await apiClient.get<ApiSuccessResponse<{ event: Event }>>(`/api/events/${id}`);
    return res.data.event;
  },

  async create(payload: CreateEventPayload): Promise<Event> {
    const res = await apiClient.post<ApiSuccessResponse<{ event: Event }>>('/api/events', payload);
    return res.data.event;
  },

  async update(id: string, payload: UpdateEventPayload): Promise<Event> {
    const res = await apiClient.put<ApiSuccessResponse<{ event: Event }>>(
      `/api/events/${id}`,
      payload,
    );
    return res.data.event;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/api/events/${id}`);
  },

  async addSeats(id: string, seats: number): Promise<Event> {
    const res = await apiClient.post<ApiSuccessResponse<{ event: Event }>>(
      `/api/events/${id}/add-seats`,
      { seats },
    );
    return res.data.event;
  },
};
