import type { ComponentType, SVGProps } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { NAV_ITEMS } from '@/shared/layout/nav-items';
import { ChevronRightIcon } from '@/shared/ui/icons';
import { Card, Notice, ROLE_LABELS } from '@/shared/ui/surface';

const DESCRIPTIONS: Record<string, string> = {
  '/candidates': 'Search, add and review candidates and their visits.',
  '/admin/users': 'Manage roles, overrides and who can sign in.',
  '/admin/role-mappings': 'Link company positions to roles in this app.',
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Feature 09: placeholder until the dashboard is built (docs/features/09-dashboard.md). */
export function DashboardPage() {
  const { user } = useAuth();
  const shortcuts = NAV_ITEMS.filter((i) => i.to !== '/dashboard' && user?.role && i.roles.includes(user.role));
  const firstName = user?.name.split(' ')[0];

  return (
    <section className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl bg-brand-gradient p-6 text-white shadow-lg shadow-primary/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="relative space-y-2">
          <p className="text-sm font-medium text-white/80">
            {user?.role ? ROLE_LABELS[user.role] : ''} dashboard
          </p>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            {greeting()}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="max-w-xl text-white/85">Here's where today's visits and interviews will come together.</p>
        </div>
      </div>

      {shortcuts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold">Quick links</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shortcuts.map((s) => (
              <Shortcut key={s.to} to={s.to} label={s.label} icon={s.icon} description={DESCRIPTIONS[s.to]} />
            ))}
          </div>
        </div>
      )}

      <Notice tone="info" title="Live dashboard coming soon">
        <p className="text-muted-foreground">
          Tiles for expected, on-site, overdue and follow-up interviews arrive with feature 09.
        </p>
      </Notice>
    </section>
  );
}

function Shortcut({
  to,
  label,
  description,
  icon: Icon,
}: {
  to: string;
  label: string;
  description?: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}) {
  return (
    <Link to={to} className="group rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      <Card className="flex h-full items-center gap-4 p-5 transition-all group-hover:-translate-y-0.5 group-hover:border-primary/30 group-hover:shadow-md group-hover:shadow-primary/10">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-base font-bold">{label}</p>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        <ChevronRightIcon className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
      </Card>
    </Link>
  );
}
