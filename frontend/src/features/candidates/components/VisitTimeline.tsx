import { formatDate, formatOfficeTime } from '@/shared/lib/time';
import { CalendarIcon } from '@/shared/ui/icons';
import { Badge, type BadgeTone } from '@/shared/ui/surface';
import type { CandidateVisit } from '../api/candidates-api';
import { VisitStatusBadge } from './VisitStatusBadge';

const ROUND_STATUS: Record<string, [label: string, tone: BadgeTone]> = {
  SCHEDULED: ['Scheduled', 'info'],
  IN_PROGRESS: ['In progress', 'violet'],
  AWAITING_CONFIRMATION: ['Awaiting confirmation', 'warning'],
  COMPLETED: ['Completed', 'success'],
  ENDED_EARLY: ['Ended early', 'success'],
  NOT_HELD: ['Not held', 'neutral'],
  CANCELLED: ['Cancelled', 'neutral'],
  NO_SHOW: ['No-show', 'warning'],
};

/** Every visit, newest first, with entry/exit times and its rounds (02 acceptance: entry and exit times). */
export function VisitTimeline({ visits }: { visits: CandidateVisit[] }) {
  if (visits.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
        <CalendarIcon className="size-5 shrink-0" />
        No visits yet. Visits appear here once an interview is scheduled.
      </div>
    );
  }

  return (
    <ol className="relative space-y-4 border-l-2 border-border pl-6">
      {visits.map((v) => (
        <li key={v.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[33px] top-3 size-4 rounded-full border-4 border-card bg-primary ring-2 ring-primary/20"
          />
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-heading text-base font-bold">{formatDate(v.scheduledDate)}</span>
              <VisitStatusBadge status={v.status} />
              <span className="ml-auto flex gap-4 text-sm text-muted-foreground">
                <span>
                  In: <span className="font-medium text-foreground">{v.entryAt ? formatOfficeTime(v.entryAt) : '—'}</span>
                  {v.lateByMinutes ? <span className="text-warning"> ({v.lateByMinutes} min late)</span> : ''}
                </span>
                <span>
                  Out: <span className="font-medium text-foreground">{v.exitAt ? formatOfficeTime(v.exitAt) : '—'}</span>
                </span>
              </span>
            </div>
            {v.interviews.length > 0 && (
              <ul className="mt-3 divide-y rounded-lg border bg-muted/30 text-sm">
                {v.interviews.map((r) => {
                  const [label, tone] = ROUND_STATUS[r.status] ?? [r.status, 'neutral' as BadgeTone];
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                      <span className="font-semibold">
                        Round {r.roundNumber}: {r.title}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatOfficeTime(r.expectedStartAt)}–{formatOfficeTime(r.expectedEndAt)}
                      </span>
                      <Badge tone={tone}>{label}</Badge>
                      {r.panelists.length > 0 && (
                        <span className="w-full text-muted-foreground sm:ml-auto sm:w-auto">
                          {r.panelists.map((p) => `${p.name}${p.isLead ? ' (lead)' : ''}`).join(', ')}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
