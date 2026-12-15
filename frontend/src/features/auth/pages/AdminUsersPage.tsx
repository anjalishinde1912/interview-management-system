import { useState } from 'react';
import { useAuth } from '@/shared/auth/useAuth';
import { formatOfficeDateTime } from '@/shared/lib/time';
import { ROLES, type Role } from '@/shared/types/roles';
import { Button, ErrorText, Field, Input, Select } from '@/shared/ui/form';
import { SearchIcon, UserCogIcon } from '@/shared/ui/icons';
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  LoadingState,
  PageHeader,
  ROLE_LABELS,
  RoleBadge,
  TableCard,
} from '@/shared/ui/surface';
import type { AdminUser, UserFilters } from '../api/auth-api';
import { useSetActive, useSetRoleOverride, useUsers } from '../hooks/use-admin';

/** Feature 01 › Admin › Users: role source, admin override (reason required), deactivate. */
export function AdminUsersPage() {
  const { user: me } = useAuth();
  const [filters, setFilters] = useState<UserFilters>({});
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const users = useUsers(filters);
  const setActive = useSetActive();

  const toggleActive = (u: AdminUser) => {
    if (u.isActive && !window.confirm(`Deactivate ${u.name}? They are signed out at once.`)) return;
    setActive.mutate({ id: u.id, isActive: !u.isActive });
  };

  return (
    <section className="space-y-6">
      <PageHeader
        title="Users"
        description="Roles come from each person's position at sign-in. An override wins until you clear it."
      />

      <Card className="flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-60 flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search name, email or position"
            aria-label="Search users"
            className="w-full pl-9"
            value={filters.search ?? ''}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value || undefined }))}
          />
        </div>
        <Select
          aria-label="Role"
          value={filters.role ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, role: (e.target.value || undefined) as UserFilters['role'] }))}
        >
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
          <option value="NONE">No role</option>
        </Select>
        <Select
          aria-label="Status"
          value={filters.active === undefined ? '' : String(filters.active)}
          onChange={(e) =>
            setFilters((f) => ({ ...f, active: e.target.value === '' ? undefined : e.target.value === 'true' }))
          }
        >
          <option value="">Active and inactive</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
      </Card>

      {editing && <RoleOverridePanel user={editing} onClose={() => setEditing(null)} />}
      <ErrorText error={setActive.error} />

      {users.isLoading && <LoadingState label="Loading users…" />}
      {users.isError && <ErrorText error={users.error} />}
      {users.data?.length === 0 && (
        <EmptyState icon={<SearchIcon />} title="No users found" description="No users match these filters." />
      )}

      {users.data && users.data.length > 0 && (
        <TableCard>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Position</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last sign-in</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id} className={editing?.id === u.id ? 'bg-accent/60' : undefined}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} />
                      <div className="min-w-0">
                        <div className="font-semibold">
                          {u.name}
                          {u.id === me?.id && <span className="ml-2 text-xs font-medium text-muted-foreground">(you)</span>}
                        </div>
                        <div className="truncate text-muted-foreground">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>{u.position ?? <span className="text-muted-foreground">—</span>}</td>
                  <td>
                    <div className="space-y-1">
                      <RoleBadge role={u.role} />
                      <div className="max-w-52 text-xs text-muted-foreground">
                        {u.roleSource === 'OVERRIDE' ? `Override: ${u.roleOverrideReason ?? ''}` : 'From position'}
                      </div>
                    </div>
                  </td>
                  <td>
                    {u.isActive ? (
                      <Badge tone="success" dot>
                        Active
                      </Badge>
                    ) : (
                      <Badge tone="danger" dot>
                        Inactive
                      </Badge>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {u.lastLoginAt ? formatOfficeDateTime(u.lastLoginAt) : 'Never'}
                  </td>
                  <td>
                    {u.id !== me?.id && (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => setEditing(u)}>
                          Change role
                        </Button>
                        <Button
                          size="sm"
                          variant={u.isActive ? 'danger' : 'outline'}
                          disabled={setActive.isPending}
                          onClick={() => toggleActive(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    )}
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

const USE_MAPPING = 'MAPPING';

function RoleOverridePanel({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [choice, setChoice] = useState<Role | typeof USE_MAPPING>(
    user.roleSource === 'OVERRIDE' && user.role ? user.role : USE_MAPPING,
  );
  const [reason, setReason] = useState('');
  const save = useSetRoleOverride();

  const submit = () =>
    save.mutate(
      { id: user.id, role: choice === USE_MAPPING ? null : choice, reason },
      { onSuccess: onClose },
    );

  return (
    <Card className="border-primary/40 ring-3 ring-primary/10">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <UserCogIcon className="size-5 text-primary" />
            Change role for {user.name}
          </span>
        }
        description="Overrides are kept in the audit log with your reason."
      />
      <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,16rem)_1fr]">
        <Field label="New role">
          <Select value={choice} onChange={(e) => setChoice(e.target.value as Role | typeof USE_MAPPING)}>
            <option value={USE_MAPPING}>Use position mapping (clear override)</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                Override: {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Reason" required hint="At least 3 characters.">
          <Input
            placeholder="e.g. Covering the security desk this week"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
      </div>
      <div className="space-y-3 px-5 pb-5">
        <ErrorText error={save.error} />
        <div className="flex gap-2">
          <Button variant="primary" disabled={reason.trim().length < 3 || save.isPending} onClick={submit}>
            Save role
          </Button>
          <Button onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Card>
  );
}
