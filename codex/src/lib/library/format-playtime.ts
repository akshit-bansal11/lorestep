/** "2 h 5 m", "45 m" or "3 h"; minutes are whole and above zero. */
function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} m`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} m`;
}

/** "Played 2 h 5 m · Today 45 m"; each part only when above zero, "" when neither is. */
export function formatPlaytime(totalMinutes: number, todayMinutes: number): string {
  const parts: string[] = [];
  if (totalMinutes > 0) parts.push(`Played ${duration(totalMinutes)}`);
  if (todayMinutes > 0) parts.push(`Today ${duration(todayMinutes)}`);
  return parts.join(" · ");
}
