import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { formatDate } from '@/shared/lib/time';
import { Button, ErrorText, Input, Select } from '@/shared/ui/form';
import { VISIT_STATUSES, VISIT_STATUS_LABELS, type CandidateFilters } from '../api/candidates-api';
import { VisitStatusBadge } from '../components/VisitStatusBadge';
import { useCandidateLiveUpdates, useCandidates } from '../hooks/use-candidates';

const PAGE_SIZE = 25;

/** Feature 02 › Candidate list: search, visit-status and date filters, archived view. */
export function CandidatesPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'HR' || user?.role === 'ADMIN';
  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState<CandidateFilters>({ page: 1, pageSize: PAGE_SIZE });
  const candidates = useCandidates(filters);
  useCandidateLiveUpdates();

  // Search as you type, without a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => ({ ...f, search: searchText.trim() || undefined, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [searchText]);

  const update = (patch: Partial<CandidateFilters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const data = candidates.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Candidates</h1>
          <p className="text-sm text-muted-foreground">
            {canEdit ? 'Everyone registered for an interview.' : 'Candidates on rounds you are interviewing for.'}
          </p>
        </div>
        {canEdit && (
          <Link to="/candidates/new" className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90">
            New candidate
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          type="search"
          placeholder="Search name, email or phone digits"
          aria-label="Search candidates"
          className="w-72"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <Select
          aria-label="Visit status"
          value={filters.status ?? ''}
          onChange={(e) => update({ status: (e.target.value || undefined) as CandidateFilters['status'] })}
        >
          <option value="">Any visit status</option>
          {VISIT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {VISIT_STATUS_LABELS[s]}
            </option>
          ))}
          <option value="NONE">{VISIT_STATUS_LABELS.NONE}</option>
        </Select>
        <Input
          type="date"
          aria-label="Visit date"
          value={filters.date ?? ''}
          onChange={(e) => update({ date: e.target.value || undefined })}
        />
        {canEdit && (
          <Select
            aria-label="Archived"
            value={filters.archived ? 'true' : ''}
            onChange={(e) => update({ archived: e.target.value === 'true' || undefined })}
          >
            <option value="">Active candidates</option>
            <option value="true">Archived candidates</option>
          </Select>
        )}
      </div>

      {candidates.isLoading && <p className="text-muted-foreground">Loading candidates…</p>}
      {candidates.isError && <ErrorText error={candidates.error} />}
      {data?.items.length === 0 && (
        <p className="text-muted-foreground">
          {filters.search || filters.status || filters.date ? 'No candidates match these filters.' : 'No candidates yet.'}
        </p>
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  <th className="p-2">Name</th>
                  <th className="p-2">Position</th>
                  <th className="p-2">Phone</th>
                  <th className="p-2">{filters.date ? 'Visit on date' : 'Latest visit'}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id} className="border-t">
                    <td className="p-2">
                      <Link to={`/candidates/${c.id}`} className="font-medium hover:underline">
                        {c.fullName}
                      </Link>
                      {c.email && <div className="text-muted-foreground">{c.email}</div>}
                    </td>
                    <td className="p-2">{c.positionApplied}</td>
                    <td className="p-2 tabular-nums">{c.phone}</td>
                    <td className="p-2">
                      <VisitStatusBadge status={c.visit?.status ?? null} />
                      {c.visit && <span className="ml-2 text-muted-foreground">{formatDate(c.visit.scheduledDate)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Button disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
              Previous
            </Button>
            <span className="text-muted-foreground">
              Page {data.page} of {pages} · {data.total} candidate{data.total === 1 ? '' : 's'}
            </span>
            <Button disabled={filters.page >= pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
              Next
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
