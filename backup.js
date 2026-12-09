// Formato de copia de seguridad: exportación, validación estricta y restauración.
import { APP_VERSION } from './config.js';
import { SCHEMA_VERSION, getState, normalize, replaceAll, readSnapshot, commit } from './storage.js';
import { isoDate, isoTime } from './dates.js';

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export function buildBackup(now = Date.now()) {
  return { app: 'folio', schemaVersion: SCHEMA_VERSION, appVersion: APP_VERSION, exportedAt: now, data: getState() };
}

export function backupFile() {
  const now = Date.now();
  const name = `folio-backup-${isoDate(now)}-${isoTime(now).replace(':', '')}.json`;
  const text = JSON.stringify(buildBackup(now), null, 2);
  return { name, text, now };
}

export const markBackedUp = (when) => commit((s) => { s.settings.lastBackupAt = when; });

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Devuelve { ok, errors } o { ok, data, exportedAt, warnings }. No modifica nada. */
export function parseBackup(text) {
  const fail = (...errors) => ({ ok: false, errors });
  if (text.length > MAX_BACKUP_BYTES) return fail('El archivo es demasiado grande para ser un backup de fōlio.');
  let file;
  try {
    file = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return fail('El archivo no es un JSON válido. Puede estar incompleto o ser de otro tipo.');
  }
  if (!isObject(file) || file.app !== 'folio') return fail('El archivo no es un backup de fōlio.');
  if (!Number.isInteger(file.schemaVersion) || file.schemaVersion < 1) return fail('El backup no indica una versión de datos válida.');
  if (file.schemaVersion > SCHEMA_VERSION) return fail('El backup se creó con una versión más reciente de fōlio. Actualiza la aplicación.');
  const data = file.data;
  if (!isObject(data)) return fail('El backup no contiene datos.');

  const errors = [];
  const required = {
    subjects: { name: 'string' },
    tasks: { title: 'string', date: 'string' },
    sessions: { start: 'number', end: 'number', duration: 'number' },
    reviews: { title: 'string' },
  };
  const labels = { subjects: 'materias', tasks: 'tareas', sessions: 'sesiones', reviews: 'revisiones' };
  for (const [key, fields] of Object.entries(required)) {
    if (!Array.isArray(data[key])) {
      errors.push(`Falta la lista de ${labels[key]}.`);
      continue;
    }
    const bad = data[key].filter((item) =>
      !isObject(item) || typeof item.id !== 'string' ||
      Object.entries(fields).some(([f, type]) => typeof item[f] !== type)).length;
    if (bad) errors.push(`Hay ${bad} elemento(s) incompletos o dañados en ${labels[key]}.`);
    const ids = data[key].map((i) => i?.id);
    if (new Set(ids).size !== ids.length) errors.push(`Hay identificadores repetidos en ${labels[key]}.`);
  }
  if (errors.length) return fail(...errors);

  const subjectIds = new Set(data.subjects.map((s) => s.id));
  const orphans = [...data.tasks, ...data.sessions, ...data.reviews]
    .filter((i) => i.subjectId && !subjectIds.has(i.subjectId)).length;
  const warnings = orphans ? [`${orphans} elemento(s) apuntaban a materias inexistentes y quedarán «Sin materia».`] : [];

  const clean = normalize(data);
  return { ok: true, data: clean, exportedAt: Number.isFinite(file.exportedAt) ? file.exportedAt : null, warnings };
}

/** Un cronómetro en marcha se restaura en pausa, con el tiempo que tenía al exportar. */
export function restoreBackup({ data, exportedAt }) {
  const next = structuredClone(data);
  const t = next.timer;
  if (t.status === 'running') {
    const at = exportedAt ?? t.runningSince;
    t.accumulatedMs += Math.max(0, at - t.runningSince);
    t.status = 'paused';
    t.pausedAt = at;
    t.runningSince = null;
  }
  replaceAll(next);
}

export function restoreSnapshot() {
  const snap = readSnapshot();
  if (!snap) throw new Error('No hay ningún estado anterior guardado.');
  replaceAll(normalize(snap.data));
}
