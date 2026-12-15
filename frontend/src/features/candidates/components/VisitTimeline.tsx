import { formatDate, formatOfficeTime } from '@/shared/lib/time';
import type { CandidateVisit } from '../api/candidates-api';
import { VisitStatusBadge } from './VisitStatusBadge';

const ROUND_STATUS: Record<string, string> = {
  SCHEDULED: 'Scheduled',
  IN_PROGRESS: 'In progress',
  AWAITING_CONFIRMATION: 'Awaiting confirmation',
  COMPLETED: 'Completed',
  ENDED_EARLY: 'Ended early',
  NOT_HELD: 'Not held',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

/** Every visit, newest first, with entry/exit times and its rounds (02 acceptance: entry and exit times). */
export function VisitTimeline({ visits }: { visits: CandidateVisit[] }) {
  if (visits.length === 0) {
    return <p className="text-sm text-muted-foreground">No visits yet. Visits appear here once an interview is scheduled.</p>;
  }

  return (
    <ol className="space-y-3">
      {visits.map((v) => (
        <li key={v.id} className="rounded-md border p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium">{formatDate(v.scheduledDate)}</span>
            <VisitStatusBadge status={v.status} />
            <span className="text-sm text-muted-foreground">
              In: {v.entryAt ? formatOfficeTime(v.entryAt) : '—'}
              {v.lateByMinutes ? ` (${v.lateByMinutes} min late)` : ''} · Out: {v.exitAt ? formatOfficeTime(v.exitAt) : '—'}
            </span>
          </div>
          {v.interviews.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {v.interviews.map((r) => (
                <li key={r.id} className="flex flex-wrap gap-x-3">
                  <span className="font-medium">
                    Round {r.roundNumber}: {r.title}
                  </span>
                  <span className="text-muted-foreground">
                    {formatOfficeTime(r.expectedStartAt)}–{formatOfficeTime(r.expectedEndAt)}
                  </span>
                  <span>{ROUND_STATUS[r.status] ?? r.status}</span>
                  {r.panelists.length > 0 && (
                    <span className="text-muted-foreground">
                      {r.panelists.map((p) => `${p.name}${p.isLead ? ' (lead)' : ''}`).join(', ')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
