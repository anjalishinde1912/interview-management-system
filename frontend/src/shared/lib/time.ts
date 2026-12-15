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

export function formatOfficeTime(value: string | Date): string {
  return timeFormat.format(new Date(value));
}

export function formatOfficeDateTime(value: string | Date): string {
  return dateTimeFormat.format(new Date(value));
}
