// Tools: cronómetro, historial de sesiones, revisiones y backup.
import { getState, readSnapshot } from './storage.js';
import * as M from './model.js';
import { backupFile, markBackedUp, parseBackup, restoreBackup, restoreSnapshot, MAX_BACKUP_BYTES } from './backup.js';
import { isoDate, isoTime, parseDate, shortDate, fullDate, longDate, capitalize, formatDuration, isValidDate, isValidTime, addDays } from './dates.js';
import { html, icon, dot, button, iconButton, emptyState, field, input, textarea, select, subjectOptions, openModal, confirmDialog, attempt, toast } from './ui.js';
import { timerPanel } from './timer.js';

// ---- Sesiones ---------------------------------------------------------------
export function sessionRow(s, { showDate = false, showSubject = true } = {}) {
  const nextDay = isoDate(s.start) !== isoDate(s.end);
  const label = s.description || 'Sesión de estudio';
  return html`<li data-session="${s.id}">
    ${showSubject && dot(M.subjectColor(s.subjectId))}
    <span class="row-main"><span class="row-title">${label}</span>
      <span class="meta">
        ${showSubject && html`<span class="m">${M.subjectName(s.subjectId)}</span>`}
        ${showDate && html`<span class="m">${shortDate(isoDate(s.start))}</span>`}
        <span class="m">${isoTime(s.start)} – ${isoTime(s.end)}${nextDay ? ' (+1 día)' : ''}</span>
      </span></span>
    <strong class="duration">${formatDuration(s.duration)}</strong>
    <span class="row-tools">${iconButton(`Editar ${label}`, 'session-edit', 'edit', { id: s.id })}${iconButton(`Eliminar ${label}`, 'session-delete', 'trash', { id: s.id })}</span>
  </li>`;
}

const at = (date, time) => {
  const d = parseDate(date);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

export function openSessionForm(id, defaults = {}) {
  const existing = id ? getState().sessions.find((s) => s.id === id) : null;
  if (id && !existing) return;
  const now = Date.now();
  const s = existing || { start: now - 3600000, end: now, duration: 3600, subjectId: '', description: '', ...defaults };
  const initial = {
    date: isoDate(s.start), startTime: isoTime(s.start), endTime: isoTime(s.end),
    minutes: String(Math.max(1, Math.round(s.duration / 60))),
  };

  const interval = (v) => {
    if (!isValidDate(v.date) || !isValidTime(v.startTime) || !isValidTime(v.endTime)) return null;
    const start = at(v.date, v.startTime);
    let end = at(v.date, v.endTime);
    if (end < start) end = at(isoDate(addDays(parseDate(v.date), 1)), v.endTime);
    return { start, end };
  };

  openModal({
    title: existing ? 'Editar sesión' : 'Añadir sesión',
    body: html`<div class="form-grid">
      ${field('Fecha', input('date', initial.date, { type: 'date', required: true }), { wide: true })}
      ${field('Hora de inicio', input('startTime', initial.startTime, { type: 'time', required: true }), { half: true })}
      ${field('Hora de finalización', input('endTime', initial.endTime, { type: 'time', required: true }), { half: true })}
      ${field('Duración en minutos', input('minutes', initial.minutes, { type: 'number', required: true, extra: 'min="1" max="1440" step="1" inputmode="numeric"' }), { wide: true, hint: 'Sin contar las pausas. Si la hora final es anterior a la inicial, se entiende que acaba al día siguiente.' })}
      ${field('Materia', select('subjectId', s.subjectId || '', subjectOptions()), { wide: true })}
      ${field('Descripción', textarea('description', s.description, { rows: 2 }), { wide: true })}
    </div>`,
    onMount: (dialog) => {
      const form = dialog.querySelector('form');
      ['date', 'startTime', 'endTime'].forEach((name) => form.elements[name].addEventListener('change', () => {
        const span = interval(Object.fromEntries(new FormData(form)));
        if (span) form.elements.minutes.value = String(Math.max(1, Math.round((span.end - span.start) / 60000)));
      }));
    },
    onSubmit: (v) => {
      const span = interval(v);
      if (!span) return 'Revisa la fecha y las horas.';
      const timesChanged = !existing || v.date !== initial.date || v.startTime !== initial.startTime || v.endTime !== initial.endTime;
      // Si no se tocan las horas, se conservan los segundos originales.
      const { start, end } = timesChanged ? span : existing;
      const minutesChanged = !existing || v.minutes !== initial.minutes || timesChanged;
      const duration = minutesChanged ? Math.round(Number(v.minutes)) * 60 : existing.duration;
      if (!(duration > 0)) return 'La duración debe ser de al menos un minuto.';
      if (minutesChanged && duration > Math.ceil((end - start) / 60000) * 60) return 'La duración no puede superar el tiempo entre el inicio y el final.';
      if (end > Date.now() + 60000) return 'La sesión no puede terminar en el futuro.';
      M.saveSession({ id: existing?.id, subjectId: v.subjectId || null, description: v.description, start, end, duration });
      toast(existing ? 'Sesión actualizada' : 'Sesión añadida');
    },
    onDelete: existing && (() => removeSession(existing.id)),
  });
}

async function removeSession(id) {
  const ok = await confirmDialog({ title: '¿Eliminar esta sesión?', message: 'Su tiempo dejará de contar en las estadísticas y en la materia.' });
  return ok && !!attempt(() => M.deleteSession(id), 'Sesión eliminada');
}

let sessionFilter = '*';
let sessionLimit = 60;

function sessionsPanel() {
  const { sessions } = getState();
  if (sessionFilter !== '*' && sessionFilter && !M.subjectById(sessionFilter)) sessionFilter = '*';
  const filtered = sessions.filter((s) => sessionFilter === '*' || (s.subjectId || '') === sessionFilter).sort((a, b) => b.start - a.start);
  const groups = new Map();
  filtered.slice(0, sessionLimit).forEach((s) => {
    const day = isoDate(s.start);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(s);
  });
  return html`
    <div class="toolbar">
      ${sessions.length > 0 && select('f', sessionFilter, { '*': 'Todas las materias', ...subjectOptions() }, 'aria-label="Filtrar por materia" data-change="session-filter" data-focus="session-filter"')}
      <span class="total">${sessions.length ? `${filtered.length} ${filtered.length === 1 ? 'sesión' : 'sesiones'}, ${formatDuration(M.sumSeconds(filtered))} en total` : ''}</span>
      ${button('Añadir sesión', 'session-new', { ico: 'plus' })}
    </div>
    ${!sessions.length
      ? emptyState({ art: 'time', title: 'Sin tiempo registrado', text: 'Las sesiones del cronómetro aparecerán aquí. También puedes añadirlas a mano.', action: html`<a class="btn primary" href="#/tools/timer">${icon('timer', 16)}<span>Abrir cronómetro</span></a>` })
      : !filtered.length ? html`<p class="quiet">No hay sesiones de esta materia.</p>`
      : [...groups].map(([day, list]) => html`<section class="block">
          <header class="section-head"><h2>${capitalize(longDate(day))}</h2><span class="hint">${formatDuration(M.sumSeconds(filtered.filter((s) => isoDate(s.start) === day)))}</span></header>
          <ul class="rows">${list.map((s) => sessionRow(s))}</ul></section>`)}
    ${filtered.length > sessionLimit && button('Mostrar más', 'session-more')}`;
}

// ---- Revisiones -------------------------------------------------------------
export function reviewRow(r, { showSubject = true } = {}) {
  const done = r.status === 'revisado';
  return html`<li class="${done ? 'is-done' : ''}" data-review="${r.id}">
    <button type="button" class="check" role="checkbox" aria-checked="${done ? 'true' : 'false'}" data-action="review-toggle" data-id="${r.id}" data-focus="review-${r.id}" aria-label="Revisado: ${r.title}">${icon('check', 13)}</button>
    <span class="row-main"><span class="row-title">${r.title}</span>
      <span class="meta">
        ${showSubject && html`<span class="m">${dot(M.subjectColor(r.subjectId))}${M.subjectName(r.subjectId)}</span>`}
        ${r.dueDate && html`<span class="m">${icon('calendar', 13)}Repasar: ${shortDate(r.dueDate)}</span>`}
        <span class="m">Creada: ${shortDate(isoDate(r.createdAt))}</span>
        ${done ? html`<span class="m">Revisado: ${shortDate(isoDate(r.reviewedAt))}</span>` : html`<span class="m">Pendiente</span>`}
        ${!done && r.dueDate && r.dueDate <= isoDate() && html`<span class="m overdue">${r.dueDate === isoDate() ? 'Toca hoy' : 'Atrasada'}</span>`}
      </span>
      ${r.description && html`<span class="pre">${r.description}</span>`}</span>
    <span class="row-tools">${iconButton(`Editar ${r.title}`, 'review-edit', 'edit', { id: r.id })}${iconButton(`Eliminar ${r.title}`, 'review-delete', 'trash', { id: r.id })}</span>
  </li>`;
}

export function openReviewForm(id, defaults = {}) {
  const existing = id ? getState().reviews.find((r) => r.id === id) : null;
  if (id && !existing) return;
  const r = existing || { title: '', description: '', subjectId: '', dueDate: isoDate(addDays(new Date(), 3)), status: 'pendiente', ...defaults };
  openModal({
    title: existing ? 'Editar revisión' : 'Nueva revisión',
    body: html`<div class="form-grid">
      ${field('Título', input('title', r.title, { required: true }), { wide: true })}
      ${field('Descripción', textarea('description', r.description), { wide: true })}
      ${field('Materia', select('subjectId', r.subjectId || '', subjectOptions()), { wide: true })}
      ${field('Fecha prevista de revisión', input('dueDate', r.dueDate, { type: 'date' }), { half: true })}
      ${field('Estado', select('status', r.status, { pendiente: 'Pendiente', revisado: 'Revisado' }), { half: true })}
    </div>
    ${existing && html`<p class="hint">Creada el ${fullDate(isoDate(existing.createdAt))}.</p>`}`,
    onSubmit: (v) => {
      M.saveReview({ ...v, id: existing?.id, subjectId: v.subjectId || null, reviewedAt: v.status === 'revisado' ? existing?.reviewedAt ?? Date.now() : null });
      toast(existing ? 'Revisión actualizada' : 'Revisión guardada');
    },
  });
}

let reviewTab = 'pendiente';

function reviewsPanel() {
  const { reviews } = getState();
  const pending = reviews.filter((r) => r.status === 'pendiente').sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const done = reviews.filter((r) => r.status === 'revisado').sort((a, b) => b.reviewedAt - a.reviewedAt);
  const list = reviewTab === 'pendiente' ? pending : done;
  return html`
    <div class="toolbar">
      <div class="tabs" role="group" aria-label="Estado">
        <button type="button" data-action="review-tab" data-id="pendiente" data-focus="rt-p" aria-pressed="${reviewTab === 'pendiente' ? 'true' : 'false'}">Pendientes (${pending.length})</button>
        <button type="button" data-action="review-tab" data-id="revisado" data-focus="rt-r" aria-pressed="${reviewTab === 'revisado' ? 'true' : 'false'}">Historial (${done.length})</button>
      </div>
      ${button('Nueva revisión', 'review-new', { ico: 'plus' })}
    </div>
    ${list.length ? html`<ul class="rows">${list.map((r) => reviewRow(r))}</ul>`
      : emptyState({ art: 'reviews', title: reviewTab === 'pendiente' ? 'Nada pendiente de repasar' : 'El historial está vacío', text: reviewTab === 'pendiente' ? 'Guarda conceptos, capítulos o ejercicios a los que quieras volver.' : 'Lo que marques como revisado quedará aquí.', action: reviewTab === 'pendiente' && button('Nueva revisión', 'review-new', { kind: 'primary', ico: 'plus' }) })}`;
}

// ---- Backup -----------------------------------------------------------------
const summary = (d) => `${d.subjects.length} materias, ${d.tasks.length} tareas, ${d.sessions.length} sesiones y ${d.reviews.length} revisiones`;

let importErrors = [];

function download() {
  attempt(() => {
    const { name, text, now } = backupFile();
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    markBackedUp(now);
  }, 'Copia de seguridad generada');
}

const shareableFile = () => {
  const { name, text, now } = backupFile();
  const file = new File([text], name, { type: 'text/plain' });
  return navigator.canShare?.({ files: [file] }) ? { file, now } : null;
};

function backupPanel() {
  const state = getState();
  const snap = readSnapshot();
  const last = state.settings.lastBackupAt;
  return html`
    <div class="columns even">
      <section class="block"><h2>Exportar</h2><div class="card">
        <p>Guarda un archivo JSON con todo: ${summary(state)}, además de apuntes, recursos y ajustes.</p>
        <p class="hint">${last ? `Última copia: ${fullDate(isoDate(last))}, ${isoTime(last)}.` : 'Todavía no has creado ninguna copia.'}</p>
        <div class="row">${button('Descargar backup', 'backup-export', { kind: 'primary', ico: 'download' })}
        ${shareableFile() && button('Compartir', 'backup-share', { ico: 'share' })}</div>
      </div></section>
      <section class="block"><h2>Importar</h2><div class="card">
        <p>Restaura un backup. Se comprueba el archivo y se te pide confirmación antes de reemplazar nada.</p>
        <label class="btn file-btn">${icon('upload', 16)}<span>Elegir archivo</span>
          <input type="file" accept=".json,.txt,application/json,text/plain" data-change="backup-file" class="sr-only"></label>
        <p class="loading" data-loading hidden>Leyendo archivo…</p>
        ${importErrors.length > 0 && html`<div class="form-error" role="alert"><strong>No se ha importado nada.</strong><ul>${importErrors.map((e) => html`<li>${e}</li>`)}</ul></div>`}
        ${snap && html`<div class="snapshot"><p class="hint">Antes de la última restauración (${fullDate(isoDate(snap.savedAt))}, ${isoTime(snap.savedAt)}) tenías ${summary(snap.data)}.</p>
          ${button('Recuperar ese estado', 'backup-undo', { kind: 'small', ico: 'undo' })}</div>`}
      </div></section>
    </div>
    <p class="notice">${icon('info', 16)}<span>Tus datos se guardan solo en este navegador y en este dispositivo. No se sincronizan con otros: para llevarlos de un equipo a otro, exporta aquí e importa allí. Borrar los datos de navegación también los borra.</span></p>`;
}

async function importFile(el, rerender) {
  const file = el.files?.[0];
  el.value = '';
  if (!file) return;
  importErrors = [];
  const loading = document.querySelector('[data-loading]');
  if (loading) loading.hidden = false;
  let result;
  try {
    if (file.size > MAX_BACKUP_BYTES) result = { ok: false, errors: ['El archivo es demasiado grande para ser un backup de fōlio.'] };
    else result = parseBackup(await file.text());
  } catch {
    result = { ok: false, errors: ['No se ha podido leer el archivo.'] };
  }
  if (!result.ok) {
    importErrors = result.errors;
    rerender();
    return;
  }
  rerender();
  openModal({
    title: '¿Reemplazar tus datos?',
    submitLabel: 'Reemplazar datos',
    danger: true,
    guard: false,
    body: html`
      <dl class="facts">
        <div><dt>El archivo contiene</dt><dd>${summary(result.data)}${result.exportedAt && ` (copia del ${fullDate(isoDate(result.exportedAt))})`}</dd></div>
        <div><dt>Ahora tienes</dt><dd>${summary(getState())}</dd></div>
      </dl>
      ${result.warnings.map((w) => html`<p class="warn">${icon('alert', 14)}${w}</p>`)}
      <p>Los datos actuales se sustituirán. fōlio. guardará una instantánea para que puedas recuperarlos desde esta pantalla.</p>`,
    extraActions: button('Descargar los actuales', 'noop', { kind: 'ghost', ico: 'download', extra: 'data-download-current' }),
    onMount: (dialog) => dialog.querySelector('[data-download-current]').addEventListener('click', download),
    onSubmit: () => {
      restoreBackup(result);
      toast('Datos restaurados');
    },
  });
}

// ---- Vista ------------------------------------------------------------------
const TOOLS = {
  timer: { label: 'Cronómetro', icon: 'timer', render: timerPanel },
  sessions: { label: 'Tiempo de estudio', icon: 'history', render: sessionsPanel },
  reviews: { label: 'Revisiones', icon: 'review', render: reviewsPanel },
  backup: { label: 'Backup', icon: 'backup', render: backupPanel },
};

export const toolsView = {
  title: 'Tools',
  render: ([tool]) => {
    const current = TOOLS[tool] ? tool : 'timer';
    return html`
      <header class="page-head"><div><h1>Tools</h1><p class="lede">Cronómetro, historial, repasos y copias de seguridad.</p></div></header>
      <div class="tool-nav" role="navigation" aria-label="Herramientas">
        ${Object.entries(TOOLS).map(([k, t]) => html`<a href="#/tools/${k}" data-focus="tool-${k}" ${k === current ? 'aria-current="page"' : ''}>${icon(t.icon, 18)}<span>${t.label}</span></a>`)}
      </div>
      ${TOOLS[current].render()}`;
  },
};

export const toolActions = (rerender) => ({
  'session-new': (el) => openSessionForm(null, { subjectId: el.dataset.subject || '' }),
  'session-edit': (el) => openSessionForm(el.dataset.id),
  'session-delete': (el) => removeSession(el.dataset.id),
  'session-filter': (el) => { sessionFilter = el.value; sessionLimit = 60; rerender(); },
  'session-more': () => { sessionLimit += 60; rerender(); },
  'review-new': (el) => openReviewForm(null, { subjectId: el.dataset.subject || '' }),
  'review-edit': (el) => openReviewForm(el.dataset.id),
  'review-toggle': (el) => {
    const r = attempt(() => M.toggleReview(el.dataset.id));
    if (r?.status) toast(r.status === 'revisado' ? 'Marcado como revisado' : 'Vuelve a pendientes');
  },
  'review-delete': async (el) => {
    const r = getState().reviews.find((x) => x.id === el.dataset.id);
    if (r && await confirmDialog({ title: '¿Eliminar esta revisión?', message: `«${r.title}» se eliminará definitivamente.` })) attempt(() => M.deleteReview(r.id), 'Revisión eliminada');
  },
  'review-tab': (el) => { reviewTab = el.dataset.id; rerender(); },
  'backup-export': download,
  'backup-share': async () => {
    const share = shareableFile();
    if (!share) return;
    try {
      await navigator.share({ files: [share.file], title: 'Backup de fōlio.' });
      attempt(() => markBackedUp(share.now));
    } catch (error) {
      if (error.name !== 'AbortError') toast('No se ha podido compartir. Usa «Descargar backup».', 'error');
    }
  },
  'backup-file': (el) => importFile(el, rerender),
  'backup-undo': async () => {
    if (await confirmDialog({ title: '¿Recuperar el estado anterior?', message: 'Los datos actuales se sustituirán por la instantánea (y pasarán a ser la nueva instantánea).', confirmLabel: 'Recuperar' })) {
      attempt(restoreSnapshot, 'Estado anterior recuperado');
    }
  },
});
