import { useMemo, useState } from 'react';
import {
  CalendarSearch,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { EventCard } from '@/components/events/EventCard';
import { EventCardSkeleton } from '@/components/events/EventCardSkeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useDebounce } from '@/hooks/useDebounce';
import { useSearchEvents, useUpcomingEvents } from '@/hooks/useEvents';
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS } from '@/lib/formatters';
import type { EventCategory } from '@/types/api';

interface EventFilters {
  name: string;
  venue: string;
  category: EventCategory | '';
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
}

const initialFilters: EventFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const PAGE_LIMIT = 9;

export function EventsPage() {
  const [filters, setFilters] = useState<EventFilters>(initialFilters);
  const [page, setPage] = useState(1);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const debouncedName = useDebounce(filters.name.trim(), 350);
  const debouncedVenue = useDebounce(filters.venue.trim(), 350);
  const debouncedMinPrice = useDebounce(filters.minPrice.trim(), 350);
  const debouncedMaxPrice = useDebounce(filters.maxPrice.trim(), 350);

  const hasInvalidDateRange = Boolean(
    filters.startDate && filters.endDate && filters.startDate > filters.endDate,
  );
  const hasInvalidPriceRange = Boolean(
    debouncedMinPrice !== '' &&
    debouncedMaxPrice !== '' &&
    Number(debouncedMinPrice) > Number(debouncedMaxPrice),
  );

  const hasActiveFilters = Boolean(
    debouncedName ||
    debouncedVenue ||
    filters.category ||
    filters.startDate ||
    filters.endDate ||
    debouncedMinPrice !== '' ||
    debouncedMaxPrice !== '',
  );

  const searchParams = useMemo(
    () => ({
      name: debouncedName || undefined,
      venue: debouncedVenue || undefined,
      category: filters.category || undefined,
      startDate: filters.startDate
        ? new Date(`${filters.startDate}T00:00:00`).toISOString()
        : undefined,
      endDate: filters.endDate ? new Date(`${filters.endDate}T23:59:59`).toISOString() : undefined,
      minPrice: debouncedMinPrice !== '' ? debouncedMinPrice : undefined,
      maxPrice: debouncedMaxPrice !== '' ? debouncedMaxPrice : undefined,
      page,
      limit: PAGE_LIMIT,
    }),
    [
      debouncedName,
      debouncedVenue,
      filters.category,
      filters.startDate,
      filters.endDate,
      debouncedMinPrice,
      debouncedMaxPrice,
      page,
    ],
  );

  const listQuery = useUpcomingEvents(
    { page, limit: PAGE_LIMIT, sortOrder: 'asc' },
    !hasActiveFilters,
  );
  const searchQuery = useSearchEvents(
    searchParams,
    hasActiveFilters && !hasInvalidDateRange && !hasInvalidPriceRange,
  );

  const activeQuery = hasActiveFilters ? searchQuery : listQuery;
  const events = activeQuery.data?.events ?? [];
  const pagination = activeQuery.data?.pagination;

  const updateFilter = <K extends keyof EventFilters>(key: K, value: EventFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setPage(1);
  };

  const activeChips: Array<{ label: string; onClear: () => void }> = [];
  if (filters.name.trim()) {
    activeChips.push({ label: `Name: ${filters.name}`, onClear: () => updateFilter('name', '') });
  }
  if (filters.venue.trim()) {
    activeChips.push({
      label: `Venue: ${filters.venue}`,
      onClear: () => updateFilter('venue', ''),
    });
  }
  if (filters.category) {
    activeChips.push({
      label: `Category: ${EVENT_CATEGORY_LABELS[filters.category]}`,
      onClear: () => updateFilter('category', ''),
    });
  }
  if (filters.startDate) {
    activeChips.push({
      label: `From: ${filters.startDate}`,
      onClear: () => updateFilter('startDate', ''),
    });
  }
  if (filters.endDate) {
    activeChips.push({
      label: `To: ${filters.endDate}`,
      onClear: () => updateFilter('endDate', ''),
    });
  }
  if (filters.minPrice) {
    activeChips.push({
      label: `Min ₹${filters.minPrice}`,
      onClear: () => updateFilter('minPrice', ''),
    });
  }
  if (filters.maxPrice) {
    activeChips.push({
      label: `Max ₹${filters.maxPrice}`,
      onClear: () => updateFilter('maxPrice', ''),
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Upcoming Events</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Discover concerts, conferences, workshops, and live experiences.
          </p>
        </div>
        {pagination && (
          <p className="text-sm text-muted-foreground">
            {pagination.total} {pagination.total === 1 ? 'event' : 'events'} found
          </p>
        )}
      </div>

      <div className="rounded-xl border bg-card p-4 shadow-xs space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search by event name"
              placeholder="Search event name..."
              className="pl-9"
              value={filters.name}
              onChange={(e) => updateFilter('name', e.target.value)}
            />
          </div>

          <Input
            aria-label="Filter by venue"
            placeholder="Filter by venue..."
            value={filters.venue}
            onChange={(e) => updateFilter('venue', e.target.value)}
          />

          <Select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => updateFilter('category', e.target.value as EventCategory | '')}
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {EVENT_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setShowAdvanced((prev) => !prev)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>{showAdvanced ? 'Hide Filters' : 'Price & Dates'}</span>
            </Button>
            {activeChips.length > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div className="grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="startDate" className="text-xs text-muted-foreground">
                Start Date
              </Label>
              <Input
                id="startDate"
                type="date"
                value={filters.startDate}
                onChange={(e) => updateFilter('startDate', e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="endDate" className="text-xs text-muted-foreground">
                End Date
              </Label>
              <Input
                id="endDate"
                type="date"
                value={filters.endDate}
                onChange={(e) => updateFilter('endDate', e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="minPrice" className="text-xs text-muted-foreground">
                Min Price (₹)
              </Label>
              <Input
                id="minPrice"
                type="number"
                min="0"
                placeholder="0"
                value={filters.minPrice}
                onChange={(e) => updateFilter('minPrice', e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="maxPrice" className="text-xs text-muted-foreground">
                Max Price (₹)
              </Label>
              <Input
                id="maxPrice"
                type="number"
                min="0"
                placeholder="5000"
                value={filters.maxPrice}
                onChange={(e) => updateFilter('maxPrice', e.target.value)}
              />
            </div>
          </div>
        )}

        {(hasInvalidDateRange || hasInvalidPriceRange) && (
          <p role="alert" className="text-xs text-destructive">
            {hasInvalidDateRange
              ? 'Start date must be earlier than or equal to end date.'
              : 'Minimum price must be less than or equal to maximum price.'}
          </p>
        )}

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-muted-foreground">Active filters:</span>
            {activeChips.map((chip) => (
              <Badge key={chip.label} variant="secondary" className="gap-1 pr-1.5">
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onClear}
                  aria-label={`Remove ${chip.label}`}
                  className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      {activeQuery.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <EventCardSkeleton key={idx} />
          ))}
        </div>
      ) : activeQuery.isError ? (
        <ErrorState
          title="Could not load events"
          message={activeQuery.error.message}
          onRetry={() => activeQuery.refetch()}
        />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarSearch}
          title={hasActiveFilters ? 'No matching events' : 'No upcoming events'}
          description={
            hasActiveFilters
              ? 'Try adjusting or clearing your search filters to see more events.'
              : 'Check back soon for new upcoming events.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear all filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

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
        </>
      )}
    </section>
  );
}
