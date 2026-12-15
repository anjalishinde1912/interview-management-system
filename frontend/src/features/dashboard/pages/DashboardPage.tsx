import { useAuth } from '@/shared/auth/useAuth';

/** Feature 09: placeholder until the dashboard is built (docs/features/09-dashboard.md). */
export function DashboardPage() {
  const { user } = useAuth();

  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-muted-foreground">Signed in as {user?.name}. Dashboard tiles arrive with feature 09.</p>
    </section>
  );
}
