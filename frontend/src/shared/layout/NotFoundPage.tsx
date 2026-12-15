import { Link } from 'react-router';
import { buttonClasses } from '@/shared/ui/form';
import { SearchIcon } from '@/shared/ui/icons';
import { FullPageMessage } from './FullPageMessage';

export function NotFoundPage() {
  return (
    <FullPageMessage icon={<SearchIcon />}>
      <p className="font-heading text-5xl font-extrabold text-primary">404</p>
      <h1 className="text-2xl font-bold text-foreground">Page not found</h1>
      <p>The link may be old, or the page was moved.</p>
      <Link to="/" className={buttonClasses('primary', 'md', 'w-full')}>
        Go to the dashboard
      </Link>
    </FullPageMessage>
  );
}
