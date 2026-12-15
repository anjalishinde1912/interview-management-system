import { Badge, type BadgeTone } from '@/shared/ui/surface';
import { VISIT_STATUS_LABELS, type VisitStatus } from '../api/candidates-api';

const TONES: Record<VisitStatus | 'NONE', BadgeTone> = {
  EXPECTED: 'info',
  IN: 'success',
  COMPLETED: 'violet',
  NO_SHOW: 'warning',
  CANCELLED: 'neutral',
  NONE: 'neutral',
};

export function VisitStatusBadge({ status }: { status: VisitStatus | null }) {
  const key = status ?? 'NONE';
  return (
    <Badge tone={TONES[key]} dot={key !== 'NONE'}>
      {VISIT_STATUS_LABELS[key]}
    </Badge>
  );
}
