// Estadísticas calculadas sobre los datos reales. Gráficos propios en HTML y SVG.
import { getState } from './storage.js';
import * as M from './model.js';
import { isoDate, parseDate, addDays, weekStart, shortDate, monthName, monthShort, weekdayName, capitalize, formatDuration } from './dates.js';
import { html, icon, button, iconButton, emptyState, dot } from './ui.js';

const ui = { range: 'week', offset: 0 };
const RANGES = { week: 'Semana', month: 'Mes', year: 'Año', all: 'Todo' };

function period() {
  const now = new Date();
  if (ui.range === 'week') {
    const start = addDays(weekStart(now), ui.offset * 7);
    return { from: isoDate(start), to: isoDate(addDays(start, 6)), label: `${shortDate(start)} – ${shortDate(addDays(start, 6))}` };
  }
  if (ui.range === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth() + ui.offset, 1);
    return { from: isoDate(start), to: isoDate(new Date(start.getFullYear(), start.getMonth() + 1, 0)), label: capitalize(monthName(start)) };
  }
  if (ui.range === 'year') {
    const y = now.getFullYear() + ui.offset;
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
  }
  return { from: '0000-01-01', to: '9999-12-31', label: 'Todo el periodo' };
}

/** Agrupa el tiempo en columnas según la amplitud del periodo. */
function buckets({ from, to }, sessions) {
  const perDay = new Map();
  sessions.forEach((s) => {
    const d = isoDate(s.start);
    perDay.set(d, (perDay.get(d) || 0) + s.duration);
  });
  const byMonth = (months) => months.map(({ key, label, title }) => ({
    label, title, value: [...perDay].filter(([d]) => d.startsWith(key)).reduce((n, [, v]) => n + v, 0),
  }));
  if (ui.range === 'week' || ui.range === 'month') {
    const out = [];
    for (let d = parseDate(from); isoDate(d) <= to; d = addDays(d, 1)) {
      const key = isoDate(d);
      out.push({
        label: ui.range === 'week' ? weekdayName(d).slice(0, 3) : String(d.getDate()),
        title: `${capitalize(weekdayName(d))} ${shortDate(d)}`,
        value: perDay.get(key) || 0,
      });
    }
    return out;
  }
  const month = (y, m, withYear) => {
    const d = new Date(y, m, 1);
    return { key: isoDate(d).slice(0, 7), label: withYear ? `${monthShort(d)} ${String(y).slice(2)}` : monthShort(d), title: capitalize(monthName(d)) };
  };
  if (ui.range === 'year') {
    const y = Number(from.slice(0, 4));
    return byMonth(Array.from({ length: 12 }, (_, m) => month(y, m)));
  }
  if (!sessions.length) return [];
  const first = new Date(Math.min(...sessions.map((s) => s.start)));
  const last = new Date(Math.max(Date.now(), ...sessions.map((s) => s.start)));
  const span = (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth() + 1;
  if (span > 24) {
    return byMonth(Array.from({ length: last.getFullYear() - first.getFullYear() + 1 }, (_, i) => {
      const y = String(first.getFullYear() + i);
      return { key: y, label: y, title: y };
    }));
  }
  return byMonth(Array.from({ length: span }, (_, i) => month(first.getFullYear(), first.getMonth() + i, true)));
}

/** Máximo "redondo" del eje, en segundos. */
function niceMax(seconds) {
  const steps = [60, 300, 600, 900, 1800, 3600, 7200, 14400, 21600, 28800, 36000];
  const found = steps.find((s) => s >= seconds);
  if (found) return found;
  const hours = seconds / 3600;
  const mag = 10 ** Math.floor(Math.log10(hours));
  return [1, 2, 4, 5, 10].map((m) => m * mag).find((v) => v >= hours) * 3600;
}

function columnChart(data, label, { highlight } = {}) {
  const max = niceMax(Math.max(...data.map((d) => d.value), 1));
  const every = data.length > 12 ? Math.ceil(data.length / 8) : 1;
  return html`
    <figure class="chart" aria-label="${label}">
      <div class="plot">
        <div class="grid" aria-hidden="true">${[1, 0.5, 0].map((f) => html`<span style="bottom:${f * 100}%"><em>${f ? formatDuration(max * f) : '0'}</em></span>`)}</div>
        <ol class="cols ${data.length > 20 ? 'dense' : ''}">${data.map((d, i) => html`
          <li class="${highlight === i ? 'is-peak' : ''}">
            <button type="button" class="col" data-tip="${d.title}: ${formatDuration(d.value)}" aria-label="${d.title}: ${formatDuration(d.value)}">
              <span style="height:${d.value ? Math.max(1.5, (d.value / max) * 100) : 0}%"></span></button>
            <span class="x ${i % every ? 'skip' : ''} ${data.length > 7 && i % (every * 2) ? 'skip-sm' : ''}" aria-hidden="true">${d.label}</span>
          </li>`)}</ol>
      </div>
    </figure>`;
}

const dataTable = (caption, rows) => html`
  <details class="data-table"><summary>Ver como tabla</summary>
    <table><caption class="sr-only">${caption}</caption><thead><tr><th scope="col">Periodo</th><th scope="col">Tiempo</th></tr></thead>
    <tbody>${rows.map((r) => html`<tr><th scope="row">${r.title}</th><td>${formatDuration(r.value)}</td></tr>`)}</tbody></table>
  </details>`;

function distribution(sessions) {
  const totals = new Map();
  sessions.forEach((s) => totals.set(s.subjectId, (totals.get(s.subjectId) || 0) + s.duration));
  const sum = M.sumSeconds(sessions);
  const rows = [...totals].sort((a, b) => b[1] - a[1]);
  return html`<ul class="hbars">${rows.map(([id, v]) => html`<li>
    <span class="hbar-label">${dot(M.subjectColor(id))}${M.subjectName(id)}</span>
    <span class="hbar-value">${formatDuration(v)}<em>${Math.round((v / sum) * 100)} %</em></span>
    <span class="hbar"><span style="width:${(v / sum) * 100}%;background:${M.subjectColor(id)}"></span></span></li>`)}</ul>`;
}

/** Mapa de las últimas 12 semanas: intensidad según el tiempo de cada día. */
function heatmap() {
  const { sessions, tasks } = getState();
  const today = isoDate();
  const first = addDays(weekStart(), -77);
  const days = Array.from({ length: 84 }, (_, i) => {
    const d = isoDate(addDays(first, i));
    return {
      d,
      seconds: M.sumSeconds(M.sessionsBetween(d, d, sessions)),
      done: tasks.filter((t) => t.completedAt && isoDate(t.completedAt) === d).length,
    };
  });
  const level = (s) => (!s ? 0 : s < 1800 ? 1 : s < 3600 ? 2 : s < 7200 ? 3 : 4);
  const week = days.slice(-7).filter((x) => x.d <= today);
  const active = week.filter((x) => x.seconds || x.done).length;
  return html`
    <p class="hint">Esta semana: ${active} ${active === 1 ? 'día' : 'días'} con actividad y ${week.reduce((n, x) => n + x.done, 0)} tareas completadas.</p>
    <div class="heat" role="group" aria-label="Actividad diaria de las últimas 12 semanas">
      <div class="heat-days" aria-hidden="true">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => html`<span>${x}</span>`)}</div>
      <div class="heat-grid">${days.map((x) => {
        const tip = `${capitalize(weekdayName(x.d))} ${shortDate(x.d)}: ${formatDuration(x.seconds)}, ${x.done} ${x.done === 1 ? 'tarea completada' : 'tareas completadas'}`;
        return x.d > today ? html`<span class="cell future"></span>`
          : html`<button type="button" class="cell l${level(x.seconds)} ${x.done ? 'has-done' : ''}" data-tip="${tip}" aria-label="${tip}" tabindex="-1"></button>`;
      })}</div>
    </div>
    <p class="legend"><span>Menos</span><i class="cell l0"></i><i class="cell l1"></i><i class="cell l2"></i><i class="cell l3"></i><i class="cell l4"></i><span>Más (2 h o más)</span><i class="cell l0 has-done"></i><span>Tareas completadas</span></p>`;
}

const stat = (label, value, id) => html`<div class="stat"><dt>${label}</dt><dd data-testid="${id}">${value}</dd></div>`;

export const statisticsView = {
  title: 'Statistics',
  render: () => {
    const { sessions, tasks } = getState();
    const head = html`<header class="page-head"><div><h1>Statistics</h1><p class="lede">Lo que dicen tus registros.</p></div></header>`;
    if (!sessions.length && !tasks.length) {
      return html`${head}${emptyState({ art: 'stats', title: 'Aún no hay nada que medir', text: 'Registra una sesión de estudio o crea una tarea y aquí verás cómo evoluciona tu tiempo.', action: html`<a class="btn primary" href="#/tools/timer">${icon('timer', 16)}<span>Abrir cronómetro</span></a>` })}`;
    }
    const totals = M.studyTotals();
    const p = period();
    const inPeriod = M.sessionsBetween(p.from, p.to, sessions);
    const periodTasks = tasks.filter((t) => t.date >= p.from && t.date <= p.to);
    const counts = M.taskCounts(periodTasks);
    const series = buckets(p, inPeriod);
    const weekdays = Array.from({ length: 7 }, (_, i) => {
      const name = capitalize(weekdayName(addDays(new Date(2024, 0, 1), i))); // 1-1-2024 fue lunes
      const value = M.sumSeconds(inPeriod.filter((s) => (new Date(s.start).getDay() + 6) % 7 === i));
      return { label: name.slice(0, 3), title: name, value };
    });
    const best = weekdays.reduce((b, d, i) => (d.value > weekdays[b].value ? i : b), 0);
    const noTime = html`<div class="chart-empty"><img src="assets/images/empty-stats.svg" alt="" width="120" height="84"><p>Sin tiempo registrado en este periodo.</p></div>`;

    return html`${head}
      <dl class="stats" aria-label="Tiempo de estudio">
        ${stat('Hoy', formatDuration(totals.today), 'st-today')}
        ${stat('Esta semana', formatDuration(totals.week), 'st-week')}
        ${stat('Este mes', formatDuration(totals.month), 'st-month')}
        ${stat('Total', formatDuration(totals.total), 'st-total')}
      </dl>

      <div class="toolbar period-bar">
        <div class="tabs" role="group" aria-label="Periodo">${Object.entries(RANGES).map(([k, l]) => html`<button type="button" data-action="stats-range" data-id="${k}" data-focus="range-${k}" aria-pressed="${ui.range === k ? 'true' : 'false'}">${l}</button>`)}</div>
        ${ui.range !== 'all' ? html`<div class="week-nav">
          ${iconButton('Periodo anterior', 'stats-prev', 'left')}<strong aria-live="polite">${p.label}</strong>${iconButton('Periodo siguiente', 'stats-next', 'right')}
          ${ui.offset !== 0 && button('Actual', 'stats-now', { kind: 'small' })}</div>` : html`<strong>${p.label}</strong>`}
      </div>

      <section class="block"><h2>Tareas del periodo</h2>
        <dl class="stats small">
          ${stat('Completadas', counts.done, 'st-done')}
          ${stat('Pendientes', counts.pending, 'st-pending')}
          ${stat('Finalización', counts.percent === null ? '—' : `${counts.percent} %`, 'st-percent')}
          ${stat('Tiempo en el periodo', formatDuration(M.sumSeconds(inPeriod)), 'st-period')}
        </dl>
        <p class="hint">Se cuentan las tareas cuya fecha cae dentro del periodo.</p>
      </section>

      <section class="block"><h2>Evolución del tiempo de estudio</h2>
        ${inPeriod.length ? html`${columnChart(series, 'Tiempo de estudio a lo largo del periodo')}${dataTable('Evolución', series)}` : noTime}
      </section>

      <div class="columns even">
        <section class="block"><h2>Distribución por materias</h2>${inPeriod.length ? distribution(inPeriod) : noTime}</section>
        <section class="block"><h2>Días más productivos</h2>
          ${inPeriod.length ? html`<p class="hint">${weekdays[best].title} acumula más tiempo: ${formatDuration(weekdays[best].value)}.</p>
            ${columnChart(weekdays, 'Tiempo total por día de la semana', { highlight: best })}${dataTable('Por día de la semana', weekdays)}` : noTime}
        </section>
      </div>

      <section class="block"><h2>Actividad semanal</h2><div class="heat-card">${heatmap()}</div></section>`;
  },
};

export const statsActions = (rerender) => {
  const set = (patch) => { Object.assign(ui, patch); rerender(); };
  return {
    'stats-range': (el) => set({ range: el.dataset.id, offset: 0 }),
    'stats-prev': () => set({ offset: ui.offset - 1 }),
    'stats-next': () => set({ offset: ui.offset + 1 }),
    'stats-now': () => set({ offset: 0 }),
  };
};
