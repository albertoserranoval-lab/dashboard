// Utilidades de fecha. Las fechas "de calendario" se guardan como 'AAAA-MM-DD' en hora local;
// los instantes (sesiones, creación) como milisegundos desde 1970.
const pad = (n) => String(n).padStart(2, '0');

export const isoDate = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
export const isoTime = (ms) => {
  const x = new Date(ms);
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
export const parseDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const isValidDate = (s) =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDate(parseDate(s)) === s;
export const isValidTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};
/** Lunes a las 00:00 de la semana que contiene la fecha. */
export const weekStart = (date = new Date()) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return addDays(d, -((d.getDay() + 6) % 7));
};
export const dayDiff = (a, b) => Math.round((parseDate(a) - parseDate(b)) / 86400000);

const fmt = (opts) => new Intl.DateTimeFormat('es-ES', opts);
const LONG = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const MEDIUM = fmt({ day: 'numeric', month: 'short' });
const FULL = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const WEEKDAY = fmt({ weekday: 'long' });
const MONTH = fmt({ month: 'long', year: 'numeric' });
const MONTH_SHORT = fmt({ month: 'short' });

const asDate = (v) => (typeof v === 'string' ? parseDate(v) : new Date(v));
export const longDate = (v) => LONG.format(asDate(v));
export const fullDate = (v) => FULL.format(asDate(v));
export const weekdayName = (v) => WEEKDAY.format(asDate(v));
export const monthName = (v) => MONTH.format(asDate(v));
export const monthShort = (v) => MONTH_SHORT.format(asDate(v)).replace('.', '');
export const shortDate = (v) => {
  const d = asDate(v);
  return (d.getFullYear() === new Date().getFullYear() ? MEDIUM : FULL).format(d);
};
export const relativeDate = (iso) => {
  const diff = dayDiff(iso, isoDate());
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Mañana';
  if (diff === -1) return 'Ayer';
  return shortDate(iso);
};
export const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** 0 → "0 min", 45 → "45 s", 3900 → "1 h 5 min" */
export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s === 0) return '0 min';
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
export const formatClock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
