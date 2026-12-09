// Reglas de negocio y consultas. Las vistas solo leen y modifican datos a través de este módulo.
import { getState, commit, uid } from './storage.js';
import { NO_SUBJECT_COLOR } from './config.js';
import { isoDate, weekStart, addDays } from './dates.js';

export const subjectById = (id) => getState().subjects.find((s) => s.id === id) || null;
export const subjectName = (id) => subjectById(id)?.name || 'Sin materia';
export const subjectColor = (id) => subjectById(id)?.color || NO_SUBJECT_COLOR;

const upsert = (listName, data, defaults) => commit((s) => {
  const items = s[listName];
  const index = items.findIndex((i) => i.id === data.id);
  if (index >= 0) {
    items[index] = { ...items[index], ...data };
    return items[index];
  }
  const item = { ...defaults, ...data, id: uid() };
  items.push(item);
  return item;
});
const remove = (listName, id) => commit((s) => { s[listName] = s[listName].filter((i) => i.id !== id); });

// ---- Tareas -----------------------------------------------------------------
function applyStatus(task, previous) {
  if (task.status === 'completada') task.completedAt = previous?.completedAt ?? Date.now();
  else task.completedAt = null;
}

export function saveTask(data) {
  const now = Date.now();
  return commit((s) => {
    const index = s.tasks.findIndex((t) => t.id === data.id);
    const previous = s.tasks[index];
    if (data.id && !previous) throw new Error('Esta tarea ya no existe.');
    const task = { ...(previous || { id: uid(), createdAt: now }), ...data, updatedAt: now };
    if (!previous) task.id = uid();
    applyStatus(task, previous);
    if (previous) s.tasks[index] = task;
    else s.tasks.push(task);
    return task;
  });
}
export const toggleTask = (id) => commit((s) => {
  const task = s.tasks.find((t) => t.id === id);
  if (!task) return null;
  task.status = task.status === 'completada' ? 'pendiente' : 'completada';
  task.completedAt = task.status === 'completada' ? Date.now() : null;
  task.updatedAt = Date.now();
  return task;
});
export const deleteTask = (id) => remove('tasks', id);

export const compareTasks = (a, b) =>
  a.date.localeCompare(b.date) ||
  (a.time || '99').localeCompare(b.time || '99') ||
  ['alta', 'media', 'baja'].indexOf(a.priority) - ['alta', 'media', 'baja'].indexOf(b.priority) ||
  a.createdAt - b.createdAt;

export const isOverdue = (task, today = isoDate()) =>
  task.status !== 'completada' && (task.deadline || task.date) < today;

export function taskCounts(tasks = getState().tasks) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'completada').length;
  return { total, done, pending: total - done, percent: total ? Math.round((done / total) * 100) : null };
}

// ---- Materias ---------------------------------------------------------------
export const saveSubject = (data) => upsert('subjects', data, {
  objectives: [], syllabus: [], notes: [], resources: [], deliveries: [], debates: [], createdAt: Date.now(),
});

export function subjectRelations(id) {
  const s = getState();
  return {
    tasks: s.tasks.filter((t) => t.subjectId === id),
    sessions: s.sessions.filter((x) => x.subjectId === id),
    reviews: s.reviews.filter((r) => r.subjectId === id),
  };
}

/** mode 'keep': conserva tareas, sesiones y revisiones como «Sin materia». mode 'delete': las borra. */
export function deleteSubject(id, mode = 'keep') {
  commit((s) => {
    s.subjects = s.subjects.filter((x) => x.id !== id);
    for (const key of ['tasks', 'sessions', 'reviews']) {
      if (mode === 'delete') s[key] = s[key].filter((i) => i.subjectId !== id);
      else s[key].forEach((i) => { if (i.subjectId === id) i.subjectId = null; });
    }
    if (s.timer.subjectId === id) s.timer.subjectId = null;
  });
}

/** Elementos internos de una materia: temario, objetivos, apuntes, recursos, entregas, debates. */
export const saveSubjectItem = (subjectId, key, data) => commit((s) => {
  const subject = s.subjects.find((x) => x.id === subjectId);
  if (!subject) throw new Error('Esta materia ya no existe.');
  const index = subject[key].findIndex((i) => i.id === data.id);
  if (index >= 0) subject[key][index] = { ...subject[key][index], ...data };
  else subject[key].push({ ...data, id: uid() });
});
export const toggleSubjectItem = (subjectId, key, itemId) => commit((s) => {
  const item = s.subjects.find((x) => x.id === subjectId)?.[key].find((i) => i.id === itemId);
  if (!item) return;
  item.done = !item.done;
  item.doneAt = item.done ? Date.now() : null;
});
export const deleteSubjectItem = (subjectId, key, itemId) => commit((s) => {
  const subject = s.subjects.find((x) => x.id === subjectId);
  if (subject) subject[key] = subject[key].filter((i) => i.id !== itemId);
});

/** Progreso = elementos completados / elementos que se pueden completar. */
export function subjectProgress(subject, tasks = getState().tasks) {
  const own = tasks.filter((t) => t.subjectId === subject.id);
  const parts = [
    ['Temario', subject.syllabus],
    ['Objetivos', subject.objectives],
    ['Entregas', subject.deliveries],
    ['Debates', subject.debates],
  ].map(([label, items]) => ({ label, done: items.filter((i) => i.done).length, total: items.length }));
  parts.push({ label: 'Tareas', done: own.filter((t) => t.status === 'completada').length, total: own.length });
  const done = parts.reduce((n, p) => n + p.done, 0);
  const total = parts.reduce((n, p) => n + p.total, 0);
  return { parts, done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

// ---- Sesiones ---------------------------------------------------------------
export const saveSession = (data) => upsert('sessions', data, {});
export const deleteSession = (id) => remove('sessions', id);
export const sumSeconds = (sessions) => sessions.reduce((n, s) => n + s.duration, 0);

/** Una sesión cuenta en el día en que comienza. from/to: fechas 'AAAA-MM-DD' inclusive. */
export const sessionsBetween = (from, to, sessions = getState().sessions) =>
  sessions.filter((s) => {
    const day = isoDate(s.start);
    return day >= from && day <= to;
  });

export function studyTotals(now = new Date()) {
  const today = isoDate(now);
  const monday = weekStart(now);
  const month = today.slice(0, 7);
  const { sessions } = getState();
  return {
    today: sumSeconds(sessionsBetween(today, today)),
    week: sumSeconds(sessionsBetween(isoDate(monday), isoDate(addDays(monday, 6)))),
    month: sumSeconds(sessions.filter((s) => isoDate(s.start).startsWith(month))),
    total: sumSeconds(sessions),
  };
}

// ---- Revisiones -------------------------------------------------------------
export const saveReview = (data) => upsert('reviews', data, {
  createdAt: Date.now(), status: 'pendiente', reviewedAt: null,
});
export const toggleReview = (id) => commit((s) => {
  const r = s.reviews.find((x) => x.id === id);
  if (!r) return null;
  r.status = r.status === 'revisado' ? 'pendiente' : 'revisado';
  r.reviewedAt = r.status === 'revisado' ? Date.now() : null;
  return r;
});
export const deleteReview = (id) => remove('reviews', id);

// ---- Entregas y actividad ---------------------------------------------------
/** Entregas pendientes: las de cada materia y las tareas con fecha límite. */
export function pendingDeadlines() {
  const { subjects, tasks } = getState();
  const fromSubjects = subjects.flatMap((s) => s.deliveries
    .filter((d) => !d.done && d.dueDate)
    .map((d) => ({ title: d.title, date: d.dueDate, subjectId: s.id, href: `#/subjects/${s.id}/entregas` })));
  const fromTasks = tasks
    .filter((t) => t.status !== 'completada' && t.deadline)
    .map((t) => ({ title: t.title, date: t.deadline, subjectId: t.subjectId, taskId: t.id }));
  return [...fromSubjects, ...fromTasks].sort((a, b) => a.date.localeCompare(b.date));
}

/** La actividad se deduce de los datos, así nunca queda desincronizada. */
export function recentActivity(limit = 8) {
  const s = getState();
  const items = [
    ...s.sessions.map((x) => ({ at: x.end, type: 'session', subjectId: x.subjectId, title: x.description || 'Sesión de estudio', duration: x.duration })),
    ...s.tasks.filter((t) => t.completedAt).map((t) => ({ at: t.completedAt, type: 'task_done', subjectId: t.subjectId, title: t.title })),
    ...s.tasks.filter((t) => !t.completedAt).map((t) => ({ at: t.createdAt, type: 'task_new', subjectId: t.subjectId, title: t.title })),
    ...s.reviews.filter((r) => r.reviewedAt).map((r) => ({ at: r.reviewedAt, type: 'review_done', subjectId: r.subjectId, title: r.title })),
    ...s.subjects.map((m) => ({ at: m.createdAt, type: 'subject_new', subjectId: m.id, title: m.name })),
    ...s.subjects.flatMap((m) => m.deliveries.filter((d) => d.doneAt).map((d) => ({ at: d.doneAt, type: 'delivery_done', subjectId: m.id, title: d.title }))),
  ];
  return items.sort((a, b) => b.at - a.at).slice(0, limit);
}
