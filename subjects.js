// Materias: listado, ficha por pestañas y formularios.
import { getState } from './storage.js';
import * as M from './model.js';
import { SUBJECT_COLORS, SUBJECT_STATUS } from './config.js';
import { fullDate, shortDate, formatDuration, isoDate, isoTime, relativeDate } from './dates.js';
import { html, raw, icon, dot, button, addButton, iconButton, emptyState, progressBar, field, input, textarea, select, openModal, confirmDialog, attempt, safeUrl } from './ui.js';
import { taskRow } from './tasks.js';
import { sessionRow, reviewRow } from './tools.js';

const TABS = {
  resumen: 'Resumen', temario: 'Temario', objetivos: 'Objetivos', apuntes: 'Apuntes', recursos: 'Recursos',
  entregas: 'Entregas', debates: 'Debates', tareas: 'Tareas', sesiones: 'Sesiones', revisiones: 'Revisiones',
};

// ---- Formulario de materia --------------------------------------------------
export function openSubjectForm(id) {
  const existing = id ? M.subjectById(id) : null;
  const used = getState().subjects.length;
  const s = existing || { name: '', teacher: '', description: '', color: SUBJECT_COLORS[used % SUBJECT_COLORS.length].value, startDate: '', endDate: '', status: 'activa' };
  const palette = SUBJECT_COLORS.some((c) => c.value === s.color) ? SUBJECT_COLORS : [...SUBJECT_COLORS, { value: s.color, name: 'Actual' }];
  openModal({
    title: existing ? 'Editar materia' : 'Nueva materia',
    submitLabel: existing ? 'Guardar cambios' : 'Crear materia',
    body: html`<div class="form-grid">
      ${field('Nombre', input('name', s.name, { required: true, max: 200 }), { wide: true })}
      ${field('Profesor o responsable', input('teacher', s.teacher, { max: 200 }), { wide: true })}
      ${field('Descripción', textarea('description', s.description), { wide: true })}
      <fieldset class="field wide swatches"><legend class="field-label">Color</legend><div>
        ${palette.map((c) => html`<label title="${c.name}"><input type="radio" name="color" value="${c.value}" ${c.value === s.color ? 'checked' : ''}><span style="background:${c.value}"></span><span class="sr-only">${c.name}</span></label>`)}
      </div></fieldset>
      ${field('Fecha de inicio', input('startDate', s.startDate, { type: 'date' }), { half: true })}
      ${field('Fecha de finalización', input('endDate', s.endDate, { type: 'date' }), { half: true })}
      ${field('Estado', select('status', s.status, SUBJECT_STATUS), { wide: true })}
    </div>`,
    onSubmit: (v) => {
      if (v.startDate && v.endDate && v.endDate < v.startDate) return 'La fecha de finalización es anterior a la de inicio.';
      const saved = M.saveSubject({ ...v, id: existing?.id });
      attempt(() => {}, existing ? 'Materia actualizada' : 'Materia creada');
      if (!existing) location.hash = `#/subjects/${saved.id}`;
    },
  });
}

function openDeleteSubject(id) {
  const s = M.subjectById(id);
  if (!s) return;
  const r = M.subjectRelations(id);
  const related = r.tasks.length + r.sessions.length + r.reviews.length;
  openModal({
    title: 'Eliminar materia',
    submitLabel: 'Eliminar materia',
    danger: true,
    guard: false,
    body: html`
      <p>Vas a eliminar <strong>${s.name}</strong> junto con su temario, objetivos, apuntes, recursos, entregas y debates.</p>
      ${related > 0 && html`<fieldset class="choices">
        <legend>Tiene ${r.tasks.length} tarea(s), ${r.sessions.length} sesión(es) y ${r.reviews.length} revisión(es). ¿Qué hacemos con ellas?</legend>
        <label><input type="radio" name="mode" value="keep" checked><span><strong>Conservarlas sin materia</strong>El historial y el tiempo total se mantienen.</span></label>
        <label><input type="radio" name="mode" value="delete"><span><strong>Eliminarlas también</strong>Las estadísticas dejarán de contarlas.</span></label>
      </fieldset>`}
      <p class="hint">Esta acción no se puede deshacer.</p>`,
    onSubmit: (v) => {
      location.hash = '#/subjects';
      M.deleteSubject(id, v.mode === 'delete' ? 'delete' : 'keep');
      attempt(() => {}, 'Materia eliminada');
    },
  });
}

// ---- Formularios de elementos internos --------------------------------------
const ITEM_FORMS = {
  syllabus: { name: 'tema', fields: (i) => field('Tema', input('text', i.text, { required: true, max: 500 }), { wide: true }) },
  objectives: { name: 'objetivo', fields: (i) => field('Objetivo', input('text', i.text, { required: true, max: 500 }), { wide: true }) },
  notes: {
    name: 'apunte',
    fields: (i) => html`${field('Título', input('title', i.title, { required: true }), { wide: true })}
      ${field('Contenido', textarea('body', i.body, { rows: 12 }), { wide: true })}`,
  },
  resources: {
    name: 'recurso',
    fields: (i) => html`${field('Título', input('title', i.title, { required: true }), { wide: true })}
      ${field('Enlace', input('url', i.url, { max: 2000, placeholder: 'https://', extra: 'inputmode="url" autocapitalize="off" autocomplete="off"' }), { wide: true })}
      ${field('Nota', textarea('note', i.note, { rows: 2 }), { wide: true })}`,
  },
  deliveries: {
    name: 'entrega', female: true,
    fields: (i) => html`${field('Título', input('title', i.title, { required: true }), { wide: true })}
      ${field('Fecha de entrega', input('dueDate', i.dueDate, { type: 'date' }), { wide: true })}
      ${field('Notas', textarea('notes', i.notes), { wide: true })}`,
  },
  debates: {
    name: 'debate',
    fields: (i) => html`${field('Tema del debate', input('title', i.title, { required: true }), { wide: true })}
      ${field('Fecha límite', input('dueDate', i.dueDate, { type: 'date' }), { wide: true })}
      ${field('Ideas y aportaciones', textarea('notes', i.notes, { rows: 6 }), { wide: true })}`,
  },
};

function openItemForm(subjectId, key, itemId) {
  const subject = M.subjectById(subjectId);
  const existing = subject?.[key].find((i) => i.id === itemId);
  const cfg = ITEM_FORMS[key];
  const item = existing || { text: '', title: '', body: '', url: '', note: '', dueDate: '', notes: '' };
  openModal({
    title: existing ? `Editar ${cfg.name}` : `${cfg.female ? 'Nueva' : 'Nuevo'} ${cfg.name}`,
    body: html`<div class="form-grid">${cfg.fields(item)}</div>`,
    onSubmit: (v) => {
      if (key === 'resources' && v.url) {
        if (!/^[a-z][a-z0-9+.-]*:/i.test(v.url)) v.url = `https://${v.url}`;
        if (!safeUrl(v.url)) return 'El enlace debe empezar por https://, http:// o mailto:.';
      }
      const base = existing ? { id: existing.id } : { done: false, doneAt: null, createdAt: Date.now() };
      M.saveSubjectItem(subjectId, key, { ...base, ...v, ...(key === 'notes' ? { updatedAt: Date.now() } : {}) });
      attempt(() => {}, 'Guardado');
    },
  });
}

// ---- Listado ----------------------------------------------------------------
/** Carpeta de la materia (misma forma que en nōva). Lleva papeles cuando la materia tiene contenido. */
const folderSvg = (color, hasContent) => {
  const body = 'M10 12a8 8 0 0 1 8-8h24a8 8 0 0 1 6 3l5 6h49a8 8 0 0 1 8 8v63a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8z';
  return html`<svg viewBox="0 0 120 96" aria-hidden="true" focusable="false">
    <path d="${body}" fill="${color}"/><path d="${body}" fill="#000" opacity=".24"/>
    ${hasContent && html`<g class="pp"><rect x="20" y="16" width="80" height="50" rx="4" fill="#fff"/><rect x="27" y="26" width="42" height="4" rx="2" fill="#000" opacity=".12"/><rect x="27" y="35" width="30" height="4" rx="2" fill="#000" opacity=".12"/></g>`}
    <path d="M10 30a8 8 0 0 1 8-8h84a8 8 0 0 1 8 8v54a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8z" fill="${color}"/>
    <path d="M10 30a8 8 0 0 1 8-8h84a8 8 0 0 1 8 8v3H10z" fill="#fff" opacity=".32"/></svg>`;
};

function listView() {
  const { subjects, tasks, sessions } = getState();
  const order = ['activa', 'pausada', 'finalizada'];
  const sorted = [...subjects].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.name.localeCompare(b.name, 'es'));
  return html`
    <header class="page-head">
      <div><h1>Subjects</h1><p class="lede">Asignaturas, materias y proyectos.</p></div>
      <div class="head-tools">${addButton('Nueva materia', 'subject-new')}</div>
    </header>
    ${sorted.length ? html`<ul class="folders">${sorted.map((s) => {
      const p = M.subjectProgress(s);
      const time = M.sumSeconds(sessions.filter((x) => x.subjectId === s.id));
      const hasContent = p.total > 0 || time > 0 || tasks.some((t) => t.subjectId === s.id);
      return html`<li><a href="#/subjects/${s.id}">
        ${folderSvg(s.color, hasContent)}
        <span class="fn">${s.name}</span>
        <small>${s.status === 'activa' ? '' : `${SUBJECT_STATUS[s.status]} · `}${formatDuration(time)} · ${p.percent} %</small>
      </a></li>`;
    })}</ul>`
    : emptyState({ art: 'subjects', title: 'Todavía no hay materias', text: 'Una materia puede ser una asignatura del máster, un proyecto personal o cualquier área a la que quieras dedicar tiempo.', action: button('Crear materia', 'subject-new', { kind: 'primary', ico: 'plus' }) })}`;
}

// ---- Ficha ------------------------------------------------------------------
const sectionHead = (title, addLabel, key) => html`<header class="section-head"><h2>${title}</h2>
  ${addLabel && button(addLabel, 'item-new', { ico: 'plus', kind: 'small', id: key })}</header>`;

const itemTools = (key, item, label) => html`<span class="row-tools">
  ${iconButton(`Editar ${label}`, 'item-edit', 'edit', { id: `${key}:${item.id}` })}
  ${iconButton(`Eliminar ${label}`, 'item-delete', 'trash', { id: `${key}:${item.id}` })}</span>`;

const itemCheck = (key, item, label) => html`<button type="button" class="check" role="checkbox" aria-checked="${item.done ? 'true' : 'false'}"
  data-action="item-toggle" data-id="${key}:${item.id}" data-focus="item-${item.id}" aria-label="Completado: ${label}">${icon('check', 13)}</button>`;

function checklist(s, key, title, singular, emptyText) {
  const items = s[key];
  return html`${sectionHead(title, null, key)}
    <form class="quick-add" data-submit="item-quick" data-key="${key}">
      <input name="text" maxlength="500" placeholder="Añadir ${singular}" aria-label="Añadir ${singular}" data-focus="quick-${key}" autocomplete="off">
      <button type="submit" class="btn">${icon('plus', 16)}<span>Añadir</span></button>
    </form>
    ${items.length ? html`<p class="hint">${items.filter((i) => i.done).length} de ${items.length} completados</p>
      <ul class="rows">${items.map((i) => html`<li class="${i.done ? 'is-done' : ''}">${itemCheck(key, i, i.text)}<span class="row-main"><span class="row-title">${i.text}</span></span>${itemTools(key, i, i.text)}</li>`)}</ul>`
      : html`<p class="quiet">${emptyText}</p>`}`;
}

function datedList(s, key, title, addLabel, emptyText) {
  const items = [...s[key]].sort((a, b) => Number(a.done) - Number(b.done) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  return html`${sectionHead(title, addLabel, key)}
    ${items.length ? html`<ul class="rows">${items.map((i) => html`<li class="${i.done ? 'is-done' : ''}">
      ${itemCheck(key, i, i.title)}
      <span class="row-main"><span class="row-title">${i.title}</span>
        <span class="meta">${i.dueDate && html`<span class="m">${icon('calendar', 13)}${shortDate(i.dueDate)}</span>`}
        <span class="m">${i.done ? 'Completado' : 'Pendiente'}</span>
        ${!i.done && i.dueDate && i.dueDate < isoDate() && html`<span class="m overdue">Vencido</span>`}</span>
        ${i.notes && html`<span class="pre">${i.notes}</span>`}</span>
      ${itemTools(key, i, i.title)}</li>`)}</ul>`
      : html`<p class="quiet">${emptyText}</p>`}`;
}

const TAB_BODY = {
  resumen: (s) => {
    const p = M.subjectProgress(s);
    const r = M.subjectRelations(s.id);
    const pending = r.reviews.filter((x) => x.status === 'pendiente').length;
    return html`<div class="columns">
      <div>
        <section class="block"><h2>Sobre esta materia</h2>
          ${s.description ? html`<p class="pre">${s.description}</p>` : html`<p class="quiet">Sin descripción. Puedes añadirla desde «Editar».</p>`}
          <dl class="facts">
            <div><dt>Responsable</dt><dd>${s.teacher || '—'}</dd></div>
            <div><dt>Inicio</dt><dd>${s.startDate ? fullDate(s.startDate) : '—'}</dd></div>
            <div><dt>Finalización</dt><dd>${s.endDate ? fullDate(s.endDate) : '—'}</dd></div>
            <div><dt>Estado</dt><dd>${SUBJECT_STATUS[s.status]}</dd></div>
          </dl>
        </section>
      </div>
      <div>
        <section class="block"><h2>Progreso</h2><div class="card">
          <p class="big">${p.percent} %</p>
          ${progressBar(p.percent, 'Progreso de la materia', s.color)}
          <p class="hint" style="margin-top:8px">${p.total ? `${p.done} de ${p.total} elementos completados.` : 'Añade temas, objetivos, entregas o tareas para medir el avance.'}</p>
          ${p.total > 0 && html`<dl class="facts compact">${p.parts.filter((x) => x.total).map((x) => html`<div><dt>${x.label}</dt><dd>${x.done} / ${x.total}</dd></div>`)}</dl>`}
        </div></section>
        <section class="block"><h2>Tiempo dedicado</h2><div class="card">
          <p class="big" data-testid="subject-time">${formatDuration(M.sumSeconds(r.sessions))}</p>
          <p class="hint" style="margin-bottom:12px">${r.sessions.length} ${r.sessions.length === 1 ? 'sesión' : 'sesiones'}. ${pending} ${pending === 1 ? 'revisión pendiente' : 'revisiones pendientes'}.</p>
          ${button('Estudiar esta materia', 'timer-for', { ico: 'play', id: s.id, kind: 'primary' })}
        </div></section>
      </div></div>`;
  },
  temario: (s) => checklist(s, 'syllabus', 'Temario', 'un tema', 'Escribe los temas o bloques que tienes que cubrir.'),
  objetivos: (s) => checklist(s, 'objectives', 'Objetivos', 'un objetivo', 'Define qué quieres conseguir con esta materia.'),
  apuntes: (s) => html`${sectionHead('Apuntes', 'Nuevo apunte', 'notes')}
    ${s.notes.length ? html`<ul class="rows">${[...s.notes].sort((a, b) => b.updatedAt - a.updatedAt).map((n) => html`<li>
      <details class="row-main"><summary><span class="row-title">${n.title}</span><span class="meta"><span class="m">Actualizado: ${relativeDate(isoDate(n.updatedAt))}, ${isoTime(n.updatedAt)}</span></span></summary>
      <div class="pre note-body">${n.body || 'Sin contenido.'}</div></details>${itemTools('notes', n, n.title)}</li>`)}</ul>`
      : html`<p class="quiet">Guarda aquí ideas, resúmenes y esquemas en texto.</p>`}`,
  recursos: (s) => html`${sectionHead('Recursos y enlaces', 'Nuevo recurso', 'resources')}
    ${s.resources.length ? html`<ul class="rows">${s.resources.map((r) => html`<li>
      <span class="row-main">
        ${safeUrl(r.url) ? html`<a class="row-title" href="${safeUrl(r.url)}" target="_blank" rel="noopener noreferrer">${r.title} ${icon('link', 13)}</a>` : html`<span class="row-title">${r.title}</span>`}
        ${r.url && html`<span class="url">${r.url}</span>`}
        ${r.note && html`<span class="pre">${r.note}</span>`}</span>
      ${itemTools('resources', r, r.title)}</li>`)}</ul>`
      : html`<p class="quiet">Enlaces al campus, artículos, vídeos o carpetas compartidas.</p>`}`,
  entregas: (s) => datedList(s, 'deliveries', 'Entregas', 'Nueva entrega', 'Las entregas con fecha aparecen en el panel y en el planificador.'),
  debates: (s) => datedList(s, 'debates', 'Debates', 'Nuevo debate', 'Registra debates o foros en los que participar y tus ideas para cada uno.'),
  tareas: (s) => {
    const list = M.subjectRelations(s.id).tasks.sort(M.compareTasks);
    return html`<header class="section-head"><h2>Tareas</h2>${button('Nueva tarea', 'task-new', { ico: 'plus', kind: 'small', extra: `data-subject="${s.id}"` })}</header>
      ${list.length ? html`<ul class="tasks lined">${list.map((t) => taskRow(t, { showSubject: false, showDelete: true }))}</ul>` : html`<p class="quiet">No hay tareas asociadas a esta materia.</p>`}`;
  },
  sesiones: (s) => {
    const list = M.subjectRelations(s.id).sessions.sort((a, b) => b.start - a.start);
    return html`<header class="section-head"><h2>Sesiones de estudio</h2>${button('Añadir sesión', 'session-new', { ico: 'plus', kind: 'small', extra: `data-subject="${s.id}"` })}</header>
      ${list.length ? html`<p class="hint">Total: ${formatDuration(M.sumSeconds(list))}</p><ul class="rows">${list.map((x) => sessionRow(x, { showDate: true, showSubject: false }))}</ul>` : html`<p class="quiet">Todavía no has registrado tiempo en esta materia.</p>`}`;
  },
  revisiones: (s) => {
    const list = M.subjectRelations(s.id).reviews.sort((a, b) => a.status.localeCompare(b.status) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
    return html`<header class="section-head"><h2>Revisiones</h2>${button('Nueva revisión', 'review-new', { ico: 'plus', kind: 'small', extra: `data-subject="${s.id}"` })}</header>
      ${list.length ? html`<ul class="rows">${list.map((x) => reviewRow(x, { showSubject: false }))}</ul>` : html`<p class="quiet">Nada que repasar en esta materia.</p>`}`;
  },
};

function detailView(id, tab) {
  const s = M.subjectById(id);
  if (!s) {
    return emptyState({ art: 'subjects', title: 'Esta materia no existe', text: 'Puede que se haya eliminado.', action: html`<a class="btn" href="#/subjects">Ver materias</a>` });
  }
  const current = TABS[tab] ? tab : 'resumen';
  return html`
    <a class="back" href="#/subjects">${icon('back', 15)}Materias</a>
    <header class="page-head subject-head">
      <div><h1>${dot(s.color)}<span>${s.name}</span></h1><p class="lede">${s.teacher || 'Sin responsable'} <span class="tag">${SUBJECT_STATUS[s.status]}</span></p></div>
      <div class="head-tools">${button('Editar', 'subject-edit', { ico: 'edit', id: s.id, kind: 'small' })}${button('Eliminar', 'subject-delete', { ico: 'trash', kind: 'small ghost danger-text', id: s.id })}</div>
    </header>
    <div class="chips" role="navigation" aria-label="Secciones de la materia">
      ${Object.entries(TABS).map(([k, label]) => html`<a href="#/subjects/${s.id}/${k}" data-focus="tab-${k}" ${k === current ? 'aria-current="page"' : ''}>${label}</a>`)}
    </div>
    <div class="tab-panel">${TAB_BODY[current](s)}</div>`;
}

export const subjectsView = {
  title: 'Subjects',
  render: ([id, tab]) => (id ? detailView(id, tab) : listView()),
};

const currentSubjectId = () => location.hash.split('/')[2];
const splitRef = (el) => el.dataset.id.split(':');

export const subjectActions = () => ({
  'subject-new': () => openSubjectForm(),
  'subject-edit': (el) => openSubjectForm(el.dataset.id),
  'subject-delete': (el) => openDeleteSubject(el.dataset.id),
  'item-new': (el) => openItemForm(currentSubjectId(), el.dataset.id),
  'item-edit': (el) => { const [k, id] = splitRef(el); openItemForm(currentSubjectId(), k, id); },
  'item-toggle': (el) => { const [k, id] = splitRef(el); attempt(() => M.toggleSubjectItem(currentSubjectId(), k, id)); },
  'item-delete': async (el) => {
    const [k, id] = splitRef(el);
    const subjectId = currentSubjectId();
    const item = M.subjectById(subjectId)?.[k].find((i) => i.id === id);
    if (item && await confirmDialog({ title: `¿Eliminar este elemento?`, message: `«${item.title || item.text}» se eliminará definitivamente.` })) {
      attempt(() => M.deleteSubjectItem(subjectId, k, id), 'Eliminado');
    }
  },
  'item-quick': (form) => {
    const text = form.elements.text.value.trim();
    if (!text) return;
    form.elements.text.value = '';
    attempt(() => M.saveSubjectItem(currentSubjectId(), form.dataset.key, { text, done: false, doneAt: null }));
  },
});
