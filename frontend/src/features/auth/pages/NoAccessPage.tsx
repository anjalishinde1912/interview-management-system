import { Navigate } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { FullPageMessage } from '@/shared/layout/FullPageMessage';

/** Feature 01: signed in, but the user's position maps to no role. */
export function NoAccessPage() {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role) return <Navigate to="/" replace />;

  return (
    <FullPageMessage>
      <h1 className="text-2xl font-semibold text-foreground">No access yet</h1>
      <p>
        Your position isn't linked to a role in this system yet. An administrator has been notified.
      </p>
      <button
        type="button"
        onClick={() => void logout()}
        className="rounded-md border px-4 py-2 hover:bg-accent"
      >
        Sign out
      </button>
    </FullPageMessage>
  );
}
