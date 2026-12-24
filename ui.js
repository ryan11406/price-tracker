// Shared pieces: elements, price labels, sheets and messages. All text is set as text, never as page code.
import { pullToClose, keyboardRoom } from './touch.js';

export const $ = (id) => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), typeof props === 'string' ? { textContent: props } : props);
  node.append(...kids.flat(3).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return node;
}
export const btn = (text, onclick, className = '', label) => {
  const b = el('button', { textContent: text, type: 'button', className, onclick });
  if (label) b.setAttribute('aria-label', label);
  return b;
};
export const field = (label, control, hint) => el('label', { className: 'field' }, el('span', label), control, hint ? el('small', hint) : null);
export const textBox = (value = '', props = {}) => el('input', { type: 'text', value: value ?? '', autocomplete: 'off', ...props });
export const moneyBox = (value) => textBox(value, { inputMode: 'decimal', placeholder: 'None' });
export const readMoney = (input) => { const n = parseFloat(input.value.replace(/[^\d.]/g, '')); return n > 0 ? n : null; };
export const pickOne = (options, value) => { const s = el('select', {}, options.map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = value ?? ''; return s; };
export const tick = (label, checked, hint) => { const input = el('input', { type: 'checkbox', checked }); return Object.assign(el('label', { className: 'tick' }, el('span', {}, label, hint ? el('small', hint) : null), input), { input }); };
export const seg = (options, value, onchange, label) => {
  const box = el('div', { className: 'seg', role: 'group', ariaLabel: label });
  const mark = () => { for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.value === box.value)); };
  box.value = value;
  box.append(...options.map(([v, t]) => { const b = btn(t, () => { box.value = v; mark(); onchange?.(v); }); b.dataset.value = v; return b; }));
  mark();
  return box;
};

export const dollars = (n) => '$' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
// The price as a shelf label prints it: big dollars, small raised cents.
export function priceText(n) {
  if (!(n > 0)) return el('span', { className: 'price none' }, 'No price');
  const [whole, cents] = n.toFixed(2).split('.');
  const node = el('span', { className: 'price' + (whole.length > 3 ? ' long' : '') }, el('i', '$'), Number(whole).toLocaleString('en-US'), cents !== '00' ? el('i', cents) : null);
  return el('span', {}, el('span', { className: 'vh', textContent: dollars(n) }), Object.assign(node, { ariaHidden: 'true' }));
}
export const ago = (at, now = Date.now()) => {
  const m = Math.round((now - at) / 60000);
  return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2880 ? 'yesterday' : `${Math.round(m / 1440)} days ago`;
};
export const openLink = (text, href, className = 'button') => el('a', { textContent: text, href, className, target: '_blank', rel: 'noopener noreferrer' });

// One shelf label: words on the left, the price on the right. Yellow means a really good price, and nothing else.
export function label({ title, lines = [], price, good, extra, onclick, tag }) {
  return el('button', { type: 'button', className: 'label' + (good ? ' good' : ''), onclick },
    el('span', { className: 'words' }, el('strong', title), lines.filter(Boolean).map((l) => (typeof l === 'string' ? el('small', l) : l))),
    el('span', { className: 'cost' }, tag ? el('span', { className: 'price word' }, tag) : priceText(price), extra));
}

// ---- Sheets and messages ----
let toastTimer;
export function toast(text, act) {
  const box = $('toast');
  box.replaceChildren(el('span', text), act ? btn(act[0], () => { box.hidden = true; act[1](); }, 'slim plain') : '');
  box.hidden = false;
  try { box.hidePopover(); } catch { /* wasn't open */ }
  try { box.showPopover(); } catch { /* shows without it on older phones */ }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, act ? 7000 : 4200);
}
export function sheet(title, ...body) {
  const box = $('sheet');
  const head = el('h2', { tabIndex: -1 }, title);
  box.setAttribute('aria-label', title);
  box.replaceChildren(el('div', { className: 'sheet-top' }, el('span', { className: 'grab' }), head, btn('×', closeSheet, 'round', 'Close')), el('div', { className: 'sheet-body' }, ...body));
  box.scrollTop = 0;
  if (!box.open) box.showModal();
  head.focus({ preventScroll: true });
  return box;
}
export const closeSheet = () => { if ($('sheet').open) $('sheet').close(); };
export const actions = (...buttons) => el('div', { className: 'actions' }, buttons);
// Runs something slow from a button, with the button locked and the problem shown right under it.
export async function run(button, fn) {
  const box = button.closest('.actions') || button;
  const old = button.textContent;
  box.parentNode?.querySelector(':scope > .problem')?.remove();
  button.disabled = true;
  button.textContent = 'Working…';
  try { return await fn(); } catch (e) {
    if (box.isConnected) box.before(el('p', { className: 'problem', role: 'alert' }, e.message)); else toast(e.message);
    return undefined;
  } finally { button.disabled = false; button.textContent = old; }
}
export function readySheets() {
  const box = $('sheet');
  box.addEventListener('click', (e) => { if (e.target === box) closeSheet(); });
  pullToClose(box, closeSheet);
  keyboardRoom();
}
