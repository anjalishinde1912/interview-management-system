import { NavLink, Outlet } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { cn } from '@/shared/lib/utils';
import { NAV_ITEMS } from './nav-items';

export function AppLayout() {
  const { user, logout } = useAuth();
  const items = NAV_ITEMS.filter((item) => user?.role && item.roles.includes(user.role));

  return (
    <div className="min-h-screen">
      {/* TODO(10-notifications): sticky role banner goes here (cannot be dismissed, only collapsed). */}
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
          <span className="font-semibold">Interview Visits</span>
          <nav className="flex gap-4 text-sm">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn('text-muted-foreground hover:text-foreground', isActive && 'text-foreground font-medium')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            {/* TODO(10-notifications): bell icon with unread count + drawer. */}
            <span className="text-muted-foreground">
              {user?.name} · {user?.role}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-md border px-3 py-1.5 hover:bg-accent"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
