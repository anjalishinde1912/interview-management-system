/**
 * Office-time-zone helpers. The API stores UTC; people type dates and times in the office time zone
 * (OFFICE_TIMEZONE, e.g. Asia/Kolkata). Uses Intl only, so no date library is needed.
 */

/** Minutes the zone is ahead of UTC at the given instant (e.g. +330 for Asia/Kolkata). */
function offsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - instant.getTime()) / 60_000);
}

/**
 * The UTC instant for a wall-clock date and time in the office time zone.
 * `date` is YYYY-MM-DD and `time` is HH:mm (24-hour).
 */
export function officeLocalToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wallAsUtc = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes settle the offset on days the zone changes its clocks.
  let instant = new Date(wallAsUtc - offsetMinutes(new Date(wallAsUtc), timeZone) * 60_000);
  instant = new Date(wallAsUtc - offsetMinutes(instant, timeZone) * 60_000);
  return instant;
}

/** A date-only value (YYYY-MM-DD) as stored in a Postgres `date` column. */
export function dateOnly(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}
