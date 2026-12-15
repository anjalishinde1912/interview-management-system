import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/shared/lib/utils';

/** Small form primitives shared by every feature. Replace with shadcn/ui (npx shadcn add) when it lands. */

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn('h-9 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring', className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn('min-h-20 rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring', className)}
      {...props}
    />
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn('h-9 rounded-md border bg-background px-2 text-sm outline-none focus:ring-2 focus:ring-ring', className)}
      {...props}
    />
  );
}

type ButtonVariant = 'primary' | 'outline' | 'danger';

export function Button({
  className,
  variant = 'outline',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      className={cn(
        'h-9 rounded-md px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-primary text-primary-foreground hover:opacity-90',
        variant === 'outline' && 'border hover:bg-accent',
        variant === 'danger' && 'border border-destructive text-destructive hover:bg-destructive/10',
        className,
      )}
      {...props}
    />
  );
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return <p className="text-sm text-destructive">{error instanceof Error ? error.message : 'Something went wrong'}</p>;
}
