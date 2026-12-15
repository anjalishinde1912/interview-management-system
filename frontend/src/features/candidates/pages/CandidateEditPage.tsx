import { useNavigate, useParams } from 'react-router';
import { ErrorText } from '@/shared/ui/form';
import { CandidateForm } from '../components/CandidateForm';
import { useCandidate } from '../hooks/use-candidates';

/** Feature 02 › New candidate (HR, ADMIN). */
export function CandidateNewPage() {
  const navigate = useNavigate();
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">New candidate</h1>
      <CandidateForm onSaved={(id) => void navigate(`/candidates/${id}`)} onCancel={() => void navigate('/candidates')} />
    </section>
  );
}

/** Feature 02 › Edit candidate (HR, ADMIN). Allowed while the candidate is inside; not once archived. */
export function CandidateEditPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const candidate = useCandidate(id);

  if (candidate.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (candidate.isError) return <ErrorText error={candidate.error} />;
  if (!candidate.data) return null;
  if (candidate.data.isArchived) return <p className="text-muted-foreground">This candidate is archived and cannot be edited.</p>;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Edit {candidate.data.fullName}</h1>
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
