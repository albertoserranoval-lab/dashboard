// Tareas: fila reutilizable, formulario y Weekly Planner.
import { getState } from './storage.js';
import * as M from './model.js';
import { PRIORITIES, TASK_STATUS } from './config.js';
import { isoDate, parseDate, addDays, weekStart, shortDate, relativeDate, weekdayName, capitalize, isValidDate } from './dates.js';
import { html, raw, icon, dot, field, input, textarea, select, segmented, subjectOptions, openModal, confirmDialog, attempt, button, addButton, iconButton, emptyState } from './ui.js';

// ---- Formulario -------------------------------------------------------------
export function openTaskForm(id, defaults = {}) {
  const existing = id ? getState().tasks.find((t) => t.id === id) : null;
  if (id && !existing) return;
  const t = existing || {
    title: '', description: '', date: isoDate(), time: '', subjectId: '', priority: 'media',
    status: 'pendiente', deadline: '', notes: '', ...defaults,
  };
  openModal({
    title: existing ? 'Editar tarea' : 'Nueva tarea',
    submitLabel: existing ? 'Guardar cambios' : 'Crear tarea',
    body: html`<div class="form-grid">
      ${field('Título', input('title', t.title, { required: true }), { wide: true })}
      ${field('Descripción', textarea('description', t.description, { rows: 2 }), { wide: true })}
      ${field('Fecha', input('date', t.date, { type: 'date', required: true }), { half: true })}
      ${field('Hora (opcional)', input('time', t.time, { type: 'time' }), { half: true })}
      ${field('Materia', select('subjectId', t.subjectId || '', subjectOptions()), { wide: true })}
      ${segmented('priority', t.priority, PRIORITIES, 'Prioridad')}
      ${segmented('status', t.status, TASK_STATUS, 'Estado')}
      ${field('Fecha límite (opcional)', input('deadline', t.deadline, { type: 'date' }), { wide: true })}
      ${field('Notas', textarea('notes', t.notes), { wide: true })}
    </div>`,
    onSubmit: (v) => {
      if (!isValidDate(v.date)) return 'Indica una fecha válida.';
      M.saveTask({ ...v, id: existing?.id, subjectId: v.subjectId || null });
      attempt(() => {}, existing ? 'Tarea actualizada' : 'Tarea creada');
    },
    onDelete: existing && (() => removeTask(existing.id)),
  });
}

export async function removeTask(id) {
  const task = getState().tasks.find((t) => t.id === id);
  if (!task) return true;
  const ok = await confirmDialog({ title: '¿Eliminar esta tarea?', message: `«${task.title}» se eliminará definitivamente.` });
  return ok && !!attempt(() => M.deleteTask(id), 'Tarea eliminada');
}

// ---- Fila de tarea ----------------------------------------------------------
export function taskRow(task, { showDate = true, showSubject = true, showDelete = false } = {}) {
  const done = task.status === 'completada';
  const overdue = M.isOverdue(task);
  return html`
    <li class="task ${done ? 'is-done' : ''}" data-task="${task.id}">
      <button type="button" class="check" role="checkbox" aria-checked="${done ? 'true' : 'false'}"
        data-action="task-toggle" data-id="${task.id}" data-focus="check-${task.id}"
        aria-label="${done ? 'Marcar como pendiente' : 'Marcar como completada'}: ${task.title}">${icon('check', 13)}</button>
      <button type="button" class="task-main" data-action="task-edit" data-id="${task.id}" data-focus="edit-${task.id}">
        <span class="task-title">${task.title}</span>
        <span class="meta">
          ${showSubject && html`<span class="m">${dot(M.subjectColor(task.subjectId))}${M.subjectName(task.subjectId)}</span>`}
          ${showDate && html`<span class="m">${icon('calendar', 13)}${relativeDate(task.date)}</span>`}
          ${task.time && html`<span class="m">${icon('clock', 13)}${task.time}</span>`}
          <span class="m prio prio-${task.priority}">${icon('flag', 13)}${PRIORITIES[task.priority]}</span>
          <span class="m status status-${task.status}">${TASK_STATUS[task.status]}</span>
          ${overdue && html`<span class="m overdue">Atrasada</span>`}
          ${task.deadline && !done && html`<span class="m">Límite: ${shortDate(task.deadline)}</span>`}
        </span>
      </button>
      ${showDelete && iconButton(`Eliminar ${task.title}`, 'task-delete', 'trash', { id: task.id })}
    </li>`;
}

// ---- Weekly Planner ---------------------------------------------------------
const ui = {
  monday: weekStart(), selected: isoDate(), mode: 'week', allDays: false,
  status: 'todas', subject: '*', priority: '*', q: '', filtersOpen: false,
};

const matches = (t) =>
  (ui.status === 'todas' || (ui.status === 'abiertas' ? t.status !== 'completada' : t.status === ui.status)) &&
  (ui.subject === '*' || (t.subjectId || '') === ui.subject) &&
  (ui.priority === '*' || t.priority === ui.priority) &&
  (!ui.q || `${t.title} ${t.description} ${t.notes}`.toLocaleLowerCase('es').includes(ui.q.toLocaleLowerCase('es')));

const filtersActive = () => ui.status !== 'todas' || ui.subject !== '*' || ui.priority !== '*' || ui.q;

function weekLabel() {
  const end = addDays(ui.monday, 6);
  return `${shortDate(ui.monday)} – ${shortDate(end)}`;
}

function filterBar() {
  if (ui.subject !== '*' && ui.subject && !M.subjectById(ui.subject)) ui.subject = '*';
  const subjects = { '*': 'Todas las materias', ...subjectOptions() };
  return html`<button type="button" class="btn small filter-toggle" data-action="plan-filters" data-focus="plan-filters" aria-expanded="${ui.filtersOpen ? 'true' : 'false'}">
    ${icon('search', 16)}<span>Buscar y filtrar${filtersActive() ? ' (activos)' : ''}</span></button>
  <div class="filters ${ui.filtersOpen ? 'open' : ''}">
    <label class="search">${icon('search', 16)}<input type="search" value="${ui.q}" placeholder="Buscar tareas" aria-label="Buscar tareas" data-input="plan-q" data-focus="plan-q"></label>
    ${select('status', ui.status, { todas: 'Todos los estados', abiertas: 'Sin completar', pendiente: 'Pendientes', progreso: 'En progreso', completada: 'Completadas' }, 'aria-label="Filtrar por estado" data-change="plan-status" data-focus="plan-status"')}
    ${select('subject', ui.subject, subjects, 'aria-label="Filtrar por materia" data-change="plan-subject" data-focus="plan-subject"')}
    ${select('priority', ui.priority, { '*': 'Cualquier prioridad', alta: 'Prioridad alta', media: 'Prioridad media', baja: 'Prioridad baja' }, 'aria-label="Filtrar por prioridad" data-change="plan-priority" data-focus="plan-priority"')}
    ${filtersActive() && button('Quitar filtros', 'plan-clear', { kind: 'ghost small' })}
  </div>`;
}

function weekView() {
  const today = isoDate();
  const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(ui.monday, i)));
  if (!days.includes(ui.selected)) ui.selected = days.includes(today) ? today : days[0];
  const tasks = getState().tasks.filter((t) => t.date >= days[0] && t.date <= days[6]);
  const shown = tasks.filter(matches).sort(M.compareTasks);
  const deadlines = M.pendingDeadlines();
  const counts = M.taskCounts(tasks);

  return html`
    <p class="week-summary">${counts.total
      ? `${counts.done} de ${counts.total} tareas completadas esta semana${filtersActive() ? `. ${shown.length} coinciden con los filtros.` : '.'}`
      : 'No hay tareas planificadas en esta semana.'}</p>

    <div class="day-strip" role="group" aria-label="Elegir día">
      ${days.map((d) => {
        const n = tasks.filter((t) => t.date === d && t.status !== 'completada').length;
        return html`<button type="button" data-action="plan-day" data-id="${d}" data-focus="day-${d}"
          class="${d === today ? 'is-today' : ''}" aria-pressed="${!ui.allDays && d === ui.selected ? 'true' : 'false'}"
          aria-label="${weekdayName(d)} ${parseDate(d).getDate()}, ${n} sin completar">
          <span>${weekdayName(d).slice(0, 3)}</span><strong>${parseDate(d).getDate()}</strong><i class="${n ? 'has' : ''}"></i></button>`;
      })}
    </div>
    <button type="button" class="btn ghost small all-days" data-action="plan-all-days">${ui.allDays ? 'Ver solo un día' : 'Ver la semana completa'}</button>

    <div class="week ${ui.allDays ? 'show-all' : ''}">
      ${days.map((d) => {
        const list = shown.filter((t) => t.date === d);
        const due = deadlines.filter((x) => x.date === d && !list.some((t) => t.id === x.taskId));
        return html`<section class="day ${d === today ? 'is-today' : ''} ${d === ui.selected ? 'selected' : ''}" data-day="${d}" aria-label="${capitalize(weekdayName(d))} ${shortDate(d)}">
          <header>
            <h2><span>${capitalize(weekdayName(d))}</span><strong>${parseDate(d).getDate()}</strong>${d === today && html`<em class="sr-only">(hoy)</em>`}</h2>
            ${iconButton(`Añadir tarea el ${shortDate(d)}`, 'task-new', 'plus', { id: d })}
          </header>
          ${due.map((x) => x.taskId
            ? html`<button type="button" class="due" data-action="task-edit" data-id="${x.taskId}">${icon('flag', 13)}<span>Vence: ${x.title}</span></button>`
            : html`<a class="due" href="${x.href}">${icon('flag', 13)}<span>Entrega: ${x.title}</span></a>`)}
          ${list.length
            ? html`<ul class="tasks">${list.map((t) => taskRow(t, { showDate: false }))}</ul>`
            : html`<p class="day-empty">${filtersActive() ? 'Sin coincidencias' : 'Día libre'}</p>`}
        </section>`;
      })}
    </div>`;
}

function allView() {
  const all = getState().tasks;
  const shown = all.filter(matches).sort(M.compareTasks);
  if (!all.length) {
    return emptyState({ art: 'tasks', title: 'Todavía no hay tareas', text: 'Crea la primera y aparecerá aquí y en su día de la semana.', action: button('Nueva tarea', 'task-new', { kind: 'primary', ico: 'plus' }) });
  }
  if (!shown.length) return emptyState({ title: 'Ninguna tarea coincide', text: 'Prueba con otros filtros.', action: button('Quitar filtros', 'plan-clear') });
  const groups = [
    ['Atrasadas', shown.filter((t) => M.isOverdue(t))],
    ['Pendientes', shown.filter((t) => t.status !== 'completada' && !M.isOverdue(t))],
    ['Completadas', shown.filter((t) => t.status === 'completada').reverse()],
  ].filter(([, l]) => l.length);
  return groups.map(([title, l]) => html`<section class="block"><h2>${title} <span class="count">${l.length}</span></h2>
    <ul class="tasks lined">${l.map((t) => taskRow(t, { showDelete: true }))}</ul></section>`);
}

export const plannerView = {
  title: 'Weekly Planner',
  render: () => html`
    <header class="page-head">
      <div><h1>Weekly Planner</h1><p class="lede">Tu semana, de lunes a domingo.</p></div>
      <div class="head-tools">${addButton('Nueva tarea', 'task-new')}</div>
    </header>
    <div class="toolbar">
      <div class="tabs" role="group" aria-label="Vista">
        <button type="button" data-action="plan-mode" data-id="week" data-focus="mode-week" aria-pressed="${ui.mode === 'week' ? 'true' : 'false'}">Semana</button>
        <button type="button" data-action="plan-mode" data-id="all" data-focus="mode-all" aria-pressed="${ui.mode === 'all' ? 'true' : 'false'}">Todas las tareas</button>
      </div>
      ${ui.mode === 'week' && html`<div class="week-nav">
        ${iconButton('Semana anterior', 'plan-prev', 'left')}
        <strong aria-live="polite">${weekLabel()}</strong>
        ${iconButton('Semana siguiente', 'plan-next', 'right')}
        ${button('Hoy', 'plan-today', { kind: 'small' })}
      </div>`}
    </div>
    ${filterBar()}
    ${ui.mode === 'week' ? weekView() : allView()}`,
};

export function taskActions(rerender) {
  const set = (patch) => { Object.assign(ui, patch); rerender(); };
  const shift = (n) => set({ monday: addDays(ui.monday, n), selected: isoDate(addDays(parseDate(ui.selected), n)) });
  return {
    'task-new': (el) => {
      const inPlanner = location.hash.startsWith('#/planner');
      const date = el.dataset.id || (inPlanner && ui.mode === 'week' ? ui.selected : isoDate());
      openTaskForm(null, { date, subjectId: el.dataset.subject || '' });
    },
    'task-edit': (el) => openTaskForm(el.dataset.id),
    'task-toggle': (el) => attempt(() => M.toggleTask(el.dataset.id)),
    'task-delete': (el) => removeTask(el.dataset.id),
    'plan-filters': () => set({ filtersOpen: !ui.filtersOpen }),
    'plan-prev': () => shift(-7),
    'plan-next': () => shift(7),
    'plan-today': () => set({ monday: weekStart(), selected: isoDate() }),
    'plan-day': (el) => set({ selected: el.dataset.id, allDays: false }),
    'plan-all-days': () => set({ allDays: !ui.allDays }),
    'plan-mode': (el) => set({ mode: el.dataset.id }),
    'plan-status': (el) => set({ status: el.value }),
    'plan-subject': (el) => set({ subject: el.value }),
    'plan-priority': (el) => set({ priority: el.value }),
    'plan-q': (el) => set({ q: el.value }),
    'plan-clear': () => set({ status: 'todas', subject: '*', priority: '*', q: '' }),
  };
}
