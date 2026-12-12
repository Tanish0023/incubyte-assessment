import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronLeft, ChevronRight, MapPin, Ticket } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/contexts/ToastContext';
import { useCancelBooking, useMyBookings } from '@/hooks/useBookings';
import { ApiError } from '@/lib/apiClient';
import { formatEventDate, formatPrice, formatShortDate } from '@/lib/formatters';
import type { Booking } from '@/types/api';

export function MyBookingsPage() {
  const [page, setPage] = useState(1);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);
  const toast = useToast();

  const { data, isLoading, isError, error, refetch } = useMyBookings(page, 10);
  const cancelMutation = useCancelBooking();

  const bookings = data?.bookings ?? [];
  const pagination = data?.pagination;

  const handleConfirmCancel = async () => {
    if (!bookingToCancel) return;
    try {
      await cancelMutation.mutateAsync(bookingToCancel.id);
      toast.success(`Booking for "${bookingToCancel.event.name}" has been cancelled.`);
      setBookingToCancel(null);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Failed to cancel booking.';
      toast.error(message);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My Bookings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View your ticket reservations and manage cancellations.
          </p>
        </div>
        {pagination && (
          <p className="text-sm text-muted-foreground">
            {pagination.total} {pagination.total === 1 ? 'booking' : 'bookings'}
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Could not load bookings"
          message={error.message}
          onRetry={() => refetch()}
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No bookings yet"
          description="You haven't booked any event tickets yet. Browse upcoming events to get started."
          action={
            <Link to="/events">
              <Button>Explore Events</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === 'CONFIRMED';
            const hasStarted = new Date(booking.event.startsAt).getTime() <= Date.now();
            const canCancel = isConfirmed && !hasStarted;

            return (
              <Card key={booking.id}>
                <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg">{booking.event.name}</CardTitle>
                      <Badge variant={isConfirmed ? 'success' : 'secondary'}>
                        {booking.status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {booking.event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatEventDate(booking.event.startsAt)}
                      </span>
                    </div>
                  </div>

                  {canCancel && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setBookingToCancel(booking)}
                    >
                      Cancel Booking
                    </Button>
                  )}
                </CardHeader>

                <CardContent className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Tickets</p>
                    <p className="font-medium">{booking.tickets}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Price per ticket</p>
                    <p className="font-medium">{formatPrice(booking.ticketPrice)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total paid</p>
                    <p className="font-semibold text-foreground">
                      {formatPrice(booking.totalPrice)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Booked on</p>
                    <p className="font-medium">{formatShortDate(booking.createdAt)}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t pt-4">
              <p className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(bookingToCancel)}
        onClose={() => setBookingToCancel(null)}
        onConfirm={handleConfirmCancel}
        isLoading={cancelMutation.isPending}
        title="Cancel Booking"
        description={
          bookingToCancel
            ? `Are you sure you want to cancel your ${bookingToCancel.tickets} ticket(s) for "${bookingToCancel.event.name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
      />
    </section>
  );
}
