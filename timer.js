// Cronómetro basado en instantes reales: el tiempo se reconstruye a partir de marcas
// guardadas, así que no importa que el navegador pause o ralentice la pestaña.
import { getState, commit, emptyTimer, uid } from './storage.js';
import * as M from './model.js';
import { formatClock, formatDuration } from './dates.js';
import { html, icon, button, field, select, subjectOptions, toast, attempt, confirmDialog } from './ui.js';

export function elapsedMs(timer = getState().timer, now = Date.now()) {
  const running = timer.status === 'running' ? Math.max(0, now - timer.runningSince) : 0;
  return timer.accumulatedMs + running;
}

export const startTimer = () => commit(({ timer }) => {
  const now = Date.now();
  if (timer.status === 'idle') Object.assign(timer, { status: 'running', startedAt: now, runningSince: now, pausedAt: null, accumulatedMs: 0 });
  else if (timer.status === 'paused') Object.assign(timer, { status: 'running', runningSince: now, pausedAt: null });
});

export const pauseTimer = () => commit(({ timer }) => {
  if (timer.status !== 'running') return;
  const now = Date.now();
  Object.assign(timer, { accumulatedMs: elapsedMs(timer, now), status: 'paused', pausedAt: now, runningSince: null });
});

const cleared = (timer) => ({ ...emptyTimer(), subjectId: timer.subjectId });

export const resetTimer = () => commit((s) => { s.timer = cleared(s.timer); });

/** Detiene y guarda la sesión en la misma operación. */
export const finishTimer = () => commit((s) => {
  const { timer } = s;
  if (timer.status === 'idle') return null;
  const now = Date.now();
  const end = timer.status === 'paused' ? timer.pausedAt ?? now : now;
  const duration = Math.round(elapsedMs(timer, now) / 1000);
  let session = null;
  if (duration >= 1) {
    session = { id: uid(), subjectId: timer.subjectId, description: timer.description.trim(), start: timer.startedAt, end: Math.max(end, timer.startedAt), duration };
    s.sessions.push(session);
  }
  s.timer = cleared(timer);
  return session;
});

const STATUS = { idle: 'Detenido', running: 'En marcha', paused: 'En pausa' };

export function timerPanel() {
  const { timer, sessions } = getState();
  const recent = [...sessions].sort((a, b) => b.end - a.end)[0];
  return html`
    <section class="timer is-${timer.status}" aria-label="Cronómetro de estudio">
      <p class="timer-state" role="status"><span class="pulse" aria-hidden="true"></span>${STATUS[timer.status]}</p>
      <p class="clock" role="timer" data-clock>${formatClock(elapsedMs(timer))}</p>
      <div class="timer-controls">
        ${timer.status === 'idle' && button('Iniciar', 'timer-start', { kind: 'primary big-btn', ico: 'play', extra: 'data-focus="timer-main"' })}
        ${timer.status === 'running' && button('Pausar', 'timer-pause', { kind: 'primary big-btn', ico: 'pause', extra: 'data-focus="timer-main"' })}
        ${timer.status === 'paused' && button('Reanudar', 'timer-start', { kind: 'primary big-btn', ico: 'play', extra: 'data-focus="timer-main"' })}
        ${timer.status !== 'idle' && button('Finalizar y guardar', 'timer-finish', { kind: 'big-btn', ico: 'stop' })}
        ${timer.status !== 'idle' && button('Reiniciar', 'timer-reset', { kind: 'ghost', ico: 'reset' })}
      </div>
      <div class="timer-fields">
        ${field('Materia', select('subjectId', timer.subjectId || '', subjectOptions(), 'data-change="timer-subject" data-focus="timer-subject"'))}
        ${field('Descripción de la sesión', html`<input value="${timer.description}" maxlength="2000" placeholder="¿En qué vas a trabajar?" data-input="timer-desc" data-focus="timer-desc" autocomplete="off">`)}
      </div>
      <p class="hint">Puedes cambiar de pestaña, bloquear el dispositivo o cerrar fōlio.: el tiempo se calcula desde la hora real de inicio. La sesión se guarda al pulsar «Finalizar».</p>
      ${recent && html`<p class="hint">Última sesión: ${formatDuration(recent.duration)}, ${M.subjectName(recent.subjectId)}. <a href="#/tools/sessions">Ver historial</a></p>`}
    </section>`;
}

/** Refresca solo el texto del reloj, el título de la pestaña y el indicador global. */
export function paintClock() {
  const { timer } = getState();
  const value = formatClock(elapsedMs(timer));
  document.querySelectorAll('[data-clock]').forEach((el) => { if (el.textContent !== value) el.textContent = value; });
  const pill = document.querySelectorAll('[data-timer-pill]');
  pill.forEach((el) => {
    el.hidden = timer.status === 'idle';
    el.classList.toggle('is-paused', timer.status === 'paused');
    el.setAttribute('aria-label', `Cronómetro ${STATUS[timer.status].toLowerCase()}`);
  });
  return timer.status === 'running' ? value : null;
}

export const timerActions = () => ({
  'timer-start': () => attempt(startTimer),
  'timer-pause': () => attempt(pauseTimer),
  'timer-finish': () => {
    const result = attempt(() => ({ session: finishTimer() }));
    if (!result) return;
    if (!result.session) toast('La sesión duró menos de un segundo y no se ha guardado.');
    else if (result.session.duration > 12 * 3600) toast('Sesión guardada. Dura más de 12 horas: revísala en el historial.');
    else toast(`Sesión guardada: ${formatDuration(result.session.duration)}`);
  },
  'timer-reset': async () => {
    if (await confirmDialog({ title: '¿Reiniciar el cronómetro?', message: 'El tiempo actual se descartará sin guardarse.', confirmLabel: 'Reiniciar' })) attempt(resetTimer);
  },
  'timer-subject': (el) => attempt(() => commit((s) => { s.timer.subjectId = el.value || null; })),
  'timer-desc': (el) => attempt(() => commit((s) => { s.timer.description = el.value; }, { silent: true })),
  'timer-for': (el) => {
    if (getState().timer.status === 'idle') attempt(() => commit((s) => { s.timer.subjectId = el.dataset.id; }));
    else toast('Ya hay una sesión en curso. Finalízala antes de empezar otra.', 'error');
    location.hash = '#/tools/timer';
  },
});
