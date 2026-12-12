import { useState } from 'react';
import { CalendarDays, Pencil, Plus, PlusCircle, Trash2, Users } from 'lucide-react';
import { AddSeatsDialog } from '@/components/admin/AddSeatsDialog';
import { EventFormDialog } from '@/components/admin/EventFormDialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/contexts/ToastContext';
import { useDeleteEvent, useUpcomingEvents } from '@/hooks/useEvents';
import { ApiError } from '@/lib/apiClient';
import { EVENT_CATEGORY_LABELS, formatEventDate, formatPrice } from '@/lib/formatters';
import type { Event } from '@/types/api';

export function AdminPage() {
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<Event | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<Event | null>(null);

  const toast = useToast();
  const { data, isLoading, isError, error, refetch } = useUpcomingEvents({
    page,
    limit: 20,
    sortOrder: 'asc',
  });
  const deleteMutation = useDeleteEvent();

  const events = data?.events ?? [];
  const pagination = data?.pagination;
  const totalSeatsOnPage = events.reduce((sum, ev) => sum + ev.availableSeats, 0);

  const openCreate = () => {
    setEditingEvent(null);
    setFormOpen(true);
  };

  const openEdit = (event: Event) => {
    setEditingEvent(event);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingEvent) return;
    try {
      await deleteMutation.mutateAsync(deletingEvent.id);
      toast.success(`Deleted event "${deletingEvent.name}".`);
      setDeletingEvent(null);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Failed to delete event.';
      toast.error(message);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create, update, and manage upcoming events and seat capacity.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>Create Event</span>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Upcoming Events
            </CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{pagination?.total ?? 0}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Available Seats (Listed)
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalSeatsOnPage}</p>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Could not load events"
          message={error.message}
          onRetry={() => refetch()}
        />
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events"
          description="Create your first event to start accepting ticket bookings."
          action={<Button onClick={openCreate}>Create Event</Button>}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Venue & Date</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Seats</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{event.name}</div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {event.eventCode}
                        </span>
                        <Badge variant="secondary">{EVENT_CATEGORY_LABELS[event.category]}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <div className="text-foreground">{event.venue}</div>
                      <div className="text-xs">{formatEventDate(event.startsAt)}</div>
                    </td>
                    <td className="px-4 py-3 font-medium">{formatPrice(event.ticketPrice)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={event.availableSeats > 0 ? 'outline' : 'destructive'}>
                        {event.availableSeats}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSeatsEvent(event)}
                          title="Add seats"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Seats</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(event)}
                          title="Edit event"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Edit</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setDeletingEvent(event)}
                          title="Delete event"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Delete</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
              <span className="text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <EventFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingEvent={editingEvent}
      />

      <AddSeatsDialog event={seatsEvent} onClose={() => setSeatsEvent(null)} />

      <ConfirmDialog
        open={Boolean(deletingEvent)}
        onClose={() => setDeletingEvent(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleteMutation.isPending}
        title="Delete Event"
        description={
          deletingEvent
            ? `Are you sure you want to delete "${deletingEvent.name}"? Existing booking history will be preserved.`
            : ''
        }
        confirmLabel="Delete Event"
      />
    </section>
  );
}
