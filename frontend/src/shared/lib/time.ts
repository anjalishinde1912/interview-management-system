/** The API stores and returns UTC; the UI always shows the office time zone. */
export const OFFICE_TIMEZONE = import.meta.env.VITE_OFFICE_TIMEZONE ?? 'Asia/Kolkata';

const timeFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: OFFICE_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
});

const dateTimeFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: OFFICE_TIMEZONE,
  dateStyle: 'medium',
  timeStyle: 'short',
});

const dateOnlyFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', dateStyle: 'medium' });

/** A calendar date with no time ("2026-12-15", e.g. a visit's scheduled date). Never shifted by time zone. */
export function formatDate(value: string): string {
  return dateOnlyFormat.format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
}

/** Today's date in the office time zone as YYYY-MM-DD. */
export function officeToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: OFFICE_TIMEZONE }).format(new Date());
}

export function formatOfficeTime(value: string | Date): string {
  return timeFormat.format(new Date(value));
}

export function formatOfficeDateTime(value: string | Date): string {
  return dateTimeFormat.format(new Date(value));
}

const officeDateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: OFFICE_TIMEZONE });
const officeHHmmFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: OFFICE_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** The office date of an instant, as YYYY-MM-DD (for a date input). */
export function officeDateOf(value: string | Date): string {
  return officeDateFormat.format(new Date(value));
}

/** The office time of an instant, as HH:mm (for a time input). */
export function officeTimeOf(value: string | Date): string {
  return officeHHmmFormat.format(new Date(value));
}
