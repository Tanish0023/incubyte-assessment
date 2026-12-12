import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  eventService,
  type CreateEventPayload,
  type ListEventsParams,
  type SearchEventsParams,
  type UpdateEventPayload,
} from '@/services/eventService';

export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  list: (params: ListEventsParams) => [...eventKeys.lists(), params] as const,
  searches: () => [...eventKeys.all, 'search'] as const,
  search: (params: SearchEventsParams) => [...eventKeys.searches(), params] as const,
  details: () => [...eventKeys.all, 'detail'] as const,
  detail: (id: string) => [...eventKeys.details(), id] as const,
};

export function useUpcomingEvents(params: ListEventsParams = {}, enabled = true) {
  return useQuery({
    queryKey: eventKeys.list(params),
    queryFn: () => eventService.listUpcoming(params),
    enabled,
  });
}

export function useSearchEvents(params: SearchEventsParams, enabled = true) {
  return useQuery({
    queryKey: eventKeys.search(params),
    queryFn: () => eventService.search(params),
    enabled,
  });
}

export function useEventDetail(id: string | undefined) {
  return useQuery({
    queryKey: eventKeys.detail(id ?? ''),
    queryFn: () => eventService.getById(id!),
    enabled: Boolean(id),
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEventPayload) => eventService.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}

export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateEventPayload }) =>
      eventService.update(id, payload),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: eventKeys.all });
      qc.invalidateQueries({ queryKey: eventKeys.detail(variables.id) });
    },
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => eventService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}

export function useAddSeats() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => eventService.addSeats(id, seats),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: eventKeys.all });
      qc.invalidateQueries({ queryKey: eventKeys.detail(variables.id) });
    },
  });
}
