import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/shared/auth/useAuth';
import { formatDate } from '@/shared/lib/time';
import { Button, buttonClasses, ErrorText, Input, Select } from '@/shared/ui/form';
import { CandidatesIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon, SearchIcon } from '@/shared/ui/icons';
import { Avatar, Card, EmptyState, LoadingState, PageHeader, TableCard } from '@/shared/ui/surface';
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
    <section className="space-y-6">
      <PageHeader
        title="Candidates"
        description={canEdit ? 'Everyone registered for an interview.' : 'Candidates on rounds you are interviewing for.'}
        actions={
          canEdit && (
            <Link to="/candidates/new" className={buttonClasses('primary')}>
              <PlusIcon />
              New candidate
            </Link>
          )
        }
      />

      <Card className="flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-60 flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search name, email or phone digits"
            aria-label="Search candidates"
            className="w-full pl-9"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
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
      </Card>

      {candidates.isLoading && <LoadingState label="Loading candidates…" />}
      {candidates.isError && <ErrorText error={candidates.error} />}
      {data?.items.length === 0 &&
        (filters.search || filters.status || filters.date ? (
          <EmptyState icon={<SearchIcon />} title="No matches" description="No candidates match these filters. Try a different search or clear a filter." />
        ) : (
          <EmptyState
            icon={<CandidatesIcon />}
            title="No candidates yet"
            description={canEdit ? 'Add the first candidate to schedule their visit.' : 'Candidates appear here once you are on an interview panel.'}
            action={
              canEdit && (
                <Link to="/candidates/new" className={buttonClasses('primary')}>
                  <PlusIcon />
                  New candidate
                </Link>
              )
            }
          />
        ))}

      {data && data.items.length > 0 && (
        <TableCard
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                Page <span className="font-semibold text-foreground">{data.page}</span> of {pages} · {data.total} candidate
                {data.total === 1 ? '' : 's'}
              </span>
              <div className="flex gap-2">
                <Button size="sm" disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
                  <ChevronLeftIcon />
                  Previous
                </Button>
                <Button size="sm" disabled={filters.page >= pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
                  Next
                  <ChevronRightIcon />
                </Button>
              </div>
            </div>
          }
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Position</th>
                <th>Phone</th>
                <th>{filters.date ? 'Visit on date' : 'Latest visit'}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id} className="relative">
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={c.fullName} />
                      <div className="min-w-0">
                        {/* The link covers the whole row, so any part of it opens the profile. */}
                        <Link
                          to={`/candidates/${c.id}`}
                          className="font-semibold text-foreground after:absolute after:inset-0 hover:text-primary"
                        >
                          {c.fullName}
                        </Link>
                        {c.email && <div className="truncate text-muted-foreground">{c.email}</div>}
                      </div>
                    </div>
                  </td>
                  <td>{c.positionApplied}</td>
                  <td className="whitespace-nowrap tabular-nums">{c.phone}</td>
                  <td>
                    <div className="flex flex-wrap items-center gap-2">
                      <VisitStatusBadge status={c.visit?.status ?? null} />
                      {c.visit && <span className="text-muted-foreground">{formatDate(c.visit.scheduledDate)}</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
    </section>
  );
}
