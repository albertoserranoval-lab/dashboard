// Panel principal.
import { getState } from './storage.js';
import * as M from './model.js';
import { isoDate, isoTime, addDays, weekStart, longDate, capitalize, formatDuration, relativeDate, shortDate, weekdayName, dayDiff } from './dates.js';
import { html, icon, dot, button, iconButton, addButton, emptyState, progressBar } from './ui.js';
import { taskRow } from './tasks.js';
import { QUOTES, quoteIndex } from './quotes.js';

export function greeting(name, hour = new Date().getHours()) {
  if (hour >= 6 && hour < 9) return { text: 'Madrugando,', name, end: '' };
  if (hour >= 9 && hour < 14) return { text: 'Buenos días,', name, end: '' };
  if (hour >= 14 && hour < 21) return { text: 'Buenas tardes,', name, end: '' };
  if (hour >= 21 && hour < 23) return { text: 'Buenas noches,', name, end: '' };
  return { text: '¿Insomnio,', name, end: '?' };
}

let quoteOffset = 0;

const tile = (tint, ico, value, label, note) => html`<li class="ft" style="--tc:${tint}"><span class="bi">${icon(ico, 21)}</span><b>${value}</b><small>${label}${note ? ` · ${note}` : ''}</small></li>`;

function nextDelivery() {
  const today = isoDate();
  const all = M.pendingDeadlines();
  const next = all.find((d) => d.date >= today);
  const late = all.filter((d) => d.date < today).length;
  let body;
  if (next) {
    const days = dayDiff(next.date, today);
    const when = days === 0 ? 'Vence hoy' : days === 1 ? 'Vence mañana' : `Faltan ${days} días`;
    const inner = html`<strong>${next.title}</strong>
      <span class="meta"><span class="m">${dot(M.subjectColor(next.subjectId))}${M.subjectName(next.subjectId)}</span><span class="m">${shortDate(next.date)}</span><span class="m">${when}</span></span>`;
    body = next.taskId
      ? html`<button type="button" class="next" data-action="task-edit" data-id="${next.taskId}">${inner}</button>`
      : html`<a class="next" href="${next.href}">${inner}</a>`;
  } else {
    body = html`<p class="quiet">No hay entregas con fecha a la vista.</p>`;
  }
  return html`<section class="block"><h2>Próxima entrega</h2>${body}
    ${late > 0 && html`<p class="warn">${icon('alert', 14)}${late === 1 ? '1 entrega vencida sin completar.' : `${late} entregas vencidas sin completar.`}</p>`}</section>`;
}

function weekProgress() {
  const monday = weekStart();
  const today = isoDate();
  const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(monday, i)));
  const weekTasks = getState().tasks.filter((t) => t.date >= days[0] && t.date <= days[6]);
  const counts = M.taskCounts(weekTasks);
  const seconds = days.map((d) => M.sumSeconds(M.sessionsBetween(d, d)));
  const max = Math.max(...seconds, 1);
  return html`<section class="block week-progress"><h2>Progreso semanal</h2><div class="week-card">
    <p>${counts.total ? `${counts.done} de ${counts.total} tareas de la semana completadas` : 'Sin tareas planificadas esta semana'}</p>
    ${progressBar(counts.percent || 0, 'Tareas de la semana completadas')}
    <ol class="mini-week" aria-label="Tiempo de estudio por día">
      ${days.map((d, i) => html`<li class="${d === today ? 'is-today' : ''}" title="${capitalize(weekdayName(d))}: ${formatDuration(seconds[i])}">
        <span class="col"><span style="height:${seconds[i] ? Math.max(6, (seconds[i] / max) * 100) : 0}%"></span></span>
        <abbr title="${weekdayName(d)}">${['L', 'M', 'X', 'J', 'V', 'S', 'D'][i]}</abbr>
        <span class="sr-only">${formatDuration(seconds[i])}</span></li>`)}
    </ol></div></section>`;
}

const ACTIVITY = {
  session: ['timer', 'Sesión'], task_done: ['check', 'Tarea completada'], task_new: ['plus', 'Tarea creada'],
  review_done: ['review', 'Revisado'], subject_new: ['subjects', 'Materia creada'], delivery_done: ['flag', 'Entrega completada'],
};

function activity() {
  const items = M.recentActivity(8);
  return html`<section class="block"><h2>Actividad reciente</h2>
    ${items.length ? html`<ul class="activity">${items.map((a) => html`<li>
      ${icon(ACTIVITY[a.type][0], 15)}
      <div><strong>${a.title}</strong>
        <span class="meta"><span class="m">${ACTIVITY[a.type][1]}${a.type === 'session' ? ` de ${formatDuration(a.duration)}` : ''}</span>
        ${a.type !== 'subject_new' && html`<span class="m">${M.subjectName(a.subjectId)}</span>`}
        <span class="m">${relativeDate(isoDate(a.at))}, ${isoTime(a.at)}</span></span></div></li>`)}</ul>`
      : html`<p class="quiet">Aquí aparecerán tus sesiones de estudio y las tareas que completes.</p>`}
  </section>`;
}

export const overviewView = {
  title: 'Overview',
  render: () => {
    const { settings, tasks, subjects, sessions } = getState();
    const g = greeting(settings.name);
    const totals = M.studyTotals();
    const counts = M.taskCounts();
    const upcoming = tasks.filter((t) => t.status !== 'completada').sort(M.compareTasks).slice(0, 6);
    const fresh = !tasks.length && !subjects.length && !sessions.length;
    const percent = counts.percent ?? 0;
    return html`
      <header class="page-head hero">
        <div>
          <p class="date">${capitalize(longDate(isoDate()))}</p>
          <h1>${g.text} <span class="name">${g.name}${g.end}</span></h1>
          <div class="quote"><p>${QUOTES[(quoteIndex() + quoteOffset) % QUOTES.length]}</p>
            ${iconButton('Otra frase', 'quote-next', 'refresh')}</div>
        </div>
        <div class="head-tools">
          <button type="button" class="icon-btn only-m" data-action="settings" aria-label="Ajustes" title="Ajustes">${icon('settings', 21)}</button>
          ${addButton('Nueva tarea', 'task-new')}
        </div>
      </header>

      ${fresh && html`<aside class="welcome">
        <div><h2>Tu espacio está en blanco.</h2><p>Crea una materia o un proyecto y después añade tareas o inicia el cronómetro. Todo lo que ves aquí se calcula con tus datos.</p></div>
        <div class="row">${button('Crear materia', 'subject-new', { ico: 'plus' })}<a class="btn" href="#/tools/timer">${icon('timer', 16)}<span>Abrir cronómetro</span></a></div>
      </aside>`}

      <section class="hv" aria-label="Tiempo de estudio"><div class="glow"></div>
        <small>Estudiado hoy</small>
        <div class="hb">${formatDuration(totals.today)}</div>
        <div class="hpl">
          <div><small>Esta semana</small><b>${formatDuration(totals.week)}</b></div>
          <div><small>Este mes</small><b>${formatDuration(totals.month)}</b></div>
        </div>
        <small>${counts.total ? `${counts.done} de ${counts.total} tareas completadas` : 'Aún no hay tareas'}</small>
        <div class="hp" role="progressbar" aria-label="Tareas completadas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div>
      </section>

      <ul class="stats tiles" aria-label="Resumen de tareas">
        ${tile('#A9BFA3', 'check', counts.done, 'Completadas')}
        ${tile('#B9A9D6', 'clock', counts.pending, 'Pendientes')}
        ${tile('#D8AFC0', 'stats', counts.percent === null ? '—' : `${counts.percent} %`, 'Completado')}
      </ul>

      <div class="columns">
        <div>
          <section class="block"><h2>Próximas tareas</h2>
            ${upcoming.length
              ? html`<ul class="tasks lined">${upcoming.map((t) => taskRow(t))}</ul><a class="more" href="#/planner">Abrir el planificador</a>`
              : emptyState({ art: 'tasks', title: 'Nada pendiente', text: tasks.length ? 'Has completado todas tus tareas.' : 'Cuando crees tareas, las más próximas aparecerán aquí.', action: button('Nueva tarea', 'task-new', { ico: 'plus' }) })}
          </section>
        </div>
        <div>${nextDelivery()}${weekProgress()}${activity()}</div>
      </div>`;
  },
};

export const overviewActions = (rerender) => ({
  'quote-next': () => { quoteOffset += 1; rerender(); },
});
