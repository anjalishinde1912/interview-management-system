import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '@/shared/api/client';
import { useAuth } from '@/shared/auth/useAuth';
import { formatOfficeDateTime } from '@/shared/lib/time';
import { Button, buttonClasses, ErrorText } from '@/shared/ui/form';
import { ArchiveIcon, ArrowLeftIcon, PencilIcon, ShieldIcon } from '@/shared/ui/icons';
import { Avatar, Badge, Card, CardHeader, EmptyState, LoadingState, PageHeader } from '@/shared/ui/surface';
import { ID_PROOF_LABELS } from '../api/candidates-api';
import { CandidateFiles } from '../components/CandidateFiles';
import { VisitStatusBadge } from '../components/VisitStatusBadge';
import { VisitTimeline } from '../components/VisitTimeline';
import { useArchiveCandidate, useCandidate, useCandidateLiveUpdates } from '../hooks/use-candidates';

const backLink = (
  <Link to="/candidates" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary">
    <ArrowLeftIcon className="size-4" />
    Candidates
  </Link>
);

/** Feature 02 › Candidate profile: details, files, and the visit + round timeline. */
export function CandidateProfilePage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const canEdit = user?.role === 'HR' || user?.role === 'ADMIN';
  const candidate = useCandidate(id);
  const archive = useArchiveCandidate();
  useCandidateLiveUpdates();

  if (candidate.isLoading) return <LoadingState label="Loading candidate…" />;
  if (candidate.isError) {
    const forbidden = candidate.error instanceof ApiError && candidate.error.status === 403;
    return (
      <div className="space-y-4">
        {backLink}
        {forbidden ? (
          <EmptyState icon={<ShieldIcon />} title="Not assigned to you" description="This candidate is not on any of your interview rounds." />
        ) : (
          <ErrorText error={candidate.error} />
        )}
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
      <PageHeader
        back={backLink}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={c.fullName} className="size-12 text-base" />
            {c.fullName}
          </span>
        }
        badges={
          <>
            <VisitStatusBadge status={c.latestVisitStatus} />
            {c.isArchived && <Badge>Archived</Badge>}
          </>
        }
        description={c.positionApplied}
        actions={
          canEdit &&
          !c.isArchived && (
            <>
              <Link to={`/candidates/${c.id}/edit`} className={buttonClasses('outline')}>
                <PencilIcon />
                Edit
              </Link>
              <Button variant="danger" disabled={archive.isPending} onClick={doArchive}>
                <ArchiveIcon />
                Archive
              </Button>
            </>
          )
        }
      />
      <ErrorText error={archive.error} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card>
          <CardHeader title="Details" />
          <dl className="divide-y px-5">
            <Item label="Phone">
              <span className="tabular-nums">{c.phone}</span>
            </Item>
            {!c.restricted && <Item label="Email">{c.email ?? <Empty />}</Item>}
            {!c.restricted && (
              <Item label="ID proof">
                {c.idProofType ? (
                  `${ID_PROOF_LABELS[c.idProofType] ?? c.idProofType} ending ${c.idProofLast4}`
                ) : (
                  <span className="text-muted-foreground">Not recorded (security records it at entry)</span>
                )}
              </Item>
            )}
            <Item label="Notes">{c.notes ? <span className="whitespace-pre-wrap">{c.notes}</span> : <Empty />}</Item>
            <Item label="Added">{formatOfficeDateTime(c.createdAt)}</Item>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Photo and resume" />
          <div className="p-5">
            <CandidateFiles candidate={c} canEdit={canEdit} />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Visits and interviews" description="Newest first, with entry and exit times." />
        <div className="p-5">
          <VisitTimeline visits={c.visits} />
        </div>
      </Card>
    </section>
  );
}

function Empty() {
  return <span className="text-muted-foreground">—</span>;
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 text-sm sm:grid-cols-[8rem_1fr] sm:gap-4">
      <dt className="font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
