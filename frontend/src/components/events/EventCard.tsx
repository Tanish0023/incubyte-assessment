import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { EVENT_CATEGORY_LABELS, formatEventDate, formatPrice } from '@/lib/formatters';
import type { Event } from '@/types/api';

interface EventCardProps {
  event: Event;
}

export function EventCard({ event }: EventCardProps) {
  const isSoldOut = event.availableSeats <= 0;

  return (
    <Card className="flex flex-col justify-between transition-shadow hover:shadow-md">
      <CardHeader className="space-y-2 pb-3">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary">{EVENT_CATEGORY_LABELS[event.category]}</Badge>
          <span className="text-xs font-mono text-muted-foreground">{event.eventCode}</span>
        </div>
        <CardTitle className="line-clamp-2 text-lg leading-snug">{event.name}</CardTitle>
      </CardHeader>

      <CardContent className="space-y-2 pb-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 shrink-0 text-primary/80" />
          <span>{formatEventDate(event.startsAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-primary/80" />
          <span className="truncate">{event.venue}</span>
        </div>
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 shrink-0 text-primary/80" />
          <span className={isSoldOut ? 'font-medium text-destructive' : ''}>
            {isSoldOut ? 'Sold out' : `${event.availableSeats} seats available`}
          </span>
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t pt-4">
        <div>
          <p className="text-xs text-muted-foreground">Ticket price</p>
          <p className="text-base font-semibold text-foreground">
            {formatPrice(event.ticketPrice)}
          </p>
        </div>
        <Link to={`/events/${event.id}`}>
          <Button size="sm" variant={isSoldOut ? 'outline' : 'default'}>
            {isSoldOut ? 'View Details' : 'Book Tickets'}
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}
