import { Link, useNavigate, useParams } from 'react-router';
import { ErrorText } from '@/shared/ui/form';
import { ArchiveIcon, ArrowLeftIcon } from '@/shared/ui/icons';
import { EmptyState, LoadingState, PageHeader } from '@/shared/ui/surface';
import { CandidateForm } from '../components/CandidateForm';
import { useCandidate } from '../hooks/use-candidates';

function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary">
      <ArrowLeftIcon className="size-4" />
      {label}
    </Link>
  );
}

/** Feature 02 › New candidate (HR, ADMIN). */
export function CandidateNewPage() {
  const navigate = useNavigate();
  return (
    <section className="space-y-6">
      <PageHeader
        back={<BackLink to="/candidates" label="Candidates" />}
        title="New candidate"
        description="Only name, phone and position are required. You can add the rest later."
      />
      <CandidateForm onSaved={(id) => void navigate(`/candidates/${id}`)} onCancel={() => void navigate('/candidates')} />
    </section>
  );
}

/** Feature 02 › Edit candidate (HR, ADMIN). Allowed while the candidate is inside; not once archived. */
export function CandidateEditPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const candidate = useCandidate(id);

  if (candidate.isLoading) return <LoadingState />;
  if (candidate.isError) return <ErrorText error={candidate.error} />;
  if (!candidate.data) return null;
  if (candidate.data.isArchived) {
    return (
      <EmptyState
        icon={<ArchiveIcon />}
        title="This candidate is archived"
        description="Archived candidates can't be edited."
        action={<BackLink to={`/candidates/${id}`} label="Back to profile" />}
      />
    );
  }

  return (
    <section className="space-y-6">
      <PageHeader back={<BackLink to={`/candidates/${id}`} label="Back to profile" />} title={`Edit ${candidate.data.fullName}`} />
      <CandidateForm
        // Remount if a live update brings newer data, so the form never edits stale values.
        key={candidate.data.updatedAt}
        candidate={candidate.data}
        onSaved={() => void navigate(`/candidates/${id}`)}
        onCancel={() => void navigate(`/candidates/${id}`)}
      />
    </section>
  );
}
