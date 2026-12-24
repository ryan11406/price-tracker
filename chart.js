// The price history chart. Prices hold until they change, so the line moves in steps.
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, text) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text !== undefined) n.textContent = text; return n; };
const dayMs = (d) => Date.parse(d + 'T12:00:00Z');
export const shortDay = (d) => new Date(dayMs(d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const roundMoney = (n) => '$' + Math.round(n).toLocaleString('en-US');

export function stepPath(points, x, y) {
  return points.map(([d, p], i) => (i ? `H${x(d).toFixed(1)}V${y(p).toFixed(1)}` : `M${x(d).toFixed(1)} ${y(p).toFixed(1)}`)).join('');
}

// good: at or under this price the price turns green. onPick(day, price) runs as a finger moves across.
export function priceChart(history, { good = null, label = 'Price history', onPick } = {}) {
  const [W, H, L, R, T, B] = [340, 170, 40, 10, 12, 24];
  const prices = history.map(([, p]) => p);
  let [lo, hi] = [Math.min(...prices, good ?? Infinity), Math.max(...prices, good ?? 0)];
  const pad = Math.max((hi - lo) * 0.15, hi * 0.03);
  lo = Math.max(0, lo - pad); hi += pad;
  const [t0, t1] = [dayMs(history[0][0]), dayMs(history.at(-1)[0])];
  const x = (d) => L + ((dayMs(d) - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (p) => T + (1 - (p - lo) / (hi - lo)) * (H - T - B);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${label}: from ${roundMoney(Math.min(...prices))} to ${roundMoney(Math.max(...prices))}, now ${roundMoney(prices.at(-1))}`, tabindex: '0' });
  if (good !== null) svg.append(svgEl('rect', { x: L, y: y(good), width: W - L - R, height: H - B - y(good), class: 'zone' }));
  for (const f of [0.12, 0.5, 0.88]) { const v = lo + (hi - lo) * f; svg.append(svgEl('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'rule' }), svgEl('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, roundMoney(v))); }
  svg.append(svgEl('text', { x: L, y: H - 6 }, shortDay(history[0][0])), svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, shortDay(history.at(-1)[0])));
  svg.append(svgEl('path', { d: stepPath(history, x, y), class: 'trace' }));
  const cursor = svgEl('line', { y1: T, y2: H - B, class: 'cursor', visibility: 'hidden' });
  const dot = svgEl('circle', { r: 5, class: 'spot', cx: x(history.at(-1)[0]), cy: y(prices.at(-1)) });
  svg.append(cursor, dot);
  let at = history.length - 1;
  const pick = (i) => {
    at = Math.max(0, Math.min(history.length - 1, i));
    const [d, p] = history[at];
    cursor.setAttribute('x1', x(d)); cursor.setAttribute('x2', x(d)); cursor.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x(d)); dot.setAttribute('cy', y(p));
    onPick?.(d, p);
  };
  const move = (e) => {
    const box = svg.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    history.forEach(([d], i) => { if (Math.abs(x(d) - px) < Math.abs(x(history[best][0]) - px)) best = i; });
    pick(best);
  };
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); pick(at + by); } });
  return svg;
}

// A tiny version for the list. Needs a few days before it says anything.
export function spark(history) {
  if (history.length < 4) return null;
  const h = history.slice(-60);
  const p = h.map(([, v]) => v);
  const [lo, hi, a, b] = [Math.min(...p), Math.max(...p), dayMs(h[0][0]), dayMs(h.at(-1)[0])];
  const x = (d) => 2 + ((dayMs(d) - a) / (b - a || 1)) * 62;
  const y = (v) => (hi === lo ? 9 : 2 + (1 - (v - lo) / (hi - lo)) * 14);
  const svg = svgEl('svg', { viewBox: '0 0 68 18', class: 'spark', 'aria-hidden': 'true' });
  svg.append(svgEl('path', { d: stepPath(h, x, y) }), svgEl('circle', { cx: x(h.at(-1)[0]), cy: y(p.at(-1)), r: 2.4 }));
  return svg;
}

// Where today's price sits between the lowest and highest seen, with the good end shaded.
export function gauge({ low, high, now, good, marks }) {
  const at = (v) => `${Math.max(0, Math.min(100, ((v - low) / (high - low || 1)) * 100))}%`;
  const box = document.createElement('div');
  box.className = 'gauge';
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `${roundMoney(now)} now. ${marks.map(([v, t]) => `${t} ${roundMoney(v)}`).join(', ')}.`);
  const bar = document.createElement('div');
  bar.className = 'gauge-bar';
  const zone = document.createElement('i');
  zone.style.width = good ? at(good) : '0%';
  const dot = document.createElement('b');
  dot.style.left = at(now);
  bar.append(zone, dot);
  const row = document.createElement('div');
  row.className = 'gauge-marks';
  row.append(...marks.map(([v, t]) => { const s = document.createElement('span'); s.textContent = `${t} ${roundMoney(v)}`; return s; }));
  box.append(bar, row);
  return box;
}
