import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Role } from '@/shared/types/roles';
import { authApi, type UserFilters } from '../api/auth-api';

const USERS_KEY = ['admin', 'users'] as const;
const MAPPINGS_KEY = ['admin', 'role-mappings'] as const;

export function useUsers(filters: UserFilters) {
  return useQuery({ queryKey: [...USERS_KEY, filters], queryFn: () => authApi.listUsers(filters) });
}

export function useSetRoleOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; role: Role | null; reason: string }) =>
      authApi.setRoleOverride(v.id, { role: v.role, reason: v.reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  });
}

export function useSetActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; isActive: boolean; reason?: string }) =>
      authApi.setActive(v.id, { isActive: v.isActive, reason: v.reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  });
}

export function useRoleMappings() {
  return useQuery({ queryKey: MAPPINGS_KEY, queryFn: authApi.listRoleMappings });
}

export function useSaveRoleMapping() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id?: string; position: string; role: Role }) =>
      v.id
        ? authApi.updateRoleMapping(v.id, { position: v.position, role: v.role })
        : authApi.createRoleMapping({ position: v.position, role: v.role }),
    onSuccess: () => qc.invalidateQueries({ queryKey: MAPPINGS_KEY }),
  });
}

export function useDeleteRoleMapping() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => authApi.deleteRoleMapping(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: MAPPINGS_KEY }),
  });
}
