import { useState } from 'react';
import { ROLES, type Role } from '@/shared/types/roles';
import { Button, ErrorText, Field, Input, Select } from '@/shared/ui/form';
import { LinkIcon, PencilIcon, PlusIcon, TrashIcon } from '@/shared/ui/icons';
import { Card, CardHeader, EmptyState, LoadingState, PageHeader, ROLE_LABELS, RoleBadge, TableCard } from '@/shared/ui/surface';
import type { RoleMapping } from '../api/auth-api';
import { useDeleteRoleMapping, useRoleMappings, useSaveRoleMapping } from '../hooks/use-admin';

/** Feature 01 › Admin › Role mappings: organization position → role. */
export function AdminRoleMappingsPage() {
  const mappings = useRoleMappings();
  const remove = useDeleteRoleMapping();
  const [editing, setEditing] = useState<RoleMapping | null>(null);

  const confirmDelete = (m: RoleMapping) => {
    if (window.confirm(`Delete the mapping "${m.position}" → ${m.role}? People with this position lose the role at their next sign-in.`)) {
      remove.mutate(m.id);
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        title="Role mappings"
        description="Link company positions to roles. Positions are matched ignoring case and extra spaces; changes apply at each person's next sign-in."
      />

      <MappingForm key={editing?.id ?? 'new'} mapping={editing} onDone={() => setEditing(null)} />
      <ErrorText error={remove.error} />

      {mappings.isLoading && <LoadingState label="Loading mappings…" />}
      {mappings.isError && <ErrorText error={mappings.error} />}
      {mappings.data?.length === 0 && (
        <EmptyState
          icon={<LinkIcon />}
          title="No mappings yet"
          description="Nobody gets a role from their position until you add one above."
        />
      )}

      {mappings.data && mappings.data.length > 0 && (
        <TableCard>
          <table className="data-table">
            <thead>
              <tr>
                <th>Position</th>
                <th>Role</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {mappings.data.map((m) => (
                <tr key={m.id} className={editing?.id === m.id ? 'bg-accent/60' : undefined}>
                  <td className="font-medium">{m.position}</td>
                  <td>
                    <RoleBadge role={m.role} />
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(m)} aria-label={`Edit ${m.position}`}>
                        <PencilIcon />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/5 hover:text-destructive"
                        disabled={remove.isPending}
                        onClick={() => confirmDelete(m)}
                        aria-label={`Delete ${m.position}`}
                      >
                        <TrashIcon />
                        Delete
                      </Button>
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

function MappingForm({ mapping, onDone }: { mapping: RoleMapping | null; onDone: () => void }) {
  const [position, setPosition] = useState(mapping?.position ?? '');
  const [role, setRole] = useState<Role>(mapping?.role ?? 'SECURITY');
  const save = useSaveRoleMapping();

  const submit = () =>
    save.mutate(
      { id: mapping?.id, position, role },
      {
        onSuccess: () => {
          setPosition('');
          onDone();
        },
      },
    );

  return (
    <Card className={mapping ? 'border-primary/40 ring-3 ring-primary/10' : undefined}>
      <CardHeader
        title={mapping ? `Edit "${mapping.position}"` : 'Add a mapping'}
        description="Type the position exactly as in the company directory. Everyone with that position gets the role."
      />
      <form
        className="flex flex-wrap items-end gap-3 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (position.trim() && !save.isPending) submit();
        }}
      >
        <Field label="Position" className="min-w-64 flex-1">
          <Input placeholder="e.g. Security Officer" value={position} onChange={(e) => setPosition(e.target.value)} />
        </Field>
        <Field label="Role">
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)} className="min-w-40">
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={!position.trim() || save.isPending}>
            {!mapping && <PlusIcon />}
            {mapping ? 'Save changes' : 'Add mapping'}
          </Button>
          {mapping && <Button onClick={onDone}>Cancel</Button>}
        </div>
      </form>
      {save.error ? (
        <div className="px-5 pb-5">
          <ErrorText error={save.error} />
        </div>
      ) : null}
    </Card>
  );
}
