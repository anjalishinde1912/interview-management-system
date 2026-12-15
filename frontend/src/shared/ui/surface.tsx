import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import type { Role } from '@/shared/types/roles';
import { AlertIcon, CheckIcon, InfoIcon, WarningIcon } from './icons';

/** Layout and display building blocks shared by every page. */

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-xl border bg-card text-card-foreground shadow-xs', className)} {...props} />;
}

export function CardHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
      <div className="space-y-0.5">
        <h2 className="text-base font-bold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Page title block: optional back link above, title + description left, actions right. */
export function PageHeader({
  title,
  description,
  actions,
  back,
  badges,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
  badges?: ReactNode;
}) {
  return (
    <header className="space-y-2">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
            {badges}
          </div>
          {description && <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export type BadgeTone = 'neutral' | 'violet' | 'info' | 'success' | 'warning' | 'danger' | 'purple' | 'dark';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-muted text-muted-foreground ring-border',
  violet: 'bg-primary/8 text-[#7a00b8] ring-primary/20',
  info: 'bg-brand-turquoise/10 text-info ring-brand-turquoise/30',
  success: 'bg-success/8 text-success ring-success/20',
  warning: 'bg-warning/8 text-warning ring-warning/25',
  danger: 'bg-destructive/8 text-destructive ring-destructive/20',
  purple: 'bg-brand-purple/8 text-brand-purple ring-brand-purple/20',
  dark: 'bg-foreground text-background ring-foreground',
};

export function Badge({
  tone = 'neutral',
  dot,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        BADGE_TONES[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

export const ROLE_LABELS: Record<Role, string> = {
  SECURITY: 'Security',
  INTERVIEWER: 'Interviewer',
  HR: 'HR',
  ADMIN: 'Admin',
};

const ROLE_TONES: Record<Role, BadgeTone> = {
  SECURITY: 'info',
  INTERVIEWER: 'purple',
  HR: 'violet',
  ADMIN: 'dark',
};

export function RoleBadge({ role }: { role: Role | null }) {
  if (!role) return <Badge tone="danger">No role</Badge>;
  return <Badge tone={ROLE_TONES[role]}>{ROLE_LABELS[role]}</Badge>;
}

type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

const NOTICE_STYLES: Record<NoticeTone, { box: string; icon: ReactNode }> = {
  info: { box: 'border-brand-turquoise/40 bg-brand-turquoise/5', icon: <InfoIcon className="size-5 text-info" /> },
  success: { box: 'border-success/30 bg-success/5', icon: <CheckIcon className="size-5 text-success" /> },
  warning: { box: 'border-warning/30 bg-amber-50', icon: <WarningIcon className="size-5 text-warning" /> },
  danger: { box: 'border-destructive/30 bg-destructive/5', icon: <AlertIcon className="size-5 text-destructive" /> },
};

/** A highlighted message with an icon and a coloured left edge. */
export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const s = NOTICE_STYLES[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border border-l-4 p-3 text-sm text-foreground', s.box, className)}
    >
      <span className="mt-px shrink-0">{s.icon}</span>
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-5 animate-spin rounded-full border-2 border-primary/20 border-t-primary', className)}
    />
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12 text-sm text-muted-foreground">
      <Spinner />
      {label}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      {icon && (
        <span className="flex size-12 items-center justify-center rounded-full bg-accent text-primary [&>svg]:size-6">
          {icon}
        </span>
      )}
      <div className="space-y-1">
        <p className="font-heading text-lg font-bold">{title}</p>
        {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const AVATAR_COLOURS = ['bg-[#9900E6]', 'bg-[#5B0FFE]', 'bg-[#0B7C8E]', 'bg-[#C4103B]', 'bg-[#736A85]'];

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  const colour = AVATAR_COLOURS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_COLOURS.length];
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-9 shrink-0 select-none items-center justify-center rounded-full text-xs font-semibold text-white',
        colour,
        className,
      )}
    >
      {initials || '?'}
    </span>
  );
}

/** A card that holds a data table; style the table with the `data-table` class (index.css). */
export function TableCard({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">{children}</div>
      {footer && <div className="border-t bg-muted/50 px-4 py-3">{footer}</div>}
    </Card>
  );
}
