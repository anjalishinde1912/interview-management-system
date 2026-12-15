import type { Prisma } from '@prisma/client';

export interface AuditEntry {
  type: string;
  /** null = the system (for example the position sync at login). */
  actorUserId: string | null;
  subjectUserId?: string | null;
  data?: Prisma.InputJsonValue;
}

/**
 * Writes an AuditLog row for changes not tied to a visit (role changes, mappings, settings).
 * Call it with the transaction client so the audit row commits together with the change.
 */
export async function writeAudit(tx: Prisma.TransactionClient, entry: AuditEntry): Promise<void> {
  await tx.auditLog.create({
    data: {
      type: entry.type,
      actorUserId: entry.actorUserId,
      subjectUserId: entry.subjectUserId ?? null,
      data: entry.data,
    },
  });
}
