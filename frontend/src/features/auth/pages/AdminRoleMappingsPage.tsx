import { useState } from 'react';
import { ROLES, type Role } from '@/shared/types/roles';
import type { RoleMapping } from '../api/auth-api';
import { Button, ErrorText, Input, Select } from '../components/form';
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
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Role mappings</h1>
        <p className="text-sm text-muted-foreground">
          Positions are matched ignoring case and extra spaces. Changes apply at each person's next sign-in.
        </p>
      </div>

      <MappingForm key={editing?.id ?? 'new'} mapping={editing} onDone={() => setEditing(null)} />
      <ErrorText error={remove.error} />

      {mappings.isLoading && <p className="text-muted-foreground">Loading mappings…</p>}
      {mappings.isError && <ErrorText error={mappings.error} />}
      {mappings.data?.length === 0 && <p className="text-muted-foreground">No mappings yet. Nobody gets a role from their position.</p>}

      {mappings.data && mappings.data.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-2">Position</th>
                <th className="p-2">Role</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {mappings.data.map((m) => (
                <tr key={m.id} className="border-t">
                  <td className="p-2">{m.position}</td>
                  <td className="p-2">{m.role}</td>
                  <td className="space-x-2 p-2 text-right">
                    <Button onClick={() => setEditing(m)}>Edit</Button>
                    <Button variant="danger" disabled={remove.isPending} onClick={() => confirmDelete(m)}>
                      Delete
                    </Button>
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
    <div className="space-y-2 rounded-md border p-4">
      <p className="font-medium">{mapping ? `Edit "${mapping.position}"` : 'Add a mapping'}</p>
      <div className="flex flex-wrap gap-2">
        <Input
          className="min-w-72 flex-1"
          placeholder="Position exactly as in the company directory, e.g. Security Officer"
          value={position}
          onChange={(e) => setPosition(e.target.value)}
        />
        <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </Select>
        <Button variant="primary" disabled={!position.trim() || save.isPending} onClick={submit}>
          {mapping ? 'Save' : 'Add'}
        </Button>
        {mapping && <Button onClick={onDone}>Cancel</Button>}
      </div>
      <ErrorText error={save.error} />
    </div>
  );
}
