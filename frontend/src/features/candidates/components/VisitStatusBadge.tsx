import { cn } from '@/shared/lib/utils';
import { VISIT_STATUS_LABELS, type VisitStatus } from '../api/candidates-api';

const STYLES: Record<VisitStatus | 'NONE', string> = {
  EXPECTED: 'bg-blue-50 text-blue-700 border-blue-200',
  IN: 'bg-green-50 text-green-700 border-green-200',
  COMPLETED: 'bg-muted text-foreground',
  NO_SHOW: 'bg-amber-50 text-amber-800 border-amber-200',
  CANCELLED: 'bg-muted text-muted-foreground',
  NONE: 'bg-background text-muted-foreground',
};

export function VisitStatusBadge({ status }: { status: VisitStatus | null }) {
  const key = status ?? 'NONE';
  return (
    <span className={cn('inline-block rounded-full border px-2 py-0.5 text-xs font-medium', STYLES[key])}>
      {VISIT_STATUS_LABELS[key]}
    </span>
  );
}
