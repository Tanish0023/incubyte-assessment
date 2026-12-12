import { useState } from 'react';
import { useFormik } from 'formik';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/contexts/ToastContext';
import { useAddSeats } from '@/hooks/useEvents';
import { ApiError } from '@/lib/apiClient';
import { zodToFormikValidate } from '@/lib/zodFormik';
import { addSeatsFormSchema, type AddSeatsFormValues } from '@/schemas/event';
import type { Event } from '@/types/api';

interface AddSeatsDialogProps {
  event: Event | null;
  onClose: () => void;
}

export function AddSeatsDialog({ event, onClose }: AddSeatsDialogProps) {
  const toast = useToast();
  const addSeatsMutation = useAddSeats();
  const [serverError, setServerError] = useState<string | null>(null);

  const formik = useFormik<AddSeatsFormValues>({
    enableReinitialize: true,
    initialValues: { seats: 10 },
    validate: zodToFormikValidate(addSeatsFormSchema),
    onSubmit: async (values) => {
      if (!event) return;
      setServerError(null);
      try {
        const updated = await addSeatsMutation.mutateAsync({
          id: event.id,
          seats: Number(values.seats),
        });
        toast.success(
          `Added ${values.seats} seats to "${event.name}". Total available: ${updated.availableSeats}.`,
        );
        onClose();
      } catch (err) {
        const message = err instanceof ApiError ? err.message : 'Failed to add seats.';
        setServerError(message);
      }
    },
  });

  return (
    <Dialog
      open={Boolean(event)}
      onClose={onClose}
      title="Add Seats"
      description={
        event
          ? `Increase seat capacity for "${event.name}" (currently ${event.availableSeats} available).`
          : ''
      }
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

        <div className="space-y-1.5">
          <Label htmlFor="seats">Seats to Add</Label>
          <Input
            id="seats"
            name="seats"
            type="number"
            min="1"
            step="1"
            value={formik.values.seats}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
          />
          {formik.touched.seats && formik.errors.seats && (
            <p className="text-xs text-destructive">{formik.errors.seats}</p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={addSeatsMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={addSeatsMutation.isPending}>
            {addSeatsMutation.isPending ? 'Adding...' : 'Add Seats'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
