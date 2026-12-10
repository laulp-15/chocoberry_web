function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function startOfToday() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
}

/** Fecha de hoy en formato ISO. */
export function todayISO() {
  return toISO(startOfToday());
}

/** Fecha de hoy + N días (puede ser negativo), en formato ISO. */
export function addDaysISO(days) {
  const d = startOfToday();
  d.setDate(d.getDate() + days);
  return toISO(d);
}
