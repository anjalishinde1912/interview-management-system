import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocketEvent } from '@/shared/socket/useSocketEvent';
import {
  candidatesApi,
  type CandidateFilters,
  type CandidateInput,
  type FileKind,
} from '../api/candidates-api';

const KEY = ['candidates'] as const;

export function useCandidates(filters: CandidateFilters) {
  return useQuery({
    queryKey: [...KEY, 'list', filters],
    queryFn: () => candidatesApi.list(filters),
    placeholderData: keepPreviousData,
  });
}

export function useCandidate(id: string) {
  return useQuery({ queryKey: [...KEY, 'detail', id], queryFn: () => candidatesApi.get(id) });
}

export function useIdProofTypes() {
  return useQuery({ queryKey: [...KEY, 'id-proof-types'], queryFn: candidatesApi.idProofTypes, staleTime: 5 * 60_000 });
}

/** Warn-only duplicate check. Runs once the phone or email looks complete. */
export function useDuplicates(params: { phone: string; email: string; excludeId?: string }) {
  const phone = params.phone.replace(/\D/g, '').length >= 8 ? params.phone : '';
  const email = /.+@.+\..+/.test(params.email) ? params.email : '';
  return useQuery({
    queryKey: [...KEY, 'duplicates', phone, email, params.excludeId],
    queryFn: () => candidatesApi.duplicates({ phone: phone || undefined, email: email || undefined, excludeId: params.excludeId }),
    enabled: Boolean(phone || email),
    staleTime: 30_000,
  });
}

/** Refetch when someone else changes a candidate (socket event from the API). */
export function useCandidateLiveUpdates() {
  const qc = useQueryClient();
  useSocketEvent('candidate.updated', () => void qc.invalidateQueries({ queryKey: KEY }));
}

export function useSaveCandidate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id?: string; body: CandidateInput }) =>
      v.id ? candidatesApi.update(v.id, v.body) : candidatesApi.create(v.body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useArchiveCandidate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => candidatesApi.archive(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUploadCandidateFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; kind: FileKind; file: File }) => candidatesApi.upload(v.id, v.kind, v.file),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
