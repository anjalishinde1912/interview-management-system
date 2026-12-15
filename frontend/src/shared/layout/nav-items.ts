import { ROLES, type Role } from '@/shared/types/roles';

export interface NavItem {
  to: string;
  label: string;
  roles: readonly Role[];
}

/** Role-based navigation (feature 01). Add an entry when a feature's page is routed. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', roles: ROLES },
  { to: '/candidates', label: 'Candidates', roles: ['HR', 'ADMIN', 'INTERVIEWER'] },
  { to: '/admin/users', label: 'Users', roles: ['ADMIN'] },
  { to: '/admin/role-mappings', label: 'Role mappings', roles: ['ADMIN'] },
];
