const DATE_INPUT = /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/;

/** "2026-12-18" from <input type="date"> to an ISO instant at local noon, or null when empty or not a real date. */
export function dateInputToIso(value: string): string | null {
  const match = DATE_INPUT.exec(value);
  if (match?.groups === undefined) return null;
  const year = Number(match.groups.year);
  const month = Number(match.groups.month);
  const day = Number(match.groups.day);
  const date = new Date(year, month - 1, day, 12);
  const real =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return real ? date.toISOString() : null;
}

/** An ISO instant to the value an <input type="date"> takes, in local time; "" for null or garbage. */
export function isoToDateInput(iso: string | null): string {
  if (iso === null) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
