import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { cn } from '@/shared/lib/utils';
import { CloseIcon, LogOutIcon, MenuIcon } from '@/shared/ui/icons';
import { Avatar, ROLE_LABELS } from '@/shared/ui/surface';
import { NAV_ITEMS, type NavItem } from './nav-items';

const LOGO_LIGHT = 'https://coditas-brand-assets.web.app/logos/lite.png';

export function AppLayout() {
  const { user } = useAuth();
  const items = NAV_ITEMS.filter((item) => user?.role && item.roles.includes(user.role));
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // Close the mobile menu after navigating.
  useEffect(() => setMenuOpen(false), [location.pathname]);

  // Close the mobile menu with Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-screen lg:pl-64">
      {/* TODO(10-notifications): sticky role banner goes here (cannot be dismissed, only collapsed). */}

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:flex">
        <Sidebar items={items} />
      </aside>

      {/* Tablet / phone top bar */}
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-accent"
        >
          <MenuIcon className="size-6" />
        </button>
        <AppName />
        {/* TODO(10-notifications): bell icon with unread count + drawer. */}
        {user && <Avatar name={user.name} className="ml-auto" />}
      </header>

      {/* Tablet / phone slide-out menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/50 animate-in fade-in"
            onClick={() => setMenuOpen(false)}
          />
          <div className="relative flex h-full w-72 max-w-[85vw] animate-in slide-in-from-left duration-200">
            <Sidebar items={items} />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 flex size-10 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
            >
              <CloseIcon className="size-5" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <Outlet />
      </main>
    </div>
  );
}

function AppName({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-lg bg-brand-gradient font-heading text-sm font-extrabold text-white shadow-sm">
        IV
      </span>
      <div className="leading-tight">
        <p className={cn('font-heading text-base font-extrabold', inverted ? 'text-white' : 'text-foreground')}>
          Interview Visits
        </p>
        <p className={cn('text-[11px]', inverted ? 'text-white/55' : 'text-muted-foreground')}>Visitor &amp; interview desk</p>
      </div>
    </div>
  );
}

function Sidebar({ items }: { items: NavItem[] }) {
  const { user, logout } = useAuth();
  const main = items.filter((i) => !i.group);
  const admin = items.filter((i) => i.group === 'Admin');

  return (
    <nav aria-label="Main" className="flex w-full flex-col bg-sidebar px-4 py-5 text-white">
      <div className="px-2 pb-6">
        <AppName inverted />
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto">
        <NavGroup items={main} />
        {admin.length > 0 && <NavGroup title="Administration" items={admin} />}
      </div>

      {user && (
        <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center gap-3 px-2">
            <Avatar name={user.name} />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-white/55">{user.role ? ROLE_LABELS[user.role] : 'No role'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOutIcon className="size-[18px]" />
            Sign out
          </button>
          <img src={LOGO_LIGHT} alt="Coditas" className="h-5 px-3 opacity-50" />
        </div>
      )}
    </nav>
  );
}

function NavGroup({ title, items }: { title?: string; items: NavItem[] }) {
  return (
    <div className="space-y-1">
      {title && <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/40">{title}</p>}
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cn(
              'flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary text-white shadow-md shadow-primary/30'
                : 'text-white/70 hover:bg-white/10 hover:text-white',
            )
          }
        >
          <Icon className="size-[18px]" />
          {label}
        </NavLink>
      ))}
    </div>
  );
}
