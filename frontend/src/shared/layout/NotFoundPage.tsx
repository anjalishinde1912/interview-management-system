import { Link } from 'react-router';
import { FullPageMessage } from './FullPageMessage';

export function NotFoundPage() {
  return (
    <FullPageMessage>
      <h1 className="text-2xl font-semibold text-foreground">Page not found</h1>
      <Link to="/" className="underline underline-offset-4">
        Go to the dashboard
      </Link>
    </FullPageMessage>
  );
}
