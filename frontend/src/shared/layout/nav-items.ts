import type { ComponentType, SVGProps } from 'react';
import { CandidatesIcon, DashboardIcon, LinkIcon, UserCogIcon } from '@/shared/ui/icons';
import { ROLES, type Role } from '@/shared/types/roles';

export interface NavItem {
  to: string;
  label: string;
  roles: readonly Role[];
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Sidebar group heading; items without one go in the main group. */
  group?: 'Admin';
}

/** Role-based navigation (feature 01). Add an entry when a feature's page is routed. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', roles: ROLES, icon: DashboardIcon },
  { to: '/candidates', label: 'Candidates', roles: ['HR', 'ADMIN', 'INTERVIEWER'], icon: CandidatesIcon },
  { to: '/admin/users', label: 'Users', roles: ['ADMIN'], icon: UserCogIcon, group: 'Admin' },
  { to: '/admin/role-mappings', label: 'Role mappings', roles: ['ADMIN'], icon: LinkIcon, group: 'Admin' },
];
