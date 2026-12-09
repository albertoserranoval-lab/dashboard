// Arranque: navegación, delegación de eventos, repintado y service worker.
import { getState, commit, subscribe, issues, refresh } from './storage.js';
import { html, icon, toast, openModal, field, input, attempt } from './ui.js';
import { THEMES, MODES } from './config.js';
import { overviewView, overviewActions } from './overview.js';
import { plannerView, taskActions } from './tasks.js';
import { subjectsView, subjectActions } from './subjects.js';
import { statisticsView, statsActions } from './statistics.js';
import { toolsView, toolActions } from './tools.js';
import { timerActions, paintClock } from './timer.js';
import { isoDate } from './dates.js';

const ROUTES = {
  overview: { view: overviewView, label: 'Overview', short: 'Overview', icon: 'overview' },
  planner: { view: plannerView, label: 'Weekly Planner', short: 'Planner', icon: 'planner' },
  subjects: { view: subjectsView, label: 'Subjects', short: 'Subjects', icon: 'subjects' },
  statistics: { view: statisticsView, label: 'Statistics', short: 'Stats', icon: 'stats' },
  tools: { view: toolsView, label: 'Tools', short: 'Tools', icon: 'tools' },
};

const main = document.getElementById('main');
const nav = document.getElementById('nav');
const tip = document.getElementById('tip');
let renderedDay = isoDate();
let renderedHour = new Date().getHours();
let renderedRoute = '';

const route = () => {
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/');
  return ROUTES[name] ? { name, params } : { name: 'overview', params: [] };
};

nav.innerHTML = String(html`
  <a class="brand" href="#/overview" aria-label="fōlio., ir a Overview">
    <img class="logo-light" src="assets/logo/folio-logo-on-light.svg" alt="fōlio." width="104" height="49">
    <img class="logo-dark" src="assets/logo/folio-logo-on-dark.svg" alt="fōlio." width="104" height="49">
  </a>
  <i class="lens" aria-hidden="true"></i>
  ${Object.entries(ROUTES).map(([key, r]) => html`<a href="#/${key}" data-route="${key}">${icon(r.icon, 25)}<span class="long">${r.label}</span><span class="short">${r.short}</span></a>`)}
  <div class="nav-foot">
    <p class="descriptor">Your personal workspace.</p>
    <button type="button" data-action="settings">${icon('settings', 21)}<span>Ajustes</span></button>
  </div>`);

// ---- Tema y modo ------------------------------------------------------------
const dark = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const { theme, mode } = getState().settings;
  const isDark = mode === 'dark' || (mode === 'auto' && dark.matches);
  document.documentElement.dataset.t = theme;
  document.documentElement.dataset.m = isDark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#000000' : '#F2F2F7');
}
dark.addEventListener('change', applyTheme);

function openSettings() {
  const { settings } = getState();
  openModal({
    title: 'Ajustes',
    submitLabel: 'Listo',
    body: html`<div class="form-grid">
      ${field('Tu nombre', input('name', settings.name, { max: 60, placeholder: 'Cómo quieres que te salude' }))}
      <fieldset class="field swatches"><legend class="field-label">Color</legend><div>
        ${Object.entries(THEMES).map(([key, t]) => html`<label title="${t.label}"><input type="radio" name="theme" value="${key}" ${key === settings.theme ? 'checked' : ''}><span style="background:${t.tint}"></span><span class="sr-only">${t.label}</span></label>`)}
      </div></fieldset>
      <fieldset class="field segmented"><legend class="field-label">Apariencia</legend><div>
        ${Object.entries(MODES).map(([key, label]) => html`<label><input type="radio" name="mode" value="${key}" ${key === settings.mode ? 'checked' : ''}><span>${label}</span></label>`)}
      </div></fieldset>
    </div>
    <p class="hint">Los ajustes se guardan en este dispositivo, igual que el resto de tus datos.</p>`,
    onSubmit: (v) => {
      attempt(() => commit((s) => {
        s.settings.name = v.name.slice(0, 60) || s.settings.name;
        s.settings.theme = Object.hasOwn(THEMES, v.theme) ? v.theme : s.settings.theme;
        s.settings.mode = Object.hasOwn(MODES, v.mode) ? v.mode : s.settings.mode;
      }));
    },
  });
}

function render() {
  const { name, params } = route();
  const { view } = ROUTES[name];
  const focused = document.activeElement?.closest?.('#main') ? document.activeElement : null;
  const focusKey = focused?.dataset.focus;
  const caret = focused && 'selectionStart' in focused ? focused.selectionStart : null;
  const opened = [...main.querySelectorAll('details')].map((d) => d.open);
  hideTip();
  main.classList.toggle('an', renderedRoute !== name + params[0]);
  renderedRoute = name + params[0];
  applyTheme();
  try {
    main.innerHTML = String(view.render(params));
  } catch (error) {
    console.error(error);
    main.innerHTML = String(html`<div class="empty" role="alert"><h3>No se ha podido mostrar esta pantalla</h3><p>Tus datos siguen guardados. Recarga la página o exporta una copia desde <a href="#/tools/backup">Backup</a>.</p></div>`);
  }
  main.querySelectorAll('details').forEach((d, i) => { if (opened[i]) d.open = true; });
  if (focusKey) {
    const target = main.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`);
    target?.focus({ preventScroll: true });
    if (target && caret !== null) try { target.setSelectionRange(caret, caret); } catch { /* tipo sin cursor */ }
  }
  nav.querySelectorAll('a[data-route]').forEach((a) => {
    if (a.dataset.route === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  nav.style.setProperty('--k', Object.keys(ROUTES).indexOf(name));
  main.querySelector('.chips [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  document.title = `${view.title} · fōlio.`;
  renderedDay = isoDate();
  renderedHour = new Date().getHours();
  tick();
}

const actions = {
  ...overviewActions(render),
  ...taskActions(render),
  ...subjectActions(),
  ...statsActions(render),
  ...toolActions(render),
  ...timerActions(),
  settings: openSettings,
};

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (el) actions[el.dataset.action]?.(el, event);
});
for (const [type, attr] of [['change', 'change'], ['input', 'input']]) {
  document.addEventListener(type, (event) => {
    const el = event.target.closest(`[data-${attr}]`);
    if (el) actions[el.dataset[attr]]?.(el, event);
  });
}
document.addEventListener('submit', (event) => {
  const form = event.target.closest('[data-submit]');
  if (!form) return;
  event.preventDefault();
  actions[form.dataset.submit]?.(form, event);
});

// ---- Información al pasar sobre los gráficos --------------------------------
function showTip(el) {
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = tip.offsetWidth;
  tip.style.left = `${Math.min(Math.max(8, r.left + r.width / 2 - w / 2), document.documentElement.clientWidth - w - 8)}px`;
  tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 6)}px`;
}
function hideTip() { tip.hidden = true; }
for (const type of ['pointerover', 'focusin', 'click']) {
  document.addEventListener(type, (e) => {
    const el = e.target.closest?.('[data-tip]');
    if (el) showTip(el); else hideTip();
  });
}
window.addEventListener('scroll', hideTip, { passive: true });

// ---- Reloj ------------------------------------------------------------------
const baseTitle = () => `${ROUTES[route().name].view.title} · fōlio.`;
function tick() {
  const running = paintClock();
  document.title = running ? `${running} · fōlio.` : baseTitle();
}
setInterval(tick, 250);

/** Al cambiar de hora o de día se actualizan saludo, fecha y "hoy". */
function checkClock() {
  const stale = isoDate() !== renderedDay || (route().name === 'overview' && new Date().getHours() !== renderedHour);
  if (stale && !document.querySelector('dialog[open]')) render();
}
setInterval(checkClock, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (refresh()) render(); else checkClock();
  tick();
});
window.addEventListener('pageshow', (e) => { if (e.persisted) { refresh(); render(); } });

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
  // Se anuncia la nueva pantalla sin robar el foco a las pestañas internas.
  if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest('#nav')) {
    main.focus({ preventScroll: true });
  }
});
subscribe(() => render());

document.querySelector('.skip')?.addEventListener('click', (e) => { e.preventDefault(); main.focus(); });

render();
document.documentElement.classList.add('ready');
issues.forEach((message) => {
  const banner = document.createElement('p');
  banner.className = 'banner';
  banner.setAttribute('role', 'alert');
  banner.textContent = message;
  document.getElementById('banners').append(banner);
});
window.addEventListener('error', () => toast('Ha ocurrido un error inesperado. Tus datos guardados no se ven afectados.', 'error'));

// Pide al navegador que no borre los datos cuando falte espacio (sin ventanas emergentes en la mayoría).
if (getState().tasks.length || getState().subjects.length) navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && window.isSecureContext && /^https?:/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((e) => console.warn('Service worker no registrado:', e));
  });
}
