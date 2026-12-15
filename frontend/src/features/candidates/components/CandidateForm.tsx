import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/utils';
import { officeDateOf, officeTimeOf, officeToday } from '@/shared/lib/time';
import { Button, ErrorText, Field, Input, Select, Textarea } from '@/shared/ui/form';
import { CalendarIcon, CandidatesIcon, FileIcon, ShieldIcon } from '@/shared/ui/icons';
import { Card, Notice } from '@/shared/ui/surface';
import { ID_PROOF_LABELS, type CandidateDetail, type CandidateInput, type VisitSlotInput } from '../api/candidates-api';
import { useDuplicates, useIdProofTypes, useSaveCandidate } from '../hooks/use-candidates';

const LAST4_HINTS: Record<string, string> = {
  AADHAAR: 'Last 4 digits',
  PAN: 'Last 4 characters, e.g. 234F',
  PASSPORT: 'Last 4 letters or digits',
  DRIVING_LICENCE: 'Last 4 letters or digits',
  VOTER_ID: 'Last 4 letters or digits',
};

/** Offered lengths for the interview, in minutes. The API enforces the configured limits (15–240 by default). */
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];
const DEFAULT_DURATION = 60;

/** Duration as "1 h 30 min". */
const durationLabel = (m: number) => [Math.floor(m / 60) && `${Math.floor(m / 60)} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ');

/**
 * The visit this form can schedule or move: the candidate's expected visit, if any.
 * `locked` = it has several rounds or has started, so it is changed from the schedule instead.
 */
function editableVisit(candidate?: CandidateDetail) {
  const visit = candidate?.visits.find((v) => v.status === 'EXPECTED');
  if (!visit) return { slot: null, locked: false };
  const round = visit.interviews[0];
  const locked = visit.interviews.length > 1 || (round !== undefined && round.status !== 'SCHEDULED');
  const slot: VisitSlotInput | null = round
    ? { date: officeDateOf(round.scheduledStartAt), time: officeTimeOf(round.scheduledStartAt), durationMinutes: round.durationMinutes }
    : null;
  return { slot, locked };
}

interface Props {
  candidate?: CandidateDetail;
  onSaved: (id: string) => void;
  onCancel: () => void;
}

/** Create or edit a candidate (02). Required: name, phone, position. ID proof is optional here. */
export function CandidateForm({ candidate, onSaved, onCancel }: Props) {
  const [form, setForm] = useState<CandidateInput>({
    fullName: candidate?.fullName ?? '',
    phone: candidate?.phone ?? '',
    email: candidate?.email ?? '',
    positionApplied: candidate?.positionApplied ?? '',
    idProofType: candidate?.idProofType ?? '',
    idProofLast4: candidate?.idProofLast4 ?? '',
    notes: candidate?.notes ?? '',
  });
  const existingVisit = useMemo(() => editableVisit(candidate), [candidate]);
  const [visit, setVisit] = useState<VisitSlotInput>(
    existingVisit.slot ?? { date: '', time: '', durationMinutes: DEFAULT_DURATION },
  );
  const setVisitField = <K extends keyof VisitSlotInput>(field: K) => (value: VisitSlotInput[K]) =>
    setVisit((v) => ({ ...v, [field]: value }));
  // Date and time go together: both empty (no visit) or both filled.
  const visitIncomplete = Boolean(visit.date) !== Boolean(visit.time);
  const visitChanged =
    Boolean(visit.date && visit.time) &&
    (!existingVisit.slot ||
      visit.date !== existingVisit.slot.date ||
      visit.time !== existingVisit.slot.time ||
      visit.durationMinutes !== existingVisit.slot.durationMinutes);
  const idTypes = useIdProofTypes();
  const duplicates = useDuplicates({ phone: form.phone, email: form.email ?? '', excludeId: candidate?.id });
  const save = useSaveCandidate();

  const set = (field: keyof CandidateInput) => (value: string) => setForm((f) => ({ ...f, [field]: value }));
  const orNull = (v: string | null) => (v && v.trim() ? v.trim() : null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(
      {
        id: candidate?.id,
        body: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          positionApplied: form.positionApplied.trim(),
          email: orNull(form.email),
          idProofType: orNull(form.idProofType),
          idProofLast4: orNull(form.idProofLast4),
          notes: orNull(form.notes),
          ...(visitChanged && !existingVisit.locked && { visit }),
        },
      },
      { onSuccess: (res) => onSaved(res.candidate.id) },
    );
  };

  const canSubmit =
    form.fullName.trim() && form.phone.trim() && form.positionApplied.trim() && !visitIncomplete && !save.isPending;

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-5">
      <Section icon={<CandidatesIcon />} title="Candidate details" className="sm:grid-cols-2">
        <Field label="Full name" required>
          <Input value={form.fullName} maxLength={200} onChange={(e) => set('fullName')(e.target.value)} autoFocus />
        </Field>
        <Field label="Position applied for" required>
          <Input value={form.positionApplied} maxLength={200} onChange={(e) => set('positionApplied')(e.target.value)} />
        </Field>
        <Field label="Phone" required hint="10-digit numbers are read as Indian numbers; add + and the country code otherwise">
          <Input type="tel" value={form.phone} maxLength={30} onChange={(e) => set('phone')(e.target.value)} />
        </Field>
        <Field label="Email">
          <Input type="email" value={form.email ?? ''} maxLength={254} onChange={(e) => set('email')(e.target.value)} />
        </Field>
      </Section>

      {duplicates.data && duplicates.data.length > 0 && (
        <Notice tone="warning" title="A candidate with the same phone or email already exists">
          <p className="text-muted-foreground">You can still save: people sometimes return for a different role.</p>
          <ul className="mt-1 list-disc pl-5">
            {duplicates.data.map((d) => (
              <li key={d.id}>
                <Link to={`/candidates/${d.id}`} className="font-medium text-primary underline" target="_blank">
                  {d.fullName}
                </Link>{' '}
                · {d.positionApplied} · same {d.matchedOn.join(' and ')}
                {d.isArchived && ' · archived'}
              </li>
            ))}
          </ul>
        </Notice>
      )}

      <Section
        icon={<ShieldIcon />}
        title="Government ID proof"
        description="Optional. Security records it at entry if it's missing."
        className="sm:grid-cols-2"
      >
        <Field label="ID type">
          <Select
            value={form.idProofType ?? ''}
            onChange={(e) => set('idProofType')(e.target.value)}
            disabled={idTypes.isLoading}
            className="w-full"
          >
            <option value="">Not provided</option>
            {(idTypes.data ?? []).map((t) => (
              <option key={t} value={t}>
                {ID_PROOF_LABELS[t] ?? t}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Last 4 characters of the ID"
          hint={`${form.idProofType ? LAST4_HINTS[form.idProofType] ?? 'Last 4 characters' : 'Choose a type first'}. Never the full number.`}
        >
          <Input
            value={form.idProofLast4 ?? ''}
            maxLength={4}
            disabled={!form.idProofType}
            autoComplete="off"
            className="w-28 uppercase tracking-widest"
            onChange={(e) => set('idProofLast4')(e.target.value.toUpperCase())}
          />
        </Field>
      </Section>

      <Section
        icon={<CalendarIcon />}
        title="Visit date and time"
        description="Optional. Times are in office time."
        className="sm:grid-cols-3"
      >
        {existingVisit.locked ? (
          <p className="text-sm text-muted-foreground sm:col-span-3">
            This visit has several rounds or has already started, so it can't be moved from here.
          </p>
        ) : (
          <>
            <Field label="Date">
              <Input
                type="date"
                min={officeToday()}
                value={visit.date}
                onChange={(e) => setVisitField('date')(e.target.value)}
                className="w-full"
              />
            </Field>
            <Field label="Time">
              <Input
                type="time"
                step={300}
                value={visit.time}
                onChange={(e) => setVisitField('time')(e.target.value)}
                className="w-full"
              />
            </Field>
            <Field label="Duration">
              <Select
                value={visit.durationMinutes}
                onChange={(e) => setVisitField('durationMinutes')(Number(e.target.value))}
                className="w-full"
              >
                {[...new Set([...DURATIONS, visit.durationMinutes])].sort((a, b) => a - b).map((m) => (
                  <option key={m} value={m}>
                    {durationLabel(m)}
                  </option>
                ))}
              </Select>
            </Field>
            <p className={`text-xs sm:col-span-3 ${visitIncomplete ? 'text-destructive' : 'text-muted-foreground'}`}>
              {visitIncomplete
                ? 'Choose both a date and a time, or clear both.'
                : existingVisit.slot
                  ? 'Changing these moves the expected visit.'
                  : 'Creates an expected visit. Interviewers are assigned to it later.'}
            </p>
          </>
        )}
      </Section>

      <Section icon={<FileIcon />} title="Notes">
        <Field label="Notes">
          <Textarea value={form.notes ?? ''} maxLength={2000} onChange={(e) => set('notes')(e.target.value)} className="w-full" />
        </Field>
      </Section>

      <ErrorText error={save.error} />
      <div className="sticky bottom-0 z-10 flex gap-2 border-t bg-background/90 py-4 backdrop-blur">
        <Button type="submit" variant="primary" size="lg" disabled={!canSubmit}>
          {save.isPending ? 'Saving…' : candidate ? 'Save changes' : 'Create candidate'}
        </Button>
        <Button size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** A titled card that groups related fields. */
function Section({
  icon,
  title,
  description,
  className,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">{icon}</span>
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className={cn('grid gap-4', className)}>{children}</div>
    </Card>
  );
}
