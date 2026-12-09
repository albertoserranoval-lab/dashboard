// Almacén central y persistencia (localStorage). Todo el estado de la aplicación vive aquí.
import { DEFAULT_NAME, SUBJECT_COLORS, PRIORITIES, TASK_STATUS, SUBJECT_STATUS, THEMES, MODES } from './config.js';
import { isValidDate, isValidTime, isoDate } from './dates.js';

export const SCHEMA_VERSION = 1;
export const KEY = 'folio.data';
export const SNAPSHOT_KEY = 'folio.snapshot';
const CORRUPT_KEY = 'folio.corrupt';

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export const emptyTimer = () => ({
  status: 'idle', startedAt: null, runningSince: null, pausedAt: null,
  accumulatedMs: 0, subjectId: null, description: '',
});

export const emptyState = () => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { name: DEFAULT_NAME, lastBackupAt: null, theme: 'blush', mode: 'auto' },
  subjects: [], tasks: [], sessions: [], reviews: [],
  timer: emptyTimer(),
});

// ---- Normalización: garantiza tipos y relaciones válidas -------------------
const str = (v, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v, fallback = null) => (Number.isFinite(v) ? v : fallback);
const date = (v) => (isValidDate(v) ? v : '');
const oneOf = (v, options, fallback) => (Object.hasOwn(options, v) ? v : fallback);
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

function uniqueIds(items) {
  const seen = new Set();
  return items.map((item) => {
    let id = typeof item.id === 'string' && /^[\w-]{1,80}$/.test(item.id) ? item.id : uid();
    if (seen.has(id)) id = uid();
    seen.add(id);
    return { ...item, id };
  });
}

const checkItems = (v) => uniqueIds(list(v).map((i) => ({
  id: i.id, text: str(i.text, 500), done: !!i.done, doneAt: num(i.doneAt),
})));
const datedItems = (v) => uniqueIds(list(v).map((i) => ({
  id: i.id, title: str(i.title, 300), dueDate: date(i.dueDate), notes: str(i.notes),
  done: !!i.done, doneAt: num(i.doneAt),
})));

export function normalize(raw) {
  const now = Date.now();
  const subjects = uniqueIds(list(raw.subjects).map((s) => ({
    id: s.id,
    name: str(s.name, 200) || 'Sin nombre',
    teacher: str(s.teacher, 200),
    description: str(s.description),
    color: /^#[0-9a-fA-F]{6}$/.test(s.color) ? s.color : SUBJECT_COLORS[0].value,
    startDate: date(s.startDate),
    endDate: date(s.endDate),
    status: oneOf(s.status, SUBJECT_STATUS, 'activa'),
    objectives: checkItems(s.objectives),
    syllabus: checkItems(s.syllabus),
    notes: uniqueIds(list(s.notes).map((n) => ({
      id: n.id, title: str(n.title, 300), body: str(n.body, 200000),
      createdAt: num(n.createdAt, now), updatedAt: num(n.updatedAt, now),
    }))),
    resources: uniqueIds(list(s.resources).map((r) => ({
      id: r.id, title: str(r.title, 300), url: str(r.url, 2000), note: str(r.note, 2000),
    }))),
    deliveries: datedItems(s.deliveries),
    debates: datedItems(s.debates),
    createdAt: num(s.createdAt, now),
  })));

  const ids = new Set(subjects.map((s) => s.id));
  const ref = (id) => (ids.has(id) ? id : null); // nunca referencias rotas

  const tasks = uniqueIds(list(raw.tasks).map((t) => {
    const status = oneOf(t.status, TASK_STATUS, 'pendiente');
    return {
      id: t.id,
      title: str(t.title, 300) || 'Sin título',
      description: str(t.description),
      date: date(t.date) || isoDate(num(t.createdAt, now)),
      time: isValidTime(t.time) ? t.time : '',
      subjectId: ref(t.subjectId),
      priority: oneOf(t.priority, PRIORITIES, 'media'),
      status,
      deadline: date(t.deadline),
      notes: str(t.notes),
      createdAt: num(t.createdAt, now),
      updatedAt: num(t.updatedAt, now),
      completedAt: status === 'completada' ? num(t.completedAt, now) : null,
    };
  }));

  const sessions = uniqueIds(list(raw.sessions)
    .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && Number.isFinite(s.duration))
    .map((s) => ({
      id: s.id, subjectId: ref(s.subjectId), description: str(s.description, 2000),
      start: s.start, end: Math.max(s.start, s.end), duration: Math.max(0, Math.round(s.duration)),
    })));

  const reviews = uniqueIds(list(raw.reviews).map((r) => {
    const status = r.status === 'revisado' ? 'revisado' : 'pendiente';
    return {
      id: r.id, title: str(r.title, 300) || 'Sin título', description: str(r.description),
      subjectId: ref(r.subjectId), createdAt: num(r.createdAt, now), dueDate: date(r.dueDate),
      status, reviewedAt: status === 'revisado' ? num(r.reviewedAt, now) : null,
    };
  }));

  const t = raw.timer && typeof raw.timer === 'object' ? raw.timer : {};
  let timer = {
    status: ['idle', 'running', 'paused'].includes(t.status) ? t.status : 'idle',
    startedAt: num(t.startedAt), runningSince: num(t.runningSince), pausedAt: num(t.pausedAt),
    accumulatedMs: Math.max(0, num(t.accumulatedMs, 0)),
    subjectId: ref(t.subjectId), description: str(t.description, 2000),
  };
  if ((timer.status !== 'idle' && timer.startedAt === null) ||
      (timer.status === 'running' && timer.runningSince === null)) {
    timer = { ...emptyTimer(), subjectId: timer.subjectId, description: timer.description };
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    settings: {
      name: str(raw.settings?.name, 60) || DEFAULT_NAME,
      lastBackupAt: num(raw.settings?.lastBackupAt),
      theme: oneOf(raw.settings?.theme, THEMES, 'blush'),
      mode: oneOf(raw.settings?.mode, MODES, 'auto'),
    },
    subjects, tasks, sessions, reviews, timer,
  };
}

// ---- Persistencia -----------------------------------------------------------
let backend;
let persistent = true;
try {
  backend = window.localStorage;
  backend.setItem('folio.probe', '1');
  backend.removeItem('folio.probe');
} catch (error) {
  // Si el almacenamiento está lleno pero existe, se sigue leyendo de él.
  if (!(backend && backend.length)) {
    const memory = new Map();
    backend = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, String(v)),
      removeItem: (k) => memory.delete(k),
    };
    persistent = false;
  }
}

let state;
let lastRaw = null;
let locked = false;
const listeners = new Set();
export const issues = [];

function load() {
  const raw = backend.getItem(KEY);
  lastRaw = raw;
  if (raw === null) {
    state = emptyState();
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) throw new Error('formato');
    if (parsed.schemaVersion > SCHEMA_VERSION) {
      locked = true;
      issues.push('Tus datos pertenecen a una versión más reciente de fōlio. Recarga la página para actualizar; mientras tanto no se guardará nada.');
    }
    state = normalize(parsed);
  } catch {
    // Se conserva el contenido dañado antes de continuar: nunca se descarta en silencio.
    try {
      backend.setItem(`${CORRUPT_KEY}.${Date.now()}`, raw);
      issues.push('Los datos guardados estaban dañados. Se ha conservado una copia en este navegador y la aplicación ha empezado vacía. Si tienes un backup, impórtalo desde Tools.');
    } catch {
      locked = true;
      issues.push('Los datos guardados no se pueden leer y no hay espacio para apartarlos. No se sobrescribirán.');
    }
    state = emptyState();
  }
}
load();
if (!persistent) {
  issues.push('Este navegador no permite guardar datos (¿navegación privada?). Lo que hagas se perderá al cerrar.');
}

const notify = () => listeners.forEach((fn) => fn(state));

export const getState = () => state;
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));

function write(next) {
  if (locked) throw new Error('Los datos están en modo de solo lectura. Recarga la página.');
  const raw = JSON.stringify(next);
  try {
    backend.setItem(KEY, raw);
  } catch {
    throw new Error('No se ha podido guardar: el almacenamiento del navegador está lleno. Exporta un backup y libera espacio.');
  }
  lastRaw = raw;
  state = next;
}

/** Relee si otra pestaña ha cambiado los datos. */
export function refresh() {
  if (backend.getItem(KEY) !== lastRaw) {
    load();
    return true;
  }
  return false;
}

/**
 * Único punto de escritura: aplica `mutate` sobre una copia del estado más reciente.
 * Si falla el guardado, el estado en memoria no cambia.
 */
export function commit(mutate, { silent = false } = {}) {
  refresh();
  const draft = structuredClone(state);
  const result = mutate(draft);
  write(draft);
  if (!silent) notify();
  return result;
}

/** Sustituye todos los datos guardando antes una instantánea de los actuales. */
export function replaceAll(next) {
  refresh();
  try {
    backend.setItem(SNAPSHOT_KEY, JSON.stringify({ savedAt: Date.now(), data: state }));
  } catch {
    throw new Error('No hay espacio para conservar una copia de seguridad de los datos actuales. No se ha modificado nada.');
  }
  write(next);
  notify();
}

export function readSnapshot() {
  try {
    const snap = JSON.parse(backend.getItem(SNAPSHOT_KEY));
    return snap?.data ? snap : null;
  } catch {
    return null;
  }
}

window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) {
    if (refresh()) notify();
  }
});
