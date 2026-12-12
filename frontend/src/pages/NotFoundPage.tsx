import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      description="The page you are looking for does not exist or has been moved."
      action={
        <Link to="/events">
          <Button variant="outline">Back to Events</Button>
        </Link>
      }
    />
  );
}
