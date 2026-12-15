import { Navigate } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { FullPageMessage } from '@/shared/layout/FullPageMessage';
import { Button } from '@/shared/ui/form';
import { LogOutIcon, ShieldIcon } from '@/shared/ui/icons';

/** Feature 01: signed in, but the user's position maps to no role. */
export function NoAccessPage() {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role) return <Navigate to="/" replace />;

  return (
    <FullPageMessage icon={<ShieldIcon />}>
      <h1 className="text-2xl font-bold text-foreground">No access yet</h1>
      <p>
        Hi {user.name}, your position isn't linked to a role in this system yet. An administrator has been notified and
        will set it up.
      </p>
      <Button className="w-full" onClick={() => void logout()}>
        <LogOutIcon />
        Sign out
      </Button>
    </FullPageMessage>
  );
}
