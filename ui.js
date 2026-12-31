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
// Interests that aren’t tucked inside another one.
export const topInterests = (all) => all.filter((a) => !all.some((p) => p.id === a.in));
// Each interest has its own color, on its photos, its chip and its row in Settings. Ones you add get one from their id.
const HUES = { watches: 0, luxwatches: 0, knives: 1, edc: 2, golf: 3, tech: 4, computers: 5, drones: 6, shooting: 7, tesla: 7, making: 8, printers: 8, tools: 9, style: 10, gym: 6, food: 2, cooking: 9, fishing: 5 };
export const hue = (id) => (id ? `hue-${HUES[id] ?? [...id].reduce((t, c) => t + c.charCodeAt(0), 0) % 11}` : 'hue-none');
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

const NSVG = 'http://www.w3.org/2000/svg';
const DRAW = {
  tag: 'M4 11.500V4h7.500l8.500 8.500-7.500 7.500zM8.200 8.200h.010', plane: 'M3 13l2-1 3.500 1.500 4-2.500L6 6l2-.800 8.500 4 3-1.700c1.500-.800 2.500.900 1 1.900L9 16.500 5.500 16z',
  next: 'M9 5l7 7-7 7', filter: 'M4 7h16M7 12h10M10 17h4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4', search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20', close: 'M6 6l12 12M18 6L6 18',
};
export function icon(name) {
  const svg = document.createElementNS(NSVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'icon');
  const path = document.createElementNS(NSVG, 'path'); path.setAttribute('d', DRAW[name]); svg.append(path);
  return svg;
}
// How far off the price is. Solid green means Haggle saw the drop itself. Plain means it's only what the store says.
export const badge = (off, sure, less) => (off >= 1 ? el('span', { className: 'badge' + (sure ? ' sure' : '') }, sure ? '▼ ' : '', `${off}% ${less ? 'less' : 'off'}`) : null);
export const priceLine = ({ price, was, off, sure, less, tag, extra }) => el('span', { className: 'line' }, price > 0 || !tag ? priceText(price) : el('span', { className: 'price word' }, tag), was ? el('s', {}, el('span', { className: 'vh' }, 'was '), dollars(was)) : null, badge(off, sure, less), extra);

// A photo card: picture on the left, then name, price and where it's from.
export function card({ photo, title, meta, note, good, onclick, ...cost }) {
  return el('button', { type: 'button', className: 'card' + (good ? ' good' : ''), onclick }, photo,
    el('span', { className: 'words' }, el('strong', title), priceLine(cost), note ? el('small', { className: 'note-line' }, note) : null, meta ? el('small', meta) : null));
}

// Steps get wider as prices rise, so one slider covers $25 to $10,000. The far right means no limit, or the budget it's capped at.
const BUDGETS = [25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 7500, 10000];
export function budgetSlider(max, { label = 'Budget per item', cap = null, top = 'No limit', onmove, ondone } = {}) {
  const steps = [...new Set([...BUDGETS, ...(max ? [max] : [])])].sort((x, y) => x - y).filter((n) => !cap || n < cap);
  const input = el('input', { type: 'range', min: 0, max: steps.length, step: 1 });
  input.value = steps.includes(max) ? steps.indexOf(max) : steps.length;
  const value = () => steps[Number(input.value)] ?? null;
  const said = el('small');
  const say = () => { said.textContent = value() ? `Up to ${dollars(value())}` : top; };
  input.oninput = () => { say(); onmove?.(value()); };
  input.onchange = () => ondone?.(value());
  say();
  return { value, node: el('label', { className: 'field' }, el('span', label), input, said) };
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
