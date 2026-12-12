import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useFormik } from 'formik';
import { AlertCircle, ArrowLeft, Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useBookTickets } from '@/hooks/useBookings';
import { useEventDetail } from '@/hooks/useEvents';
import { ApiError } from '@/lib/apiClient';
import { EVENT_CATEGORY_LABELS, formatEventDate, formatPrice } from '@/lib/formatters';
import { zodToFormikValidate } from '@/lib/zodFormik';
import { createBookingSchema, type BookingFormValues } from '@/schemas/booking';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const { data: event, isLoading, isError, error, refetch } = useEventDetail(id);
  const bookMutation = useBookTickets();
  const [bookingError, setBookingError] = useState<string | null>(null);

  const isStarted = useMemo(() => {
    if (!event) return false;
    return new Date(event.startsAt).getTime() <= Date.now();
  }, [event]);

  const isDeleted = Boolean(event?.deletedAt);
  const isSoldOut = Boolean(event && event.availableSeats <= 0);
  const canBook = Boolean(event && !isStarted && !isDeleted && !isSoldOut);

  const bookingSchema = useMemo(
    () => createBookingSchema(event?.availableSeats ?? 1),
    [event?.availableSeats],
  );

  const formik = useFormik<BookingFormValues>({
    initialValues: { tickets: 1 },
    enableReinitialize: true,
    validate: zodToFormikValidate(bookingSchema),
    onSubmit: async (values) => {
      if (!event) return;
      setBookingError(null);
      try {
        await bookMutation.mutateAsync({
          eventId: event.id,
          tickets: Number(values.tickets),
        });
        toast.success(`Successfully booked ${values.tickets} ticket(s) for ${event.name}!`);
        navigate('/my-bookings');
      } catch (err) {
        const message = err instanceof ApiError ? err.message : 'Failed to complete booking.';
        setBookingError(message);
        toast.error(message);
      }
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (isError || !event) {
    const isNotFound = error instanceof ApiError && error.statusCode === 404;
    return (
      <div className="space-y-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Events</span>
        </Link>
        <ErrorState
          title={isNotFound ? 'Event not found' : 'Unable to load event'}
          message={
            isNotFound
              ? 'This event does not exist or is no longer available.'
              : (error?.message ?? 'Something went wrong.')
          }
          onRetry={isNotFound ? undefined : () => refetch()}
        />
      </div>
    );
  }

  const totalPrice = Number(event.ticketPrice) * (Number(formik.values.tickets) || 0);

  return (
    <section className="space-y-6">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Events</span>
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{EVENT_CATEGORY_LABELS[event.category]}</Badge>
              <span className="text-xs font-mono text-muted-foreground">{event.eventCode}</span>
              {isStarted && <Badge variant="warning">Event Started</Badge>}
              {isSoldOut && !isStarted && <Badge variant="destructive">Sold Out</Badge>}
            </div>
            <CardTitle className="text-2xl sm:text-3xl">{event.name}</CardTitle>
            {event.description && (
              <CardDescription className="whitespace-pre-line text-sm leading-relaxed text-foreground/80">
                {event.description}
              </CardDescription>
            )}
          </CardHeader>

          <CardContent className="grid gap-4 border-t pt-6 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 h-5 w-5 text-primary" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">Date & Time</p>
                <p className="text-sm font-medium">{formatEventDate(event.startsAt)}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-primary" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">Venue</p>
                <p className="text-sm font-medium">{event.venue}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-5 w-5 text-primary" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">Availability</p>
                <p className="text-sm font-medium">
                  {event.availableSeats} {event.availableSeats === 1 ? 'seat' : 'seats'} remaining
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Ticket className="mt-0.5 h-5 w-5 text-primary" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">Ticket Price</p>
                <p className="text-sm font-semibold">{formatPrice(event.ticketPrice)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-lg">Book Tickets</CardTitle>
            <CardDescription>Instant confirmation with locked-in ticket pricing.</CardDescription>
          </CardHeader>

          {!canBook ? (
            <CardContent>
              <div className="rounded-md border bg-muted/50 p-4 text-sm text-muted-foreground">
                {isDeleted
                  ? 'This event has been removed.'
                  : isStarted
                    ? 'Booking is closed because this event has already started.'
                    : 'This event is currently sold out.'}
              </div>
            </CardContent>
          ) : !isAuthenticated ? (
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Sign in to your account to book tickets for this event.
              </p>
              <Link to="/login" state={{ from: location }}>
                <Button className="w-full">Sign in to Book</Button>
              </Link>
            </CardContent>
          ) : (
            <form onSubmit={formik.handleSubmit} noValidate>
              <CardContent className="space-y-4">
                {bookingError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{bookingError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="tickets">Number of Tickets</Label>
                  <Input
                    id="tickets"
                    name="tickets"
                    type="number"
                    min={1}
                    max={event.availableSeats}
                    value={formik.values.tickets}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    aria-invalid={Boolean(formik.touched.tickets && formik.errors.tickets)}
                  />
                  {formik.touched.tickets && formik.errors.tickets && (
                    <p className="text-xs text-destructive">{formik.errors.tickets}</p>
                  )}
                </div>

                <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Price per ticket</span>
                    <span>{formatPrice(event.ticketPrice)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-foreground">
                    <span>Total</span>
                    <span>{formatPrice(totalPrice)}</span>
                  </div>
                </div>
              </CardContent>

              <CardFooter>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={bookMutation.isPending || formik.isSubmitting}
                >
                  {bookMutation.isPending ? 'Booking...' : 'Confirm Booking'}
                </Button>
              </CardFooter>
            </form>
          )}
        </Card>
      </div>
    </section>
  );
}
