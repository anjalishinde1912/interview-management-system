import { useState } from 'react';
import { useAuth } from '@/shared/auth/useAuth';
import { formatOfficeDateTime } from '@/shared/lib/time';
import { ROLES, type Role } from '@/shared/types/roles';
import type { AdminUser, UserFilters } from '../api/auth-api';
import { Button, ErrorText, Input, Select } from '../components/form';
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
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="text-sm text-muted-foreground">
          Roles come from each person's position at sign-in. An override wins until you clear it.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Search name, email or position"
          className="w-72"
          value={filters.search ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value || undefined }))}
        />
        <Select
          value={filters.role ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, role: (e.target.value || undefined) as UserFilters['role'] }))}
        >
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
          <option value="NONE">No role</option>
        </Select>
        <Select
          value={filters.active === undefined ? '' : String(filters.active)}
          onChange={(e) =>
            setFilters((f) => ({ ...f, active: e.target.value === '' ? undefined : e.target.value === 'true' }))
          }
        >
          <option value="">Active and inactive</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
      </div>

      {editing && <RoleOverridePanel user={editing} onClose={() => setEditing(null)} />}
      <ErrorText error={setActive.error} />

      {users.isLoading && <p className="text-muted-foreground">Loading users…</p>}
      {users.isError && <ErrorText error={users.error} />}
      {users.data?.length === 0 && <p className="text-muted-foreground">No users match these filters.</p>}

      {users.data && users.data.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Position</th>
                <th className="p-2">Role</th>
                <th className="p-2">Status</th>
                <th className="p-2">Last sign-in</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id} className="border-t align-top">
                  <td className="p-2">
                    <div className="font-medium">{u.name}</div>
                    <div className="text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="p-2">{u.position ?? <span className="text-muted-foreground">—</span>}</td>
                  <td className="p-2">
                    {u.role ?? <span className="text-destructive">No role</span>}
                    <div className="text-xs text-muted-foreground">
                      {u.roleSource === 'OVERRIDE' ? `Override: ${u.roleOverrideReason ?? ''}` : 'From position'}
                    </div>
                  </td>
                  <td className="p-2">{u.isActive ? 'Active' : <span className="text-destructive">Inactive</span>}</td>
                  <td className="p-2">{u.lastLoginAt ? formatOfficeDateTime(u.lastLoginAt) : '—'}</td>
                  <td className="space-x-2 whitespace-nowrap p-2 text-right">
                    {u.id !== me?.id && (
                      <>
                        <Button onClick={() => setEditing(u)}>Change role</Button>
                        <Button
                          variant={u.isActive ? 'danger' : 'outline'}
                          disabled={setActive.isPending}
                          onClick={() => toggleActive(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
    <div className="space-y-3 rounded-md border bg-muted/40 p-4">
      <p className="font-medium">Change role for {user.name}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={choice} onChange={(e) => setChoice(e.target.value as Role | typeof USE_MAPPING)}>
          <option value={USE_MAPPING}>Use position mapping (clear override)</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>Override: {r}</option>
          ))}
        </Select>
        <Input
          className="min-w-72 flex-1"
          placeholder="Reason (required, kept in the audit log)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      <ErrorText error={save.error} />
      <div className="flex gap-2">
        <Button variant="primary" disabled={reason.trim().length < 3 || save.isPending} onClick={submit}>
          Save
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}
