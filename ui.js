// Piezas de interfaz compartidas: plantillas seguras, modales, avisos y campos de formulario.
import { iconSvg } from './icons.js';
import { getState } from './storage.js';

// ---- Plantillas con escapado automático -------------------------------------
class Safe {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
export const raw = (v) => new Safe(String(v));
const interpolate = (v) => {
  if (v instanceof Safe) return v.value;
  if (Array.isArray(v)) return v.map(interpolate).join('');
  if (v === null || v === undefined || v === false) return '';
  return escapeHtml(v);
};
export const html = (strings, ...values) =>
  new Safe(strings.reduce((out, s, i) => out + s + (i < values.length ? interpolate(values[i]) : ''), ''));

export const icon = (name, size) => raw(iconSvg(name, size));
export const safeUrl = (url) => (/^(https?:\/\/|mailto:)/i.test(url.trim()) ? url.trim() : '');

// ---- Componentes ------------------------------------------------------------
export const emptyState = ({ art, title, text, action }) => html`
  <div class="empty">
    ${art && html`<img src="assets/images/empty-${art}.svg" alt="" width="160" height="112">`}
    <h3>${title}</h3>
    ${text && html`<p>${text}</p>`}
    ${action}
  </div>`;

export const button = (label, action, { kind = '', ico, id, extra = '' } = {}) => html`
  <button type="button" class="btn ${kind}" data-action="${action}" ${id ? raw(`data-id="${escapeHtml(id)}"`) : ''} ${raw(extra)}>
    ${ico && icon(ico, 16)}<span>${label}</span></button>`;

export const addButton = (label, action, { id, extra = '' } = {}) => html`
  <button type="button" class="add" data-action="${action}" ${id ? raw(`data-id="${escapeHtml(id)}"`) : ''} ${raw(extra)} title="${label}">${icon('plus', 19)}<span>${label}</span></button>`;

export const iconButton = (label, action, ico, { id, kind = '' } = {}) => html`
  <button type="button" class="icon-btn ${kind}" data-action="${action}" ${id ? raw(`data-id="${escapeHtml(id)}"`) : ''} aria-label="${label}" title="${label}">${icon(ico, 17)}</button>`;

export const progressBar = (percent, label, color) => html`
  <div class="bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
    <span style="width:${percent}%${color ? `;background:${color}` : ''}"></span>
  </div>`;

export const dot = (color) => html`<span class="dot" style="background:${color}"></span>`;

// ---- Campos -----------------------------------------------------------------
export const field = (label, control, { hint, wide, half } = {}) => html`
  <label class="field ${wide ? 'wide' : ''} ${half ? 'half' : ''}">
    <span class="field-label">${label}</span>${control}
    ${hint && html`<span class="hint">${hint}</span>`}
  </label>`;
export const input = (name, value = '', { type = 'text', required, max = 300, placeholder = required ? 'Obligatorio' : '', extra = '' } = {}) => html`
  <input name="${name}" type="${type}" value="${value}" ${required ? 'required' : ''} ${type === 'text' || type === 'url' ? raw(`maxlength="${max}"`) : ''} placeholder="${placeholder}" ${raw(extra)}>`;
export const textarea = (name, value = '', { rows = 3 } = {}) =>
  html`<textarea name="${name}" rows="${rows}">${value}</textarea>`;
export const select = (name, value, options, extra = '') => html`
  <select name="${name}" ${raw(extra)}>
    ${Object.entries(options).map(([v, l]) => html`<option value="${v}" ${v === (value ?? '') ? 'selected' : ''}>${l}</option>`)}
  </select>`;
export const subjectOptions = (noneLabel = 'Sin materia') => ({
  '': noneLabel,
  ...Object.fromEntries([...getState().subjects].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((s) => [s.id, s.name])),
});
export const segmented = (name, value, options, legend) => html`
  <fieldset class="field segmented">
    <legend class="field-label">${legend}</legend>
    <div>${Object.entries(options).map(([v, l]) => html`
      <label><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''}><span>${l}</span></label>`)}</div>
  </fieldset>`;

export const formValues = (form) =>
  Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));

// ---- Avisos -----------------------------------------------------------------
export function toast(message, type = 'ok') {
  // Un <dialog> modal queda por encima de todo: el aviso debe ir dentro de él.
  const open = [...document.querySelectorAll('dialog[open]')].pop();
  let region = document.getElementById('toasts');
  if (open) {
    region = open.querySelector('.toast-region');
    if (!region) {
      region = document.createElement('div');
      region.className = 'toast-region';
      open.append(region);
    }
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `${iconSvg(type === 'error' ? 'alert' : 'check', 16)}<span>${escapeHtml(message)}</span>`;
  region.append(el);
  setTimeout(() => el.remove(), type === 'error' ? 6000 : 2800);
}

/** Ejecuta una operación y muestra un mensaje comprensible si falla. */
export function attempt(fn, success) {
  try {
    const result = fn();
    if (success) toast(success);
    return result ?? true;
  } catch (error) {
    console.warn(error);
    toast(error.message || 'Algo no ha funcionado.', 'error');
    return false;
  }
}

// ---- Modales ----------------------------------------------------------------
/**
 * Abre una hoja inferior (<dialog>). onSubmit recibe (valores, form); si devuelve false o un texto
 * (mensaje de error) la hoja sigue abierta. Los formularios usan la barra superior estilo iOS
 * (Cancelar · título · acción); las acciones destructivas usan botones al pie.
 */
export function openModal({ title, body, submitLabel = 'Guardar', cancelLabel = 'Cancelar', onSubmit, onDelete, danger, extraActions, onMount, guard = true }) {
  const opener = document.activeElement;
  const dialog = document.createElement('dialog');
  const bar = !danger && !!onSubmit;
  dialog.className = `modal${bar ? '' : ' sheet-footer'}`;
  dialog.setAttribute('aria-labelledby', 'modal-title');
  dialog.innerHTML = String(html`
    <form novalidate>
      <header>
        ${bar
          ? html`<button type="button" class="lk" data-close>${cancelLabel}</button>
                 <h2 id="modal-title">${title}</h2>
                 <button type="submit" class="lk b">${submitLabel}</button>`
          : html`<h2 id="modal-title">${title}</h2>
                 <button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('close')}</button>`}
      </header>
      <div class="modal-body">
        <p class="form-error" role="alert" hidden></p>
        ${body}
        ${bar && onDelete && html`<button type="button" class="btn form-delete" data-delete>${icon('trash', 16)}<span>Eliminar</span></button>`}
      </div>
      ${!bar && html`<footer>
        ${extraActions}
        <span class="spacer"></span>
        ${cancelLabel && html`<button type="button" class="btn ghost" data-close>${cancelLabel}</button>`}
        ${onSubmit && html`<button type="submit" class="btn ${danger ? 'danger' : 'primary'}">${submitLabel}</button>`}
      </footer>`}
    </form>`);
  document.body.append(dialog);

  const form = dialog.querySelector('form');
  let dirty = false;
  const close = () => {
    dialog.close();
    dialog.remove();
    if (opener?.isConnected) opener.focus();
    document.dispatchEvent(new CustomEvent('folio:modal-closed'));
  };
  const requestClose = async () => {
    if (guard && dirty && !(await confirmDialog({
      title: '¿Descartar los cambios?', message: 'Lo que has escrito no se guardará.', confirmLabel: 'Descartar',
    }))) return;
    close();
  };

  form.addEventListener('input', () => { dirty = true; });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); requestClose(); });
  dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', requestClose));
  dialog.querySelector('[data-delete]')?.addEventListener('click', async () => {
    if (await onDelete()) close();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const errorBox = form.querySelector('.form-error');
    errorBox.hidden = true;
    const showError = (msg, el) => {
      errorBox.textContent = msg;
      errorBox.hidden = false;
      (el || errorBox).scrollIntoView({ block: 'nearest' });
      el?.focus();
    };
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    const invalid = [...form.elements].find((el) =>
      el.willValidate && (!el.validity.valid || (el.required && typeof el.value === 'string' && !el.value.trim())));
    if (invalid) {
      invalid.setAttribute('aria-invalid', 'true');
      const name = invalid.closest('.field')?.querySelector('.field-label')?.textContent || 'campo';
      const missing = invalid.validity.valueMissing || !invalid.value.trim();
      showError(missing ? `Completa el campo «${name}».` : `Revisa el campo «${name}»: el valor no es válido.`, invalid);
      return;
    }
    try {
      const result = onSubmit?.(formValues(form), form);
      if (typeof result === 'string') showError(result);
      else if (result !== false) close();
    } catch (error) {
      showError(error.message);
    }
  });

  dialog.showModal();
  onMount?.(dialog, close);
  // En pantallas táctiles no se enfoca un campo para no abrir el teclado de golpe.
  const first = matchMedia('(pointer: fine)').matches
    ? dialog.querySelector('.modal-body input:not([type=radio]):not([type=file]), .modal-body textarea, .modal-body select')
    : dialog.querySelector('header [data-close]');
  first?.focus();
  return { dialog, close };
}

export function confirmDialog({ title, message, confirmLabel = 'Eliminar', danger = true }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal confirm';
    dialog.setAttribute('role', 'alertdialog');
    dialog.setAttribute('aria-labelledby', 'confirm-title');
    dialog.innerHTML = String(html`
      <div class="confirm-body"><h2 id="confirm-title">${title}</h2><p>${message}</p></div>
      <footer><span class="spacer"></span>
        <button type="button" class="btn" data-no>Cancelar</button>
        <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-yes>${confirmLabel}</button>
      </footer>`);
    document.body.append(dialog);
    const done = (value) => { dialog.close(); dialog.remove(); resolve(value); };
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
    dialog.querySelector('[data-no]').addEventListener('click', () => done(false));
    dialog.querySelector('[data-yes]').addEventListener('click', () => done(true));
    dialog.showModal();
    dialog.querySelector('[data-no]').focus();
  });
}
