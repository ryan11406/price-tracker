// Interests, trip options, alerts, the helper, backup and privacy.
import { el, btn, field, textBox, moneyBox, readMoney, pickOne, tick, seg, sheet, closeSheet, actions, run, toast, ago, dollars, topInterests, hue } from './ui.js';
import { VIBE, homeBox, readCode, findTrips } from './screens.js';
import { recall, keep } from './store.js';

const opened = new Set();
const NEW_CODE = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const helperUrl = (value) => { try { const u = new URL(value.trim()); return u.protocol === 'https:' && /\.workers\.dev$/.test(u.hostname) ? u.origin : null; } catch { return null; } };
const splitWords = (v) => v.split(/[,\n]+/).map((w) => w.trim()).filter(Boolean);
const copyText = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };

export function drawSettings(app, focus) {
  const s = app.state;
  const c = s.config;
  if (focus) opened.add(focus);
  const save = async (part) => { app.state = await app.api('/config', part); app.redraw(); };
  const group = (id, title, note, ...body) => {
    const d = el('details', { className: 'group', open: opened.has(id) }, el('summary', {}, el('h2', title), note ? el('small', note) : null), ...body);
    d.addEventListener('toggle', () => { if (d.open) opened.add(id); else opened.delete(id); });
    return d;
  };

  const f = c.flights;
  const from = homeBox(f.from);
  const lengths = [['weekend', 'Weekends'], ['week', 'One week'], ['two', 'Two weeks']].map(([k, t]) => Object.assign(tick(t, f.lengths.includes(k)), { key: k }));
  const vibe = pickOne(Object.entries(VIBE), f.vibe);
  const nonstop = tick('Nonstop only', f.nonstop);
  const [home, abroad] = [moneyBox(f.underHome), moneyBox(f.underAbroad)];
  const saveTrips = btn('Save trip options', () => run(saveTrips, async () => {
    const next = { from: readCode(from), lengths: lengths.filter((l) => l.input.checked).map((l) => l.key), vibe: vibe.value, nonstop: nonstop.input.checked, underHome: readMoney(home), underAbroad: readMoney(abroad) };
    const search = next.from !== f.from || next.vibe !== f.vibe || next.nonstop !== f.nonstop;
    await save({ flights: next });
    toast(search && s.ready.search ? 'Saved. Looking for trips…' : 'Saved');
    if (search && s.ready.search && app.state.config.flights.from) findTrips().catch((e) => toast(e.message));
  }), 'wide');

  const alerts = [['items', 'Items', 'Target prices and real drops'], ['flights', 'Flights', 'Low fares and trips under your limits'], ['deals', 'Deal posts', 'At most once a day, for your interests']].map(([k, t, h]) => { const row = tick(t, c.alerts[k], h); row.input.onchange = () => save({ alerts: { [k]: row.input.checked } }).catch((e) => { row.input.checked = !row.input.checked; toast(e.message); }); return row; });
  const allow = btn(s.ready.push ? 'Send a test alert' : 'Turn on alerts on this phone', () => run(allow, () => turnOnAlerts(app)), 'wide');

  const b = s.budget;
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => restore(app, file) });
  return [
    el('header', {}, el('h1', 'Settings')),
    group('interests', 'Interests', topInterests(c.interests).length > 4 ? `${topInterests(c.interests).length} interests` : topInterests(c.interests).map((a) => a.name).join(', '),
      el('p', { className: 'small' }, `Deals are matched by words. Each one also gets its own store searches. The ones you like most, and the ones that turn up drops, come round more often.`),
      topInterests(c.interests).map((a) => btn('', () => editInterest(app, a, save), `entry ${hue(a.id)}`).appendChild(el('span', {}, a.name, el('small', `${a.max ? `Up to ${dollars(a.max)}` : 'Any price'}, ${s.every?.[a.id] ? `searched ${often(s.every[a.id])}` : 'deal posts only'}`))).parentNode),
      btn('Add an interest', () => editInterest(app, null, save), 'quiet wide')),
    group('learning', 'Learning', c.learn ? 'On' : 'Off', learning(app, save)),
    group('stores', 'Trusted stores', c.stores.strict ? 'Trusted only' : 'Any store', trustedStores(app)),
    s.stores ? group('shops', 'Brand stores', `${s.stores.length} read daily`, brandStores(app)) : null,
    c.brands ? group('brands', 'Good brands', c.brands.strict ? 'Good brands only' : 'Any brand', goodBrands(app)) : null,
    group('flights', 'Trip options', f.from.split(',').join(', ') || 'No airport yet', field('Home airport codes', from, 'Separate several with commas. They’re searched together.'), field('Kind of place', vibe), el('div', {}, lengths), el('p', { className: 'small' }, 'Each length is searched every other day, so more lengths leave fewer searches for items.'), nonstop,
      el('div', { className: 'duo' }, field('US trips under', home), field('Abroad under', abroad)), el('p', { className: 'small' }, 'You’re told about any round trip under these.'), saveTrips),
    group('alerts', 'Alerts', s.ready.push ? 'On' : 'Off', alerts, el('p', { className: 'small' }, 'Nothing is sent between 10 pm and 8 am.'), allow),
    group('searches', 'Searches', s.ready.search ? `${b.left} left` : 'No key yet',
      s.ready.search ? [el('div', { className: 'meter' }, bar(b.left / b.limit)), el('p', `${b.left} of ${b.limit} searches left this month. ${b.renews ? `They renew on ${new Date(`${b.renews}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. ` : ''}About ${b.perDay} a day run on their own, paced so none go to waste, and a few are kept for when you tap Check now. Amazon and other stores take turns, so having both doesn’t use extra. Opening the app uses none.`)] : el('p', 'Add the SERPAPI_KEY secret in Cloudflare to search stores and flights. Product links and deal posts work without it.'),
      s.trouble ? el('p', { className: 'problem' }, `Last problem: ${s.trouble}`) : null,
      el('p', s.ticked ? `Last scheduled check: ${ago(s.ticked)}.` : 'The first scheduled check hasn’t run yet.'),
      s.feeds.map((x) => el('div', { className: 'entry' }, el('span', {}, x.name, el('small', x.ok ? `${x.count} posts, ${ago(x.at)}` : `${x.note}. It’s tried again every three hours.`)))),
      el('div', { className: 'row' }, btn('Read deal posts now', (e) => run(e.target, async () => { app.state = await app.api('/feeds', {}); app.redraw(); }), 'quiet'))),
    group('helper', 'Helper', app.sample ? 'Not connected' : 'Connected', helperForm(app)),
    group('backup', 'Backup', '', el('p', 'Saves what you track, price history and settings to a file. It isn’t locked, so keep it somewhere private.'),
      el('div', { className: 'row' }, btn('Save a backup file', (e) => run(e.target, () => backup(app)), 'quiet'), el('label', { className: 'button quiet' }, 'Restore from file', file))),
    group('privacy', 'Privacy', '', el('p', 'Your list, targets and price history are kept in your own helper on Cloudflare, and a copy stays on this phone. Item names, airports and dates go to SerpApi, which runs the Google searches. Stores you link see the helper reading their page. Deal posts come from DealNews, 9to5Toys, The Flight Deal and any extra site you pick, and are matched inside your helper. Brand stores see the helper reading their product list. Pictures are fetched by your helper, so stores and deal sites don’t see you looking. What it learns from your taps stays there too.'),
      btn('Delete everything in the helper', (e) => { if (confirm('Delete every tracked item, flight and price history? This can’t be undone.')) run(e.target, async () => { await app.api('/data', null, 'DELETE'); await app.refresh(); toast('Everything was deleted'); }); }, 'danger wide')),
    el('p', { className: 'small' }, 'Version 18'),
  ];
}
const often = (d) => (d < 1.5 ? 'about every day' : d < 6.5 ? `about every ${Math.round(d)} days` : d < 10 ? 'about once a week' : `about every ${Math.round(d / 7)} weeks`).replace('every 1 weeks', 'once a week');
function brandStores(app) {
  const { stores, config } = app.state;
  const link = textBox('', { type: 'url', inputMode: 'url', autocapitalize: 'off', placeholder: 'https://www.example.com' });
  const area = pickOne([['', 'None'], ...config.interests.map((a) => [a.id, a.name])], '');
  const add = btn('Read this store daily', () => run(add, async () => { if (link.value.trim().length < 4) throw new Error('Paste the store’s web address first.'); app.state = await app.api('/watch', { link: link.value.trim(), area: area.value }); app.redraw(); toast('Added'); }), 'quiet wide');
  return el('div', {}, el('p', { className: 'small' }, 'These publish their whole product list, so Haggle reads it straight from them and spots drops without using a search.'),
    stores.map((x) => el('div', { className: 'entry' }, el('span', {}, x.name, el('small', x.note || (x.at ? `Read ${ago(x.at)}` : 'Waiting for its turn'))), x.own ? btn('Remove', (e) => run(e.target, async () => { app.state = await app.api(`/watch/${encodeURIComponent(x.host)}`, null, 'DELETE'); app.redraw(); }), 'plain slim', `Remove ${x.name}`) : null)),
    el('div', { className: 'gap' }, field('Add a store', link, 'Works with many smaller brands’ own sites. Haggle checks first and tells you if it can’t.'), field('Interest', area)), add);
}
function goodBrands(app) {
  const { config: { brands }, unbranded } = app.state;
  const change = async (body) => { app.state = await app.api('/brands', body); app.redraw(); };
  const strict = tick('Only recommend good brands', brands.strict, 'For deals, similar options and picks');
  strict.input.onchange = () => change({ strict: strict.input.checked }).catch((e) => { strict.input.checked = !strict.input.checked; toast(e.message); });
  const name = textBox('', { maxLength: 60, placeholder: 'Brand name' });
  const say = (kind) => async (e) => run(e.target, async () => { if (name.value.trim().length < 2) throw new Error('Type a brand first.'); await change({ [kind]: name.value }); });
  const rows = (title, list) => (list.length ? [el('p', { className: 'gap' }, title), list.map((n) => el('div', { className: 'entry' }, el('span', n), btn('Remove', (e) => run(e.target, () => change({ forget: n })), 'plain slim', `Remove ${n}`)))] : null);
  return el('div', {}, strict,
    el('p', { className: 'small' }, `Haggle starts with several hundred well-regarded names, chosen by reputation. Anything else is kept out of your interests, and things you track yourself are never blocked.${unbranded ? ` ${unbranded} recent posts name no brand it knows. They’re only under Everything.` : ''}`),
    rows('Brands you added:', brands.liked), rows('Never recommend:', brands.avoided),
    el('div', { className: 'gap' }, field('A brand it should know about', name)), el('div', { className: 'row' }, btn('Recommend it', say('like'), 'quiet'), btn('Never show it', say('avoid'), 'quiet')));
}
function trustedStores(app) {
  const { config: { stores }, dropped } = app.state;
  const change = async (body) => { app.state = await app.api('/stores', body); app.redraw(); };
  const strict = tick('Only use trusted stores', stores.strict, 'Prices, deals and alerts ignore everyone else');
  strict.input.onchange = () => change({ strict: strict.input.checked }).catch((e) => { strict.input.checked = !strict.input.checked; toast(e.message); });
  const name = textBox('', { maxLength: 60, placeholder: 'Store name or website' });
  const add = btn('Trust this store', () => run(add, async () => { if (name.value.trim().length < 2) throw new Error('Type the store’s name first.'); await change({ trust: name.value }); }), 'quiet wide');
  return el('div', {}, strict,
    el('p', { className: 'small' }, `Haggle knows several hundred big retailers and brands’ own stores. Marketplace sellers on eBay, Etsy, Amazon and Walmart don’t count, whatever the price.${dropped ? ` ${dropped} recent deal posts were left out.` : ''}`),
    stores.trusted.length ? [el('p', 'Stores you added:'), stores.trusted.map((t) => el('div', { className: 'entry' }, el('span', t), btn('Remove', (e) => run(e.target, () => change({ forget: t })), 'plain slim', `Remove ${t}`)))] : null,
    el('div', { className: 'gap' }, field('Add a store', name)), add);
}
function learning(app, save) {
  const { config: c, taste: t } = app.state;
  const on = tick('Learn from what I tap', c.learn, 'Opening, tracking and hiding deals decides what comes first');
  on.input.onchange = () => save({ learn: on.input.checked }).catch((e) => { on.input.checked = !on.input.checked; toast(e.message); });
  const chips = (list) => el('div', { className: 'row words-row' }, list.map((w) => btn(`${w} ✕`, (e) => run(e.target, async () => { app.state = await app.api('/taste', { forget: w }); app.redraw(); }), 'quiet slim', `Forget ${w}`)));
  return el('div', {}, on,
    t.more.length ? [el('p', 'Showing you more of:'), chips(t.more)] : el('p', { className: 'small' }, 'Nothing learned yet. Open deals you like and hide ones you don’t.'),
    t.less.length ? [el('p', { className: 'gap' }, 'Showing you less of:'), chips(t.less)] : null,
    el('p', { className: 'small' }, 'Kept only in your helper, and it fades over a few months. Tap a word to forget it.'),
    t.more.length || t.less.length ? btn('Forget everything learned', (e) => run(e.target, async () => { app.state = await app.api('/taste', null, 'DELETE'); app.redraw(); }), 'danger wide') : null);
}
const bar = (part) => { const i = el('i'); i.style.width = `${Math.max(0, Math.min(1, part)) * 100}%`; return i; };

function editInterest(app, a, save) {
  const all = app.state.config.interests;
  const name = textBox(a?.name, { maxLength: 30, placeholder: 'Camping' });
  const level = seg([['-1', 'A little'], ['0', 'Normal'], ['1', 'A lot']], String(a?.level ?? 0), null, 'How much you care');
  const extra = pickOne([['', 'None'], ['gd', 'gun.deals'], ['dp', 'Dappered (menswear)']], a?.extra || '');
  const words = el('textarea', { value: (a?.words || []).join(', '), placeholder: 'tent, sleeping bag, camp stove' });
  const skip = textBox((a?.skip || []).join(', '), { placeholder: 'women’s, kids' });
  const finds = el('textarea', { value: (a?.finds || []).join('\n'), placeholder: '2 person tent\nsleeping bag 20 degree' });
  const used = tick('Include pre-owned', !!a?.used, 'For store searches. Good for watches.');
  const budget = budgetSlider(a?.max);
  const inside = a ? all.filter((x) => x.in === a.id).map((x) => btn(`${x.name} settings`, () => editInterest(app, x, save), 'quiet wide')) : [];
  const done = btn('Save interest', () => run(done, async () => {
    if (!name.value.trim()) throw new Error('Give the interest a name.');
    const next = { id: a?.id || '', name: name.value, words: splitWords(words.value), skip: splitWords(skip.value), finds: finds.value.split('\n').map((w) => w.trim()).filter(Boolean), level: Number(level.value), extra: extra.value || null, used: used.input.checked, max: budget.value(), in: a?.in || null };
    if (!next.words.length) next.words = [next.name];
    await save({ interests: a ? all.map((x) => (x.id === a.id ? next : x)) : [...all, next] });
    closeSheet();
    toast('Saved');
  }));
  sheet(a ? `Edit ${a.name}` : 'Add an interest', field('Name', name), el('div', { className: 'field' }, el('span', 'How much do you want to see?'), level), budget.node, inside, field('Words to match in deal posts', words, 'Separate with commas. Brands work well.'), field('Leave out anything with', skip), field('Store searches', finds, 'One per line. They take turns.'), field('Extra deal site', extra, 'Everything it posts goes under this interest.'), used,
    a ? btn('Remove this interest', (e) => run(e.target, async () => { await save({ interests: all.filter((x) => x.id !== a.id) }); closeSheet(); }), 'danger wide') : null, actions(done));
}

// Steps get wider as prices rise, so one slider covers $25 to $10,000. The far right means no limit.
const BUDGETS = [25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 7500, 10000];
function budgetSlider(max) {
  const steps = max && !BUDGETS.includes(max) ? [...BUDGETS, max].sort((x, y) => x - y) : BUDGETS;
  const input = el('input', { type: 'range', min: 0, max: steps.length, step: 1 });
  input.value = max ? steps.indexOf(max) : steps.length;
  const value = () => steps[Number(input.value)] ?? null;
  const said = el('small');
  const say = () => { said.textContent = value() ? `Up to ${dollars(value())}` : 'No limit'; };
  input.oninput = say;
  say();
  return { value, node: el('label', { className: 'field' }, el('span', 'Budget per item'), input, said) };
}

// ---- Connecting the helper ----
export function helperForm(app) {
  const url = textBox('', { type: 'url', inputMode: 'url', autocapitalize: 'off', placeholder: 'https://price-helper.yourname.workers.dev' });
  const code = el('input', { type: 'password', autocapitalize: 'off', autocomplete: 'off' });
  recall('url').then((v) => { url.value ||= v || ''; });
  const setup = textBox('', { autocapitalize: 'characters', placeholder: 'XXXX-XXXX-XXXX-XXXX' });
  recall('setupCode').then((v) => { setup.value ||= v || ''; });
  recall('code').then((v) => { code.value ||= v || ''; });
  const make = btn(app.sample ? 'Make a code and copy it' : 'Make a new code', () => run(make, async () => {
    if (code.value && !confirm('Replace the current access code? You must update it in Cloudflare too.')) return;
    code.value = NEW_CODE();
    const copied = await copyText(code.value);
    await keep('code', code.value);
    if (!copied) code.type = 'text';
    toast(copied ? 'Copied. Paste it into Cloudflare as ACCESS_CODE.' : 'Copy the code from the box into Cloudflare as ACCESS_CODE.');
  }), 'quiet');
  const join = btn('Save and test', () => run(join, async () => {
    const at = helperUrl(url.value);
    if (!at) throw new Error('The address should look like https://price-helper.yourname.workers.dev');
    if (code.value.trim().length < 32) throw new Error('The access code needs at least 32 characters.');
    await keep('url', at);
    await keep('code', code.value.trim());
    const { ready } = await app.connect();
    await app.api('/config', { zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    await app.refresh();
    const typed = setup.value.trim();
    const count = typed && typed !== (await recall('setupCode')) ? await app.loadSetup(typed) : 0;
    toast(`Connected${count ? ` with ${count} interests` : ''}${ready.search ? '' : '. Add SERPAPI_KEY next to search stores'}.`);
  }));
  return el('div', {}, field('Helper address', url), field('Access code', code), field('Setup code', setup, 'Optional. Loads your interests and airports, and keeps them up to date.'), el('div', { className: 'row' }, join, make));
}

async function turnOnAlerts(app) {
  if (app.sample) throw new Error('Connect your helper first.');
  if (!('PushManager' in window) || !('Notification' in window)) throw new Error(navigator.standalone === false ? 'Add Haggle to your Home Screen, then turn on alerts from there.' : 'This browser can’t receive alerts.');
  // Asked for first, because iPhones only allow the question straight after a tap.
  if (await Notification.requestPermission() !== 'granted') throw new Error('Alerts are blocked. Allow them in iPhone Settings, under Notifications, Haggle.');
  const { key } = await app.api('/push');
  const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  const same = sub?.options?.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) === String(bytes);
  if (sub && !same) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  await app.api('/push', sub.toJSON());
  await app.refresh();
  toast('Test alert sent');
}

// ---- Backup ----
async function backup(app) {
  const box = await app.api('/data');
  const file = new File([JSON.stringify(box)], `haggle-${new Date().toLocaleDateString('en-CA')}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') throw new Error('The file couldn’t be shared.'); }); return; }
  const a = el('a', { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function restore(app, input) {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  try {
    let box;
    try { box = JSON.parse(await file.text()); } catch { throw new Error('That isn’t a Haggle backup file.'); }
    const whole = Array.isArray(box?.data) && box.data.some((r) => /^(item|route):/.test(r?.[0]));
    if (!confirm(whole ? 'Replace everything you track now with this backup?' : 'Use the settings in this file? What you track stays as it is.')) return;
    app.state = await app.api('/data', box);
    app.redraw();
    toast(whole ? 'Backup restored' : 'Settings added');
    if (!whole && app.state.ready.search && app.state.config.flights.from) findTrips().catch((e) => toast(e.message));
  } catch (e) { toast(e.message); }
}
