import { useState } from 'react';
import { useFormik } from 'formik';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/contexts/ToastContext';
import { useCreateEvent, useUpdateEvent } from '@/hooks/useEvents';
import { ApiError } from '@/lib/apiClient';
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS, toDateTimeLocalValue } from '@/lib/formatters';
import { zodToFormikValidate } from '@/lib/zodFormik';
import { eventFormSchema, type EventFormValues } from '@/schemas/event';
import type { Event } from '@/types/api';

interface EventFormDialogProps {
  open: boolean;
  onClose: () => void;
  editingEvent: Event | null;
}

export function EventFormDialog({ open, onClose, editingEvent }: EventFormDialogProps) {
  const toast = useToast();
  const createMutation = useCreateEvent();
  const updateMutation = useUpdateEvent();
  const [serverError, setServerError] = useState<string | null>(null);

  const isEditing = Boolean(editingEvent);

  const formik = useFormik<EventFormValues>({
    enableReinitialize: true,
    initialValues: editingEvent
      ? {
          eventCode: editingEvent.eventCode,
          name: editingEvent.name,
          description: editingEvent.description ?? '',
          venue: editingEvent.venue,
          category: editingEvent.category,
          startsAt: toDateTimeLocalValue(editingEvent.startsAt),
          ticketPrice: editingEvent.ticketPrice,
          availableSeats: editingEvent.availableSeats,
        }
      : {
          eventCode: '',
          name: '',
          description: '',
          venue: '',
          category: 'CONFERENCE',
          startsAt: '',
          ticketPrice: '',
          availableSeats: '',
        },
    validate: zodToFormikValidate(eventFormSchema),
    onSubmit: async (values, helpers) => {
      setServerError(null);
      const payload = {
        eventCode: values.eventCode.trim(),
        name: values.name.trim(),
        description: values.description.trim() || null,
        venue: values.venue.trim(),
        category: values.category,
        startsAt: new Date(values.startsAt).toISOString(),
        ticketPrice: Number(values.ticketPrice),
        availableSeats: Number(values.availableSeats),
      };

      try {
        if (editingEvent) {
          await updateMutation.mutateAsync({ id: editingEvent.id, payload });
          toast.success(`Updated event "${payload.name}".`);
        } else {
          await createMutation.mutateAsync(payload);
          toast.success(`Created event "${payload.name}".`);
        }
        onClose();
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.errors) {
            for (const [field, messages] of Object.entries(err.errors)) {
              if (messages[0]) {
                helpers.setFieldError(field, messages[0]);
              }
            }
          }
          if (err.statusCode === 409) {
            helpers.setFieldError('eventCode', err.message);
          }
          setServerError(err.message);
        } else {
          setServerError('Failed to save event. Please try again.');
        }
      }
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Event' : 'Create Event'}
      description={
        isEditing
          ? 'Update event details. All dates must remain in the future.'
          : 'Fill in the details to publish a new upcoming event.'
      }
      className="max-w-xl"
    >
      <form onSubmit={formik.handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="eventCode">Event Code</Label>
            <Input
              id="eventCode"
              name="eventCode"
              placeholder="EVT001"
              value={formik.values.eventCode}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.eventCode && formik.errors.eventCode && (
              <p className="text-xs text-destructive">{formik.errors.eventCode}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="category">Category</Label>
            <Select
              id="category"
              name="category"
              value={formik.values.category}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            >
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {EVENT_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </Select>
            {formik.touched.category && formik.errors.category && (
              <p className="text-xs text-destructive">{formik.errors.category}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="name">Event Name</Label>
          <Input
            id="name"
            name="name"
            placeholder="Tech Conference 2027"
            value={formik.values.name}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
          />
          {formik.touched.name && formik.errors.name && (
            <p className="text-xs text-destructive">{formik.errors.name}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Description (Optional)</Label>
          <Textarea
            id="description"
            name="description"
            placeholder="Describe the event..."
            value={formik.values.description}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
          />
          {formik.touched.description && formik.errors.description && (
            <p className="text-xs text-destructive">{formik.errors.description}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="venue">Venue</Label>
            <Input
              id="venue"
              name="venue"
              placeholder="Delhi Convention Center"
              value={formik.values.venue}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.venue && formik.errors.venue && (
              <p className="text-xs text-destructive">{formik.errors.venue}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="startsAt">Start Date & Time</Label>
            <Input
              id="startsAt"
              name="startsAt"
              type="datetime-local"
              value={formik.values.startsAt}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.startsAt && formik.errors.startsAt && (
              <p className="text-xs text-destructive">{formik.errors.startsAt}</p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ticketPrice">Ticket Price (₹)</Label>
            <Input
              id="ticketPrice"
              name="ticketPrice"
              type="number"
              min="0"
              step="0.01"
              placeholder="1500"
              value={formik.values.ticketPrice}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.ticketPrice && formik.errors.ticketPrice && (
              <p className="text-xs text-destructive">{formik.errors.ticketPrice}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="availableSeats">Available Seats</Label>
            <Input
              id="availableSeats"
              name="availableSeats"
              type="number"
              min="0"
              step="1"
              placeholder="200"
              value={formik.values.availableSeats}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.availableSeats && formik.errors.availableSeats && (
              <p className="text-xs text-destructive">{formik.errors.availableSeats}</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Event'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
