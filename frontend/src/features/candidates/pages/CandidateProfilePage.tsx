import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '@/shared/api/client';
import { useAuth } from '@/shared/auth/useAuth';
import { formatOfficeDateTime } from '@/shared/lib/time';
import { Button, ErrorText } from '@/shared/ui/form';
import { ID_PROOF_LABELS } from '../api/candidates-api';
import { CandidateFiles } from '../components/CandidateFiles';
import { VisitStatusBadge } from '../components/VisitStatusBadge';
import { VisitTimeline } from '../components/VisitTimeline';
import { useArchiveCandidate, useCandidate, useCandidateLiveUpdates } from '../hooks/use-candidates';

/** Feature 02 › Candidate profile: details, files, and the visit + round timeline. */
export function CandidateProfilePage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const canEdit = user?.role === 'HR' || user?.role === 'ADMIN';
  const candidate = useCandidate(id);
  const archive = useArchiveCandidate();
  useCandidateLiveUpdates();

  if (candidate.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (candidate.isError) {
    const forbidden = candidate.error instanceof ApiError && candidate.error.status === 403;
    return (
      <div className="space-y-2">
        {forbidden ? <p>This candidate is not assigned to you.</p> : <ErrorText error={candidate.error} />}
        <Link to="/candidates" className="text-sm underline">Back to candidates</Link>
      </div>
    );
  }
  const c = candidate.data;
  if (!c) return null;

  const doArchive = () => {
    if (window.confirm(`Archive ${c.fullName}? They are hidden from lists; their history is kept.`)) archive.mutate(c.id);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/candidates" className="text-sm text-muted-foreground hover:underline">← Candidates</Link>
          <h1 className="flex items-center gap-3 text-2xl font-semibold">
            {c.fullName}
            <VisitStatusBadge status={c.latestVisitStatus} />
            {c.isArchived && <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">Archived</span>}
          </h1>
          <p className="text-muted-foreground">{c.positionApplied}</p>
        </div>
        {canEdit && !c.isArchived && (
          <div className="flex gap-2">
            <Link to={`/candidates/${c.id}/edit`} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-accent">
              Edit
            </Link>
            <Button variant="danger" disabled={archive.isPending} onClick={doArchive}>
              Archive
            </Button>
          </div>
        )}
      </div>
      <ErrorText error={archive.error} />

      <div className="grid gap-6 md:grid-cols-[1fr_auto]">
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
          <Item label="Phone">{c.phone}</Item>
          {!c.restricted && <Item label="Email">{c.email ?? '—'}</Item>}
          {!c.restricted && (
            <Item label="ID proof">
              {c.idProofType ? `${ID_PROOF_LABELS[c.idProofType] ?? c.idProofType} ending ${c.idProofLast4}` : 'Not recorded (security records it at entry)'}
            </Item>
          )}
          <Item label="Notes">{c.notes ? <span className="whitespace-pre-wrap">{c.notes}</span> : '—'}</Item>
          <Item label="Added">{formatOfficeDateTime(c.createdAt)}</Item>
        </dl>
        <CandidateFiles candidate={c} canEdit={canEdit} />
      </div>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Visits and interviews</h2>
        <VisitTimeline visits={c.visits} />
      </div>
    </section>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}
