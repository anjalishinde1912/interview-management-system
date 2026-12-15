import { api } from '@/shared/api/client';
import type { CurrentUser } from '@/shared/auth/auth-context';
import type { Role } from '@/shared/types/roles';

export interface LoginOptions {
  sso: boolean;
  devLogin: boolean;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  position: string | null;
  role: Role | null;
  roleSource: 'MAPPED' | 'OVERRIDE';
  roleOverrideReason: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface RoleMapping {
  id: string;
  position: string;
  role: Role;
  updatedAt: string;
}

export interface UserFilters {
  search?: string;
  role?: Role | 'NONE';
  active?: boolean;
}

export const authApi = {
  options: () => api.get<LoginOptions>('/auth/options'),
  /** Dev only: whether an account exists, so the form shows Login or Sign up. */
  devLoginCheck: (body: { email: string }) =>
    api.post<{ exists: boolean; name: string | null }>('/auth/dev-login/check', body),
  /** Dev only: login sends just the email; sign up also sends name and position. */
  devLogin: (body: { email: string; name?: string; position?: string }) =>
    api.post<CurrentUser>('/auth/dev-login', body),

  listUsers: (filters: UserFilters) => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.role) params.set('role', filters.role);
    if (filters.active !== undefined) params.set('active', String(filters.active));
    const qs = params.toString();
    return api.get<AdminUser[]>(`/users${qs ? `?${qs}` : ''}`);
  },
  setRoleOverride: (id: string, body: { role: Role | null; reason: string }) =>
    api.patch<AdminUser>(`/users/${id}/role-override`, body),
  setActive: (id: string, body: { isActive: boolean; reason?: string }) =>
    api.patch<AdminUser>(`/users/${id}/active`, body),

  listRoleMappings: () => api.get<RoleMapping[]>('/role-mappings'),
  createRoleMapping: (body: { position: string; role: Role }) =>
    api.post<RoleMapping>('/role-mappings', body),
  updateRoleMapping: (id: string, body: { position?: string; role?: Role }) =>
    api.patch<RoleMapping>(`/role-mappings/${id}`, body),
  deleteRoleMapping: (id: string) => api.delete<void>(`/role-mappings/${id}`),
};
