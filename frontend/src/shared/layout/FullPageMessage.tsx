import type { ReactNode } from 'react';
import { Spinner } from '@/shared/ui/surface';

/** Centred card on a soft brand background, for loading, error and "no access" screens. */
export function FullPageMessage({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  const loadingOnly = typeof children === 'string';
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-40 size-[28rem] rounded-full bg-brand-violet/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-40 size-[28rem] rounded-full bg-brand-turquoise/15 blur-3xl" />
      {loadingOnly ? (
        <div role="status" className="relative flex items-center gap-3 text-muted-foreground">
          <Spinner />
          {children}
        </div>
      ) : (
        <div className="relative w-full max-w-md space-y-4 rounded-2xl border bg-card p-8 text-center text-muted-foreground shadow-xl shadow-primary/5">
          {icon && (
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent text-primary [&>svg]:size-7">
              {icon}
            </span>
          )}
          {children}
        </div>
      )}
    </div>
  );
}
