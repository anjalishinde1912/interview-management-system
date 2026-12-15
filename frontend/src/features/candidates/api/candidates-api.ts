import { api, apiUrl } from '@/shared/api/client';

/** Mirrors the API in backend/src/modules/candidates (feature 02). */

export const ID_PROOF_LABELS: Record<string, string> = {
  AADHAAR: 'Aadhaar',
  PAN: 'PAN',
  PASSPORT: 'Passport',
  DRIVING_LICENCE: 'Driving licence',
  VOTER_ID: 'Voter ID',
};

export const VISIT_STATUSES = ['EXPECTED', 'IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED'] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];

export const VISIT_STATUS_LABELS: Record<VisitStatus | 'NONE', string> = {
  EXPECTED: 'Expected',
  IN: 'Inside',
  COMPLETED: 'Completed',
  NO_SHOW: 'No-show',
  CANCELLED: 'Cancelled',
  NONE: 'No visit',
};

export type FileKind = 'resume' | 'photo';

export interface CandidateListItem {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  positionApplied: string;
  isArchived: boolean;
  hasPhoto: boolean;
  visit: { id: string; scheduledDate: string; status: VisitStatus } | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Panelist {
  interviewerId: string;
  name: string;
  isLead: boolean;
}

export interface Round {
  id: string;
  roundNumber: number;
  title: string;
  scheduledStartAt: string;
  durationMinutes: number;
  scheduledEndAt: string;
  expectedStartAt: string;
  expectedEndAt: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  panelists: Panelist[];
}

export interface CandidateVisit {
  id: string;
  scheduledDate: string;
  status: VisitStatus;
  outcome: string | null;
  entryAt: string | null;
  exitAt: string | null;
  lateByMinutes: number | null;
  interviews: Round[];
}

export interface CandidateDetail {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  positionApplied: string;
  idProofType: string | null;
  idProofLast4: string | null;
  notes: string | null;
  isArchived: boolean;
  hasPhoto: boolean;
  hasResume: boolean;
  restricted: boolean;
  latestVisitStatus: VisitStatus | null;
  createdAt: string;
  updatedAt: string;
  visits: CandidateVisit[];
}

export interface DuplicateMatch {
  id: string;
  fullName: string;
  positionApplied: string;
  isArchived: boolean;
  matchedOn: ('phone' | 'email')[];
}

/** When the candidate is expected, in the office time zone. Saved as the visit and its first round. */
export interface VisitSlotInput {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 24-hour */
  time: string;
  durationMinutes: number;
}

export interface CandidateInput {
  fullName: string;
  phone: string;
  email: string | null;
  positionApplied: string;
  idProofType: string | null;
  idProofLast4: string | null;
  notes: string | null;
  /** Optional: schedule the visit (create) or move it (edit). */
  visit?: VisitSlotInput;
}

export interface CandidateFilters {
  search?: string;
  status?: VisitStatus | 'NONE';
  date?: string;
  archived?: boolean;
  page: number;
  pageSize: number;
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') search.set(k, String(v));
  const s = search.toString();
  return s ? `?${s}` : '';
};

export const candidatesApi = {
  list: (f: CandidateFilters) => api.get<Page<CandidateListItem>>(`/candidates${qs({ ...f })}`),
  get: (id: string) => api.get<CandidateDetail>(`/candidates/${id}`),
  idProofTypes: () => api.get<string[]>('/candidates/id-proof-types'),
  duplicates: (p: { phone?: string; email?: string; excludeId?: string }) =>
    api.get<DuplicateMatch[]>(`/candidates/duplicates${qs(p)}`),
  create: (body: CandidateInput) =>
    api.post<{ candidate: CandidateDetail; duplicates: DuplicateMatch[] }>('/candidates', body),
  update: (id: string, body: Partial<CandidateInput>) =>
    api.patch<{ candidate: CandidateDetail; duplicates: DuplicateMatch[] }>(`/candidates/${id}`, body),
  archive: (id: string) => api.post<CandidateDetail>(`/candidates/${id}/archive`),
  upload: (id: string, kind: FileKind, file: File) => {
    const form = new FormData();
    form.set('kind', kind);
    form.set('file', file);
    return api.postForm<CandidateDetail>(`/candidates/${id}/files`, form);
  },
  /** Served by the API after an access check; `v` busts the browser cache after a new upload. */
  fileUrl: (id: string, kind: FileKind, v?: string) => apiUrl(`/candidates/${id}/files/${kind}${v ? `?v=${encodeURIComponent(v)}` : ''}`),
};
