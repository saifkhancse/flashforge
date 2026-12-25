'use strict';
(() => {
  const F = window.Forge; const { LOOKS, STARTERS } = window.Designs;
  const $ = (s, r = document) => r.querySelector(s); const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const main = $('#main'); const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const today = () => F.dayOf(Date.now()); const many = (n, w) => `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`;

  /** Builds an element. Text always goes in as text, never as HTML. */
  function h(tag, props, ...kids) {
    const [name, ...cls] = tag.split('.'); const el = document.createElement(name || 'div'); if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x); else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(3).filter((c) => c !== null && c !== undefined && c !== false)); return el;
  }
  const svg = (tag, props, ...kids) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); el.append(...kids); return el; };
  const btn = (label, onclick, cls = '', more = {}) => h(`button.btn${cls && `.${cls}`}`, { type: 'button', onclick, ...more }, label);
  const link = (label, href, cls = '') => h(`a.btn${cls && `.${cls}`}`, { href }, label);
  const field = (label, input, note) => h('label.f', {}, label, input, note && h('small', {}, note));
  const pick = (value, options, onchange, more = {}) => { const s = h('select', { onchange: () => onchange(s.value), ...more }, options.map(([v, t]) => h('option', { value: v }, t))); s.value = value; return s; };
  const tick = (label, checked, onchange) => h('label.c', {}, h('input', { type: 'checkbox', checked, onchange: (e) => onchange(e.target.checked) }), label);
  const seg = (label, value, options, onpick) => h('div.seg', { role: 'group', 'aria-label': label }, options.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => onpick(v) }, t)));

  let toastTimer;
  function toast(text, undo) {
    const t = $('#toast'); clearTimeout(toastTimer); t.replaceChildren(text); if (undo) t.append(h('button', { type: 'button', onclick: () => { t.classList.remove('on'); undo(); } }, 'Undo'));
    t.classList.add('on'); toastTimer = setTimeout(() => t.classList.remove('on'), undo ? 8000 : 4500);
  }
  function ask(title, body, buttons) {
    const d = h('dialog', { onclose: () => d.remove() }, h('form', { onsubmit: (e) => e.preventDefault() }, h('h2', {}, title), body, h('div.row', {}, buttons(() => d.close()), btn('Cancel', () => d.close(), 'bare')))); document.body.append(d); d.showModal(); return d;
  }
  const tipEl = $('#tip');
  const tip = (text) => ({ onpointerenter: (e) => { tipEl.textContent = text; tipEl.hidden = false; const w = tipEl.offsetWidth; tipEl.style.left = `${Math.min(innerWidth - w - 8, Math.max(8, e.clientX - w / 2))}px`; tipEl.style.top = `${Math.max(8, e.clientY - 48)}px`; }, onpointerleave: () => { tipEl.hidden = true; } });
  function save(name, text, type) { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
  const slug = (s) => s.trim().replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60) || 'deck';

  /* ---------- storage ---------- */
  const S = { decks: [], cards: [], log: [] }; let db = null; const STORES = ['decks', 'cards', 'log', 'meta'];
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('flashforge') : null;
  const openDb = () => new Promise((ok, no) => { const r = indexedDB.open('flashforge', 1); r.onupgradeneeded = () => STORES.forEach((s) => r.result.createObjectStore(s, { keyPath: 'id' })); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
  const all = (s) => new Promise((ok, no) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  /** Runs writes in one transaction, so a change is stored completely or not at all. */
  function write(ops) {
    if (!db) return Promise.resolve();
    return new Promise((ok, no) => { const t = db.transaction(STORES, 'readwrite'); for (const [act, store, items] of ops) for (const x of [].concat(items)) t.objectStore(store)[act](x); t.oncomplete = () => { channel?.postMessage('changed'); ok(); }; t.onerror = () => no(t.error); t.onabort = () => no(t.error); })
      .catch((e) => toast(e && e.name === 'QuotaExceededError' ? 'This browser has no room left. Remove some pictures or decks.' : 'That change could not be saved in this browser.'));
  }
  async function load() { [S.decks, S.cards, S.log] = await Promise.all(['decks', 'cards', 'log'].map(all)); S.decks.sort((a, b) => a.created - b.created); S.cards.sort((a, b) => a.created - b.created); S.log.sort((a, b) => a.at - b.at); }
  const cardsOf = (d) => S.cards.filter((c) => c.deck === d.id); const deckOf = (id) => S.decks.find((d) => d.id === id);
  const newLeft = (d) => d.newPerDay - S.log.filter((l) => l.deck === d.id && l.day === today() && l.before.queue === F.NEW).length;
  const dueIn = (d) => F.queueFor(cardsOf(d), today(), newLeft(d));
  const makeDeck = (name, look, color, extra = {}) => ({ id: uid(), name, color, look, design: LOOKS[look].make(), newPerDay: 20, created: Date.now(), sample: false, ...extra });
  const makeCard = (deck, c, i = 0) => ({ id: uid(), deck: deck.id, front: c.front || '', back: c.back || '', extra: c.extra || '', picture: c.picture || '', created: Date.now() + i / 1000, state: F.fresh() });
  function addDeck(deck, cards) { S.decks.push(deck); S.cards.push(...cards); return write([['put', 'decks', deck], ['put', 'cards', cards]]); }
  function addSamples() { const t = Date.now(); const ops = STARTERS.map((s, i) => { const d = makeDeck(s.name, s.look, s.color, { sample: true, created: t + i }); return addDeck(d, s.cards.map((c, j) => makeCard(d, c, j))); }); return Promise.all(ops); }

  /* ---------- drawing a card ---------- */
  const FONTS = { Figtree: 'Figtree,"Anek Bangla",system-ui,sans-serif', Gabarito: 'Gabarito,"Anek Bangla",system-ui,sans-serif', 'Anek Bangla': '"Anek Bangla",Figtree,sans-serif', 'Noto Serif Bengali': '"Noto Serif Bengali",Georgia,serif', Mono: 'ui-monospace,Consolas,Menlo,monospace' };
  const FONT_NAMES = [['Figtree', 'Figtree'], ['Gabarito', 'Gabarito'], ['Anek Bangla', 'Anek Bangla'], ['Noto Serif Bengali', 'Noto Serif'], ['Mono', 'Typewriter']];
  const u = (v) => `${(v / 5).toFixed(3)}cqw`;
  const write2 = (el, text, show) => el.replaceChildren(...F.runs(text, show).map((r) => { let n = document.createTextNode(r.t); if (r.i) n = h('em', {}, n); if (r.b) n = h('strong', {}, n); if (r.gap) n = h(`span.gap.${r.gap}`, {}, n); return n; }));
  function textFor(e, c, side, design) {
    if (!e.field) return e.text || ''; if (e.field !== 'back') return c[e.field] || '';
    return c.back || (side === 'back' && F.isCloze(c.front) && !design.back.some((x) => x.field === 'front') ? c.front : '');
  }
  function place(el, e) { const s = el.style; s.left = `${e.x / 5}%`; s.top = `${e.y / 3}%`; s.width = `${e.w / 5}%`; s.height = `${e.h / 3}%`; }
  /** A card without a picture lets the text next to the empty place use that room. */
  function room(e, g) { const r = e.x + e.w; if (e.x >= g.x + g.w) return { ...e, x: g.x, w: r - g.x }; return r <= g.x ? { ...e, w: g.x + g.w - e.x } : e; }
  function draw(design, side, c, editing) {
    const face = h('div.face', { style: { background: side === 'back' ? design.bgBack : design.bg, 'border-radius': u(design.radius) } });
    const gone = c.picture || editing ? [] : design[side].filter((e) => e.type === 'image');
    for (const item of design[side]) {
      if (gone.includes(item)) continue; let e = item; let el; if (e.type === 'text') for (const g of gone) e = room(e, g);
      if (e.type === 'text') {
        const text = textFor(e, c, side, design); if (!text && !editing) continue;
        const inner = h('div'); write2(inner, text || `${e.field ? `{${e.field}}` : 'Text'}`, side === 'back');
        el = h('div.el.t', { style: { 'font-family': FONTS[e.font] || FONTS.Figtree, 'font-weight': e.weight, 'font-style': e.italic ? 'italic' : 'normal', color: e.color, 'text-align': e.align } }, inner); el.dataset.size = e.size; el.style.fontSize = u(e.size); if (/[\u0980-\u09ff]/.test(text)) el.classList.add('bn');
      } else if (e.type === 'image') {
        el = h(`div.el${c.picture ? '' : '.none'}`, { style: { 'border-radius': u(e.round || 0), overflow: 'hidden' } }, c.picture ? h('img', { src: c.picture, alt: 'Picture on this card', draggable: false }) : editing ? 'Picture' : '');
      } else el = h('div.el.s', { style: { background: e.fill, 'border-radius': e.type === 'ellipse' ? '50%' : u(e.round || 0) } });
      el.dataset.id = e.id; place(el, e); face.append(el);
    }
    return h('div.card', {}, face);
  }
  /** Shrinks text that does not fit its box. Needs the card to be on the page. */
  function fit(root = document) {
    for (const el of $$('.el.t', root)) {
      const inner = el.firstChild; const size = Number(el.dataset.size); let k = 1; el.classList.remove('break'); el.style.fontSize = u(size); if (!el.clientWidth) continue;
      const over = () => inner.scrollHeight > el.clientHeight + 1 || inner.scrollWidth > el.clientWidth + 1;
      while (over() && k > 0.5) { k *= 0.92; el.style.fontSize = u(size * k); }
      if (over()) { el.classList.add('break'); while (over() && k > 0.2) { k *= 0.92; el.style.fontSize = u(size * k); } }
    }
  }
  async function readPicture(file) {
    try {
      const b = await createImageBitmap(file); const k = Math.min(1, 800 / Math.max(b.width, b.height)); const cv = h('canvas', { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) });
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(b, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', 0.86);
    } catch { toast('That file is not a picture this browser can open. Try a JPG or PNG.'); return ''; }
  }

  /* ---------- pages ---------- */
  let leave = null; let keys = null;
  const show = (...nodes) => { main.replaceChildren(...nodes.flat().filter(Boolean)); fit(main); };
  const SPREAD = [[-150, 26, -14], [-76, -2, -7], [0, -12, 0], [76, -2, 7], [150, 26, 14]];
  function home() {
    const picks = []; for (let i = 0; picks.length < 5 && i < 12; i += 1) for (const d of S.decks) { const c = cardsOf(d)[i]; if (c && picks.length < 5) picks.push([d, c]); }
    const small = innerWidth < 560 ? 0.55 : 1; const due = S.decks.reduce((n, d) => n + dueIn(d).length, 0);
    const fan = h('div.fan', {}, picks.map(([d, c], i) => { let side = 'front'; const b = h('button', { type: 'button', 'aria-label': `Turn over: ${F.isCloze(c.front) ? 'sentence with a gap' : F.plain(c.front)}`, style: { '--x': `${SPREAD[i][0] * small}px`, '--y': `${SPREAD[i][1] * small}px`, '--a': `${SPREAD[i][2]}deg`, 'z-index': 3 - Math.abs(i - 2) }, onclick: () => { side = side === 'front' ? 'back' : 'front'; b.replaceChildren(draw(d.design, side, c)); fit(b); } }, draw(d.design, side, c)); return b; }));
    show(h('section.hero', {}, h('div', {}, h('h1', {}, 'Make cards you want to look at.'), h('p', {}, 'Design flashcards your way, study each one again just before you would forget it, and print them if you like paper.'), h('div.row', {}, due ? link(`Study ${many(due, 'card')}`, '#/study/all', 'go') : btn('Make a deck', () => deckForm(), 'go'), due ? btn('Make a deck', () => deckForm()) : link('Import cards', '#/import'))), picks.length ? fan : null),
      h('div.head', {}, h('h2', {}, 'Your decks'), S.decks.some((d) => d.sample) ? h('p.hint', {}, 'Three sample decks are here to try. ', h('button.btn.bare', { type: 'button', onclick: removeSamples }, 'Remove samples')) : !S.decks.length ? btn('Add the sample decks', async () => { await addSamples(); route(); }, 'bare') : null),
      h('div.decks', {}, S.decks.map((d) => {
        const cs = cardsOf(d); const n = dueIn(d).length;
        return h('article.deck', { style: { '--deck': d.color } }, h('a.pile', { href: `#/deck/${d.id}/cards`, 'aria-label': `Open ${d.name}` }, draw(d.design, 'front', cs[0] || { front: 'No cards yet' })),
          h('div', {}, h('h3', {}, h('a', { href: `#/deck/${d.id}/cards` }, d.name), ' ', d.sample && h('span.sample', {}, 'sample')), h('p', {}, `${many(cs.length, 'card')}, ${n ? `${n} to study today` : cs.length ? 'nothing due today' : 'add the first one'}`)),
          h('div.row', {}, n ? link('Study', `#/study/${d.id}`, 'dark') : link('Add cards', `#/deck/${d.id}/cards`), link('Design', `#/deck/${d.id}/design`, 'bare'), link('Print', `#/deck/${d.id}/print`, 'bare')));
      }), h('button.newdeck', { type: 'button', onclick: () => deckForm() }, '+ New deck')));
  }
  function removeDecks(list, message) {
    const ids = new Set(list.map((d) => d.id)); const cs = S.cards.filter((c) => ids.has(c.deck)); const ls = S.log.filter((l) => ids.has(l.deck));
    S.decks = S.decks.filter((d) => !ids.has(d.id)); S.cards = S.cards.filter((c) => !ids.has(c.deck)); S.log = S.log.filter((l) => !ids.has(l.deck));
    write([['delete', 'decks', list.map((d) => d.id)], ['delete', 'cards', cs.map((c) => c.id)], ['delete', 'log', ls.map((l) => l.id)]]);
    toast(message, async () => { await write([['put', 'decks', list], ['put', 'cards', cs], ['put', 'log', ls]]); S.decks.push(...list); S.cards.push(...cs); S.log.push(...ls); S.decks.sort((a, b) => a.created - b.created); S.cards.sort((a, b) => a.created - b.created); S.log.sort((a, b) => a.at - b.at); route(); });
    if (location.hash.startsWith('#/deck')) location.hash = '#/'; else route();
  }
  const removeSamples = () => removeDecks(S.decks.filter((d) => d.sample), 'Sample decks removed.');
  function deckForm(d) {
    const name = h('input', { type: 'text', value: d ? d.name : '', maxLength: 80, required: true, placeholder: 'For example: Organic chemistry' }); const color = h('input', { type: 'color', value: d ? d.color : '#1f5fd0' }); const per = h('input', { type: 'number', min: 0, max: 500, value: d ? d.newPerDay : 20 });
    let look = 'classic'; const lk = pick(look, Object.entries(LOOKS).map(([k, v]) => [k, v.name]), (v) => { look = v; });
    ask(d ? 'Deck settings' : 'New deck', [field('Name', name), h('div.two', {}, field('Edge colour', color), field('New cards a day', per)), d ? null : field('Starting design', lk, 'You can change every detail later.')], (close) => [btn(d ? 'Save' : 'Create deck', () => {
      if (!name.value.trim()) { name.reportValidity(); name.focus(); return; } const n = Math.min(500, Math.max(0, Math.round(Number(per.value) || 0))); close();
      if (d) { Object.assign(d, { name: name.value.trim(), color: color.value, newPerDay: n }); write([['put', 'decks', d]]); route(); } else { const x = makeDeck(name.value.trim(), look, color.value, { newPerDay: n }); addDeck(x, []); location.hash = `#/deck/${x.id}/cards`; }
    }, 'go', { type: 'submit' }), d && btn('Delete deck', () => { close(); removeDecks([d], `"${d.name}" deleted.`); }, 'warn')]); name.focus();
  }

  const TABS = [['cards', 'Cards'], ['design', 'Design'], ['print', 'Print'], ['export', 'Export']];
  function deckPage(id, tab) {
    const d = deckOf(id); if (!d) { show(h('div.done', {}, h('h1', {}, 'This deck does not exist'), link('Back to your decks', '#/', 'go'))); return; }
    const n = dueIn(d).length; const body = h('div'); document.title = `${d.name} | FlashForge`;
    show(h('div.head', {}, h('h1', {}, d.name), h('div.row', {}, btn('Settings', () => deckForm(d)), n ? link(`Study ${many(n, 'card')}`, `#/study/${d.id}`, 'go') : null)), h('nav.tabs', { 'aria-label': 'Deck' }, TABS.map(([k, t]) => h('a', { href: `#/deck/${id}/${k}`, 'aria-current': k === tab ? 'page' : null }, t))), body);
    ({ cards: cardsTab, design: designTab, print: printTab, export: exportTab }[tab] || cardsTab)(d, body);
  }

  function cardsTab(d, body) {
    let editing = null; let picture = ''; let limit = 60; const list = h('ul.list'); const see = h('div.see', { 'aria-label': 'Preview' });
    const front = h('textarea', { maxLength: 4000, oninput: look }); const back = h('textarea', { maxLength: 4000, oninput: look }); const extra = h('input', { type: 'text', maxLength: 1000, oninput: look }); const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { if (file.files[0]) picture = await readPicture(file.files[0]) || picture; file.value = ''; look(); } });
    const saveB = btn('Add card', null, 'go', { type: 'submit' }); const cancel = btn('Cancel', () => reset(), 'bare', { hidden: true }); const pic = btn('Add a picture', () => { if (picture) { picture = ''; look(); } else file.click(); }); const warn = h('p.hint', { hidden: true }); const search = h('input.search', { type: 'search', placeholder: 'Search cards', 'aria-label': 'Search cards', oninput: () => { limit = 60; rows(); } }); const count = h('h2');
    const form = h('form', { onsubmit: submit, onkeydown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e); } }, field('Front', front), field('Back', back), field('Extra line', extra, 'A hint, a pronunciation or an example. You can leave it empty.'), h('div.row', {}, saveB, pic, cancel), file, warn, h('p.hint', {}, 'Write **bold** or *italic*. To hide a word, write {{c1::word}}.'));
    function look() {
      const c = { front: front.value || 'Front', back: back.value || (F.isCloze(front.value) ? '' : 'Back'), extra: extra.value, picture }; see.replaceChildren(...['front', 'back'].map((s) => h('div', {}, h('p', {}, s === 'front' ? 'Front' : 'Back'), draw(d.design, s, c)))); fit(see);
      pic.textContent = picture ? 'Remove the picture' : 'Add a picture'; warn.hidden = !picture || [...d.design.front, ...d.design.back].some((e) => e.type === 'image'); warn.replaceChildren('This design has no place for a picture. ', h('a', { href: `#/deck/${d.id}/design` }, 'Add one in Design'), ', or pick Image Focus there.');
    }
    function reset() { editing = null; picture = ''; form.reset(); saveB.textContent = 'Add card'; cancel.hidden = true; look(); rows(); }
    function submit(e) {
      e.preventDefault(); const v = { front: front.value.trim(), back: back.value.trim(), extra: extra.value.trim(), picture };
      if (!v.front && !v.picture) { toast('Write something on the front, or add a picture.'); front.focus(); return; } if (!v.back && !F.isCloze(v.front)) { toast('Write something on the back.'); back.focus(); return; }
      if (editing) { Object.assign(editing, v); write([['put', 'cards', editing]]); toast('Card saved.'); } else { const c = makeCard(d, v); S.cards.push(c); write([['put', 'cards', c]]); } reset(); front.focus();
    }
    function edit(c) { editing = c; front.value = c.front; back.value = c.back; extra.value = c.extra; picture = c.picture; saveB.textContent = 'Save changes'; cancel.hidden = false; look(); rows(); front.focus(); form.scrollIntoView({ block: 'center' }); }
    function remove(c) { S.cards = S.cards.filter((x) => x !== c); write([['delete', 'cards', c.id]]); if (editing === c) reset(); else rows(); toast('Card deleted.', () => { S.cards.push(c); S.cards.sort((a, b) => a.created - b.created); write([['put', 'cards', c]]); if (location.hash.startsWith(`#/deck/${d.id}`)) route(); }); }
    const when = (c) => { const n = c.state.due - today(); return c.state.queue === F.NEW ? 'New' : n <= 0 ? 'Due today' : `Due in ${F.span(n)}`; };
    function rows() {
      const q = search.value.trim().toLowerCase(); const cs = cardsOf(d).reverse(); const hit = q ? cs.filter((c) => `${F.plain(c.front)} ${F.plain(c.back)} ${c.extra}`.toLowerCase().includes(q)) : cs; count.textContent = q ? `${many(hit.length, 'card')} found` : many(cs.length, 'card');
      list.replaceChildren(...hit.slice(0, limit).map((c) => h(`li${c === editing ? '.on' : ''}`, {}, draw(d.design, 'front', c), h('span', {}, F.plain(c.front) || 'Picture'), h('span', {}, F.plain(c.back)), h('span.when', {}, when(c)), h('div.row', {}, btn('Edit', () => edit(c), 'bare'), btn('Delete', () => remove(c), 'bare')))), ...(hit.length > limit ? [btn('Show more', () => { limit += 120; rows(); })] : [])); fit(list);
    }
    body.append(h('section.maker', {}, form, see), h('div.row.between', {}, count, search), list); look(); rows();
  }

  /* ---------- design ---------- */
  const SNAP = 5; const NAMES = { front: 'Front text', back: 'Back text', extra: 'Extra line', picture: 'Picture' };
  function designTab(d, body) {
    let side = 'front'; let sel = null; let at = 0; const past = []; let next = []; let timer; const cs = cardsOf(d); const demo = { front: 'Front', back: 'Back', extra: 'Extra line' };
    const looks = h('div.looks'); const tools = h('div.tools'); const stage = h('div.stage'); const props = h('aside.panel.props'); let holder;
    const D = () => d.design; const item = () => D()[side].find((e) => e.id === sel); const card = () => cs[at] || demo;
    const store = () => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; write([['put', 'decks', d]]); }, 250); };
    leave = () => { if (timer) { clearTimeout(timer); write([['put', 'decks', d]]); } };
    /** Remembers how things were before a change. The same tag in a row counts as one step. */
    let lastTag = ''; const mark = (tag = '') => { if (tag && tag === lastTag) return; lastTag = tag; past.push(JSON.stringify([D(), d.look])); if (past.length > 60) past.shift(); next = []; };
    const step = (from, to) => { if (!from.length) return; to.push(JSON.stringify([D(), d.look])); [d.design, d.look] = JSON.parse(from.pop()); lastTag = ''; if (!item()) sel = null; store(); paint(); };
    function set(tag, fn) { mark(tag); fn(item()); store(); canvas(); bar(); }
    function drawLooks() { looks.replaceChildren(...Object.entries(LOOKS).map(([k, v]) => h('button', { type: 'button', 'aria-pressed': String(d.look === k), onclick: () => { mark(); d.design = v.make(); d.look = k; sel = null; store(); paint(); } }, draw(v.make(), 'front', card()), v.name))); fit(looks); }
    function add(e) { mark(); D()[side].push(e); sel = e.id; store(); paint(); }
    const has = (f) => D()[side].some((e) => e.field === f); const T = window.Designs;
    function bar() {
      const e = item(); tools.replaceChildren(seg('Side', side, [['front', 'Front'], ['back', 'Back']], (v) => { side = v; sel = null; paint(); }),
        btn('Undo', () => step(past, next), '', { disabled: !past.length }), btn('Redo', () => step(next, past), '', { disabled: !next.length }), ...(cs.length > 1 ? [btn('Try another card', () => { at = (at + 1) % cs.length; canvas(); drawLooks(); })] : []), ...(e ? [btn('Delete', drop)] : []));
    }
    function drop() { if (!item()) return; mark(); D()[side] = D()[side].filter((e) => e.id !== sel); sel = null; store(); paint(); }
    function canvas() {
      holder = draw(D(), side, card(), true); const face = holder.firstChild; const e = item();
      if (e) { $(`[data-id="${e.id}"]`, face)?.classList.add('sel'); for (const g of ['nw', 'ne', 'sw', 'se']) { const k = h(`div.grip.${g}`); k.dataset.grip = g; face.append(k); } grips(face, e); }
      stage.replaceChildren(holder); fit(stage);
    }
    function grips(face, e) { for (const k of $$('.grip', face)) { const g = k.dataset.grip; k.style.left = `${(e.x + (g[1] === 'e' ? e.w : 0)) / 5}%`; k.style.top = `${(e.y + (g[0] === 's' ? e.h : 0)) / 3}%`; } }
    stage.addEventListener('pointerdown', (ev) => {
      if (ev.button) return; const grip = ev.target.dataset.grip; const hit = ev.target.closest('.el'); if (!grip && !hit) { if (sel) { sel = null; canvas(); panel(); bar(); } return; }
      ev.preventDefault(); stage.focus({ preventScroll: true }); if (!grip && hit.dataset.id !== sel) { sel = hit.dataset.id; canvas(); panel(); bar(); }
      const e = item(); const o = { ...e }; const face = holder.firstChild; const scale = 500 / face.getBoundingClientRect().width; const el = $(`[data-id="${e.id}"]`, face); let moved = false;
      const move = (m) => {
        const dx = (m.clientX - ev.clientX) * scale; const dy = (m.clientY - ev.clientY) * scale; if (!moved) { if (Math.hypot(dx, dy) < 3) return; moved = true; mark(); }
        $$('.guide', face).forEach((g) => g.remove()); const guide = (v, a) => face.append(h(`div.guide.${v ? 'v' : 'h'}`, { style: v ? { left: `${a / 5}%` } : { top: `${a / 3}%` } }));
        if (!grip) {
          let x = Math.round(o.x + dx); let y = Math.round(o.y + dy);
          const near = (p, len, stops) => { for (const s of stops) for (const off of [0, len / 2, len]) if (Math.abs(p + off - s) < SNAP) return [Math.round(s - off), s]; return null; };
          const sx = near(x, o.w, [250, 0, 500, 30, 470]); const sy = near(y, o.h, [150, 0, 300, 30, 270]); if (sx) { [x] = sx; guide(true, sx[1]); } if (sy) { [y] = sy; guide(false, sy[1]); }
          e.x = Math.min(480, Math.max(20 - o.w, x)); e.y = Math.min(285, Math.max(15 - o.h, y));
        } else {
          const w = Math.min(600, Math.max(10, Math.round(o.w + (grip[1] === 'e' ? dx : -dx)))); const hh = Math.min(400, Math.max(3, Math.round(o.h + (grip[0] === 's' ? dy : -dy)))); e.w = w; e.h = hh; if (grip[1] === 'w') e.x = o.x + o.w - w; if (grip[0] === 'n') e.y = o.y + o.h - hh;
        }
        place(el, e); grips(face, e); if (grip) fit(face);
      };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); $$('.guide', face).forEach((g) => g.remove()); if (moved) { lastTag = ''; store(); bar(); panel(); } };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    stage.tabIndex = 0; stage.setAttribute('role', 'application'); stage.setAttribute('aria-label', 'Card design. Tab picks the next item, arrow keys move it, Shift moves further, Delete removes it, Escape lets go.');
    stage.addEventListener('keydown', (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && /^[zy]$/i.test(ev.key)) { ev.preventDefault(); if (ev.key.toLowerCase() === 'y' || ev.shiftKey) step(next, past); else step(past, next); return; }
      const list = D()[side]; if (ev.key === 'Tab' && list.length) { const i = list.findIndex((e) => e.id === sel) + (ev.shiftKey ? -1 : 1); if (i >= 0 && i < list.length) { ev.preventDefault(); sel = list[i].id; canvas(); panel(); bar(); } return; }
      if (!item()) return; const by = ev.shiftKey ? 10 : 1; const go = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[ev.key];
      if (go) { ev.preventDefault(); set(`move${sel}`, (e) => { e.x = Math.min(480, Math.max(20 - e.w, e.x + go[0])); e.y = Math.min(285, Math.max(15 - e.h, e.y + go[1])); }); panel(); } else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); drop(); } else if (ev.key === 'Escape') { sel = null; canvas(); panel(); bar(); }
    });
    const num = (label, key, min, max) => field(label, h('input', { type: 'number', min, max, value: item()[key] ?? 0, oninput: (ev) => { const v = Number(ev.target.value); if (ev.target.value && v >= min && v <= max) set(`${key}${sel}`, (e) => { e[key] = v; }); } }));
    const col = (label, value, tag, fn) => field(label, h('input', { type: 'color', value, oninput: (ev) => set(tag, (e) => fn(ev.target.value, e)) }));
    function panel() {
      const e = item(); if (!e) {
        const bg = side === 'back' ? 'bgBack' : 'bg'; const addF = ['front', 'back', 'extra'].filter((f) => !has(f));
        props.replaceChildren(h('h3', {}, side === 'front' ? 'The front' : 'The back'), h('p.hint', {}, 'Pick anything on the card to move, resize or restyle it. The design applies to every card in this deck.'), h('div.two', {}, col('Background', D()[bg], bg, (v) => { D()[bg] = v; }), field('Corners', h('input', { type: 'number', min: 0, max: 60, value: D().radius, oninput: (ev) => { const v = Number(ev.target.value); if (v >= 0 && v <= 60) set('radius', () => { D().radius = v; }); } }))),
          h('h3', {}, 'Add'), h('div.row', {}, addF.map((f) => btn(NAMES[f], () => add(T.text(f, 60, 120, 380, 60)))), has('picture') ? null : btn('Picture', () => add(T.pic(150, 60, 200, 180))), btn('Fixed text', () => add({ ...T.text(null, 150, 120, 200, 60), text: 'Text' })), btn('Box', () => add(T.box('rect', 175, 100, 150, 100, '#ffb000', 10))), btn('Circle', () => add(T.box('ellipse', 200, 100, 100, 100, '#1f5fd0'))), btn('Line', () => add(T.box('rect', 100, 148, 300, 4, '#14161a')))));
        return;
      }
      const move = (up) => set('', () => { const l = D()[side]; const i = l.indexOf(e); const j = i + (up ? 1 : -1); if (j >= 0 && j < l.length) [l[i], l[j]] = [l[j], l[i]]; });
      props.replaceChildren(h('h3', {}, NAMES[e.field] || (e.type === 'text' ? 'Fixed text' : 'Shape')),
        ...(e.type === 'text' ? [!e.field && field('Text', h('input', { type: 'text', maxLength: 300, value: e.text || '', oninput: (ev) => set(`text${sel}`, (x) => { x.text = ev.target.value; }) })), field('Font', pick(e.font, FONT_NAMES, (v) => set('', (x) => { x.font = v; if (v === 'Noto Serif Bengali') x.weight = 650; }))), h('div.two', {}, num('Size', 'size', 8, 200), col('Colour', e.color, `color${sel}`, (v, x) => { x.color = v; })), h('div.two', {}, field('Weight', pick(String(e.weight), e.font === 'Noto Serif Bengali' ? [['650', 'Bold']] : [['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], (v) => set('', (x) => { x.weight = Number(v); }))), field('Line up', pick(e.align, [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], (v) => set('', (x) => { x.align = v; })))), tick('Italic', !!e.italic, (v) => set('', (x) => { x.italic = v; })), h('p.hint', {}, 'Long text shrinks to stay inside its box.')].filter(Boolean) : []),
        ...(e.type === 'rect' || e.type === 'ellipse' ? [h('div.two', {}, col('Colour', e.fill, `fill${sel}`, (v, x) => { x.fill = v; }), e.type === 'rect' ? num('Corners', 'round', 0, 150) : null)] : []), ...(e.type === 'image' ? [num('Corners', 'round', 0, 150)] : []),
        h('div.two', {}, num('Left', 'x', -600, 480), num('Top', 'y', -400, 285), num('Width', 'w', 10, 600), num('Height', 'h', 3, 400)), h('div.row', {}, btn('Bring forward', () => move(true)), btn('Send back', () => move(false))), btn('Done', () => { sel = null; canvas(); panel(); bar(); }, 'dark'));
    }
    const paint = () => { drawLooks(); canvas(); panel(); bar(); };
    body.append(looks, h('div.bench', {}, h('div', {}, tools, stage), props)); paint();
  }

  /* ---------- print ---------- */
  const PAPER = { a4: [210, 297, 'A4'], letter: [215.9, 279.4, 'US Letter'] }; const SIZES = [['50', 'Small, 50 × 30 mm'], ['70', 'Medium, 70 × 42 mm'], ['90', 'Large, 90 × 54 mm'], ['125', 'Index card, 125 × 75 mm']];
  const P = { paper: 'a4', wide: false, size: '90', backs: 'flip', crop: true, edge: true, plain: false }; const pageRule = new CSSStyleSheet();
  function pagesFor(cards) {
    let [W, H] = PAPER[P.paper]; if (P.wide) [W, H] = [H, W]; const w = Number(P.size); const hh = w * 0.6; const gap = 6; const edge = 10; const pairs = P.backs === 'side';
    let cols = Math.floor((W - 2 * edge + gap) / (w + gap)); const rows = Math.max(1, Math.floor((H - 2 * edge + gap) / (hh + gap))); if (pairs) cols -= cols % 2;
    if (cols < 1) return null; const x0 = (W - cols * w - (cols - 1) * gap) / 2; const y0 = (H - rows * hh - (rows - 1) * gap) / 2; const per = (cols * rows) / (pairs ? 2 : 1); const pages = [];
    for (let i = 0; i < cards.length; i += per) {
      const part = cards.slice(i, i + per); const spots = (side) => part.map((c, k) => { const n = pairs ? k * 2 + (side === 'back' ? 1 : 0) : k; let q = n % cols; if (side === 'back' && !pairs) q = cols - 1 - q; return { c, side, x: x0 + q * (w + gap), y: y0 + Math.floor(n / cols) * (hh + gap) }; });
      if (pairs) pages.push({ name: 'Fronts and backs', spots: [...spots('front'), ...spots('back')] }); else { pages.push({ name: 'Fronts', spots: spots('front') }); if (P.backs === 'flip') pages.push({ name: 'Backs', spots: spots('back') }); }
    }
    return { W, H, w, hh, pages, per };
  }
  function sheet(d, L, page) {
    const el = h(`div.sheet${P.edge ? '.edge' : ''}${P.plain ? '.nobg' : ''}`, { style: { 'aspect-ratio': `${L.W}/${L.H}` } }); const X = (v) => `${(v / L.W) * 100}%`; const Y = (v) => `${(v / L.H) * 100}%`;
    for (const s of page.spots) {
      const c = draw(d.design, s.side, s.c); Object.assign(c.style, { left: X(s.x), top: Y(s.y), width: X(L.w) }); el.append(c);
      if (P.crop) for (const [cx, sx] of [[s.x, -1], [s.x + L.w, 1]]) for (const [cy, sy] of [[s.y, -1], [s.y + L.hh, 1]]) { const line = (x, y, w, t) => el.append(h('i.crop', { style: { left: X(x), top: Y(y), width: X(w), height: Y(t) } })); line(sx < 0 ? cx - 2.5 : cx + 0.5, cy - 0.1, 2, 0.2); line(cx - 0.1, sy < 0 ? cy - 2.5 : cy + 0.5, 0.2, 2); }
    }
    return el;
  }
  function printTab(d, body) {
    const cs = cardsOf(d); if (!cs.length) { body.append(h('p', {}, 'Add some cards first, then print them here.')); return; }
    const form = h('form.panel'); const out = h('section'); let L;
    const change = (k) => (v) => { P[k] = v; paint(); };
    function paint() {
      L = pagesFor(cs);
      out.replaceChildren(...(L ? [h('p.row.between', {}, h('strong', {}, `${many(cs.length, 'card')} on ${many(L.pages.length, 'page')}`), L.pages.length > 6 && h('span.hint', {}, 'Showing the first 6 pages')), h('div.sheets', {}, L.pages.slice(0, 6).map((p, i) => h('figure', {}, sheet(d, L, p), h('figcaption', {}, `Page ${i + 1}: ${p.name.toLowerCase()}`))))] : [h('p.err', {}, 'Two of these cards do not fit side by side. Choose a smaller card or turn the paper.')])); $('.sheets', out)?.style.setProperty('margin-top', '16px'); fit(out); go.disabled = !L;
    }
    const go = btn('Print', () => {
      const root = $('#print'); pageRule.replaceSync(`@page{size:${L.W}mm ${L.H}mm;margin:0}`); document.adoptedStyleSheets = [pageRule];
      const pages = L.pages.map((p) => { const s = sheet(d, L, p); s.style.width = `${L.W}mm`; s.style.height = `${L.H - 0.2}mm`; s.style.aspectRatio = 'auto'; return s; }); root.replaceChildren(...pages); Object.assign(root.style, { display: 'block', position: 'absolute', left: '-9999px', top: '0' }); fit(root); root.removeAttribute('style'); setTimeout(() => window.print(), 60);
    }, 'go');
    form.append(field('Paper', pick(P.paper, Object.entries(PAPER).map(([k, v]) => [k, v[2]]), change('paper'))), field('Card size', pick(P.size, SIZES, change('size'))), field('Backs', pick(P.backs, [['flip', 'On the next page, for two-sided printing'], ['side', 'Next to the front, to fold'], ['none', 'Do not print backs']], change('backs'))), h('div', {}, tick('Turn the paper sideways', P.wide, change('wide')), tick('Cutting marks', P.crop, change('crop')), tick('Thin border', P.edge, change('edge')), tick('Save ink: black text on white', P.plain, change('plain'))), go, h('p.hint', {}, 'In the print window choose "Flip on long edge" for upright paper and "Flip on short edge" for sideways paper, at 100% scale.'));
    body.append(h('div.press', {}, form, out)); paint();
  }

  /* ---------- export and import ---------- */
  const pack = (decks) => { const ids = new Set(decks.map((d) => d.id)); return JSON.stringify({ app: 'flashforge', version: 1, saved: new Date().toISOString(), decks, cards: S.cards.filter((c) => ids.has(c.deck)), log: S.log.filter((l) => ids.has(l.deck)) }); };
  const flat = (s) => { const t = s.replace(/\t/g, ' '); return /["\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  function exportTab(d, body) {
    const cs = cardsOf(d); const box = (title, text, label, go) => h('section.panel.stack', {}, h('h2', {}, title), h('p', {}, text), h('div', {}, btn(label, go, 'dark', { disabled: !cs.length })));
    body.append(h('div.decks', {}, box('Spreadsheet', 'Front, back and extra line in a CSV file for Excel or Google Sheets. Pictures are left out.', 'Download CSV', () => save(`${slug(d.name)}.csv`, F.csv(cs), 'text/csv')), box('Anki', 'A text file for the Import option in Anki. Hidden words come out as Anki cloze notes. Pictures are left out.', 'Download for Anki', () => {
      const cz = cs.some((c) => F.isCloze(c.front)); const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
      const rows = cs.map((c) => { const both = [c.back, c.extra].filter(Boolean).map(html).join('<br>'); return `${cz ? `${F.isCloze(c.front) ? 'Cloze' : 'Basic'}\t` : ''}${flat(html(c.front))}\t${flat(both)}`; });
      save(`${slug(d.name)}-anki.txt`, `#separator:tab\n#html:true\n${cz ? '#notetype column:1\n' : '#notetype:Basic\n'}${rows.join('\n')}\n`, 'text/plain');
    }), box('Complete deck', 'Cards, pictures, design and study history in one file. Open it on another device from the Import page.', 'Download deck file', () => save(`${slug(d.name)}.flashforge.json`, pack([d]), 'application/json'))));
  }
  const HEX = /^#[0-9a-f]{6}$/i; const PIC = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  /** Reads a deck file. Every value is checked, because the file may come from anyone. */
  function unpack(text) {
    const j = JSON.parse(text); if (!j || j.app !== 'flashforge' || !Array.isArray(j.decks) || !Array.isArray(j.cards)) throw new Error('kind');
    const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''); const num = (v, a, b, dflt) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : dflt); const hex = (v, x) => (HEX.test(v) ? v : x);
    const state = (s) => { const o = s || {}; return { reps: Math.round(num(o.reps, 0, 1e6, 0)), ease: num(o.ease, 1.3, 4, 2.5), interval: Math.round(num(o.interval, 0, 1e6, 0)), due: Math.round(num(o.due, 0, 1e7, 0)), queue: [0, 1, 2].includes(o.queue) ? o.queue : 0, lapses: Math.round(num(o.lapses, 0, 1e6, 0)) }; };
    const items = (l) => (Array.isArray(l) ? l : []).slice(0, 60).filter((e) => e && ['text', 'image', 'rect', 'ellipse'].includes(e.type)).map((e) => {
      const o = { id: window.Designs.id(), type: e.type, x: num(e.x, -600, 500, 0), y: num(e.y, -400, 300, 0), w: num(e.w, 3, 600, 100), h: num(e.h, 3, 400, 50) };
      if (e.type === 'text') Object.assign(o, { field: ['front', 'back', 'extra'].includes(e.field) ? e.field : null, text: str(e.text, 300), font: FONTS[e.font] && Object.hasOwn(FONTS, e.font) ? e.font : 'Figtree', size: num(e.size, 8, 200, 30), weight: num(e.weight, 100, 900, 600), color: hex(e.color, '#14161a'), align: ['left', 'center', 'right'].includes(e.align) ? e.align : 'center', italic: !!e.italic }); else o.round = num(e.round, 0, 150, 0);
      if (e.type === 'image') o.field = 'picture'; else if (e.type !== 'text') o.fill = hex(e.fill, '#c3cad4'); return o;
    });
    const map = new Map(); const now = Date.now(); const decks = j.decks.slice(0, 500).filter((d) => d && d.id).map((d, i) => { const g = d.design || {}; const n = { id: uid(), name: str(d.name, 80) || 'Deck', color: hex(d.color, '#1f5fd0'), look: LOOKS[d.look] && Object.hasOwn(LOOKS, d.look) ? d.look : 'classic', newPerDay: Math.round(num(d.newPerDay, 0, 500, 20)), created: now + i, sample: false, design: { bg: hex(g.bg, '#ffffff'), bgBack: hex(g.bgBack, '#ffffff'), radius: num(g.radius, 0, 60, 18), front: items(g.front), back: items(g.back) } }; if (!n.design.front.length && !n.design.back.length) n.design = LOOKS.classic.make(); map.set(d.id, n.id); return n; });
    const cm = new Map(); const cards = j.cards.slice(0, 50000).filter((c) => c && map.has(c.deck)).map((c, i) => { const n = { id: uid(), deck: map.get(c.deck), front: str(c.front, 4000), back: str(c.back, 4000), extra: str(c.extra, 1000), picture: typeof c.picture === 'string' && c.picture.length < 4e6 && PIC.test(c.picture) ? c.picture : '', created: now + i / 1000, state: state(c.state) }; cm.set(c.id, n.id); return n; });
    const log = (Array.isArray(j.log) ? j.log : []).slice(0, 200000).filter((l) => l && map.has(l.deck) && [1, 2, 3, 4].includes(l.rating) && Number.isFinite(l.at)).map((l) => ({ id: uid(), deck: map.get(l.deck), card: cm.get(l.card) || '', rating: l.rating, ms: num(l.ms, 0, 6e5, 0), at: l.at, day: F.dayOf(l.at), before: state(l.before), after: state(l.after) }));
    if (!decks.length) throw new Error('empty'); return { decks, cards, log };
  }
  function importPage() {
    const out = h('section.stack'); const file = h('input', { type: 'file', hidden: true, accept: '.csv,.tsv,.txt,.json,text/*,application/json', onchange: () => { if (file.files[0]) read(file.files[0]); file.value = ''; } }); const paste = h('textarea', { rows: 6, placeholder: 'photosynthesis, how plants turn light into sugar\nosmosis, water moving through a membrane' });
    const fail = (m) => out.replaceChildren(h('p.err', { role: 'alert' }, m));
    async function read(f) {
      if (f.size > 60e6) { fail('This file is larger than 60 MB, which is too big to open here.'); return; }
      if (/\.(apkg|colpkg)$/i.test(f.name)) { fail('This is an Anki package. In Anki choose File, Export, then "Notes in Plain Text", and open that file here.'); return; }
      if (/\.(xlsx?|ods)$/i.test(f.name)) { fail('This is a spreadsheet file. Save it as CSV first, then open the CSV here.'); return; }
      const b = new Uint8Array(await f.arrayBuffer()); let text;
      try { text = b[0] === 0xff && b[1] === 0xfe ? new TextDecoder('utf-16le').decode(b) : new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { fail('This is not a text file saved as UTF-8. Save it as "CSV UTF-8" and try again.'); return; }
      if (text.includes('\0')) { fail('This file does not contain text cards. Open a CSV, a text file or a FlashForge deck file.'); return; }
      if (/^\s*\{/.test(text) && /\.json$/i.test(f.name)) { restore(text); return; } columns(text, f.name.replace(/\.[^.]+$/, ''));
    }
    async function restore(text) {
      let p; try { p = unpack(text); } catch (e) { fail(e instanceof SyntaxError ? 'This file is damaged and cannot be read.' : 'This is not a FlashForge deck file.'); return; }
      S.decks.push(...p.decks); S.cards.push(...p.cards); S.log.push(...p.log); S.log.sort((a, b) => a.at - b.at); await write([['put', 'decks', p.decks], ['put', 'cards', p.cards], ['put', 'log', p.log]]); toast(`Added ${many(p.decks.length, 'deck')} with ${many(p.cards.length, 'card')}.`); location.hash = p.decks.length === 1 ? `#/deck/${p.decks[0].id}/cards` : '#/';
    }
    function columns(text, name) {
      const html = /^#html:true/m.test(text.slice(0, 400)); const { rows, skip } = F.table(text); if (!rows.length) { fail('There are no cards in this text yet.'); return; }
      const g = F.guess(rows, skip); let { header } = g; const { cols } = g; let target = 'new'; const nameI = h('input', { type: 'text', maxLength: 80, value: name || 'Imported deck' }); const nameF = field('Name of the new deck', nameI); const table = h('div.scroll'); const go = btn('', null, 'go'); const clean = (s) => (html ? new DOMParser().parseFromString(s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(b|strong)>/gi, '**'), 'text/html').body.textContent : s).trim();
      const cards = () => rows.slice(header ? 1 : 0).map((r) => { const c = { front: '', back: '', extra: '' }; cols.forEach((k, i) => { if (k && r[i]) c[k] = c[k] ? `${c[k]}\n${clean(r[i])}` : clean(r[i]); }); return c; }).filter((c) => c.front && (c.back || F.isCloze(c.front)));
      const paint = () => {
        const list = cards(); const skipped = rows.length - (header ? 1 : 0) - list.length; go.textContent = `Import ${many(list.length, 'card')}`; go.disabled = !list.length; note.textContent = skipped ? `${many(skipped, 'row')} without a front or a back will be left out.` : '';
        table.replaceChildren(h('table.map', {}, h('thead', {}, h('tr', {}, cols.map((k, i) => h('th', {}, pick(k, [['', 'Leave out'], ['front', 'Front'], ['back', 'Back'], ['extra', 'Extra line']], (v) => { cols[i] = v; paint(); }, { 'aria-label': `Column ${i + 1}` }))))), h('tbody', {}, rows.slice(header ? 1 : 0, 8).map((r) => h('tr', {}, cols.map((_, i) => h('td', {}, clean(r[i] || '').slice(0, 160))))))));
      }; const note = h('p.hint');
      go.onclick = async () => { const list = cards(); let d = deckOf(target); if (d) { const n = list.map((c, i) => makeCard(d, c, i)); S.cards.push(...n); await write([['put', 'cards', n]]); } else { d = makeDeck(nameI.value.trim() || 'Imported deck', list.filter((c) => F.isCloze(c.front)).length > list.length / 2 ? 'cloze' : 'classic', '#1f5fd0'); await addDeck(d, list.map((c, i) => makeCard(d, c, i))); } toast(`${many(list.length, 'card')} imported.`); location.hash = `#/deck/${d.id}/cards`; };
      out.replaceChildren(h('div.panel.stack', {}, h('h2', {}, 'Check the columns'), table, tick('The first row holds column names', header, (v) => { header = v; paint(); }), note, h('div.two', {}, field('Put the cards in', pick('new', [['new', 'A new deck'], ...S.decks.map((d) => [d.id, d.name])], (v) => { target = v; nameF.hidden = v !== 'new'; })), nameF), h('div', {}, go))); paint(); out.scrollIntoView({ block: 'start' });
    }
    const drop = h('div.drop', { ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) read(e.dataTransfer.files[0]); } }, h('h2', {}, 'Drop a file here'), h('p', {}, 'CSV, tab separated text, Anki notes in plain text, or a FlashForge deck file.'), btn('Choose a file', () => file.click(), 'dark'), file);
    show(h('div.head', {}, h('h1', {}, 'Import cards')), h('div.stack', {}, h('div.pair', {}, drop, h('div.panel.stack', {}, field('Or paste text, one card per line', paste), h('div', {}, btn('Read this text', () => columns(paste.value, 'Pasted cards'))))), out, h('section.panel.row.between', {}, h('div', {}, h('h2', {}, 'Backup'), h('p', {}, 'Clearing browser data also clears your cards. A backup file holds every deck, picture and review.')), btn('Download backup', () => save(`flashforge-backup-${new Date().toISOString().slice(0, 10)}.flashforge.json`, pack(S.decks), 'application/json'), 'dark', { disabled: !S.decks.length }))));
  }

  /* ---------- study ---------- */
  const RATES = [[1, 'Again'], [2, 'Hard'], [3, 'Good'], [4, 'Easy']];
  function study(id) {
    const decks = id === 'all' ? S.decks : [deckOf(id)].filter(Boolean); const line = decks.flatMap(dueIn).map((c) => ({ c })); const total = line.length; const past = []; let open = false; let began = 0; const count = { 1: 0, 2: 0, 3: 0, 4: 0 }; const name = id === 'all' ? 'All decks' : decks[0]?.name || 'Study'; const back = id === 'all' || !decks[0] ? '#/' : `#/deck/${id}/cards`;
    document.title = `Study ${name} | FlashForge`;
    function rate(r) {
      const { c, again } = line[0]; if (!open) return; line.shift();
      if (again) { past.push({ c, again }); if (r === 1) line.push({ c, again: true }); } else {
        const before = c.state; c.state = F.review(before, r, today()); const l = { id: uid(), deck: c.deck, card: c.id, rating: r, ms: Math.min(600000, Date.now() - began), at: Date.now(), day: today(), before, after: c.state }; S.log.push(l); count[r] += 1; write([['put', 'cards', c], ['put', 'log', l]]); past.push({ c, l }); if (r === 1) line.push({ c, again: true });
      } paint();
    }
    function undo() {
      const p = past.pop(); if (!p) return; const last = line.length - 1; if (last >= 0 && line[last].again && line[last].c === p.c) line.pop();
      if (p.l) { p.c.state = p.l.before; S.log = S.log.filter((l) => l !== p.l); count[p.l.rating] -= 1; write([['put', 'cards', p.c], ['delete', 'log', p.l.id]]); } line.unshift({ c: p.c, again: p.again }); paint();
    }
    function paint() {
      open = false; began = Date.now(); const undoB = btn('Undo', undo, 'bare', { disabled: !past.length });
      if (!line.length) {
        const n = count[1] + count[2] + count[3] + count[4]; const soon = Math.min(...S.cards.filter((c) => decks.some((d) => d.id === c.deck) && c.state.queue !== F.NEW).map((c) => c.state.due)) - today();
        show(h('section.done', {}, h('h1', {}, n ? 'Done for today' : 'Nothing to study today'), n ? h('p', {}, `You went through ${many(n, 'card')}. You knew ${n - count[1]} of them.`) : null, Number.isFinite(soon) ? h('p', {}, soon <= 1 ? 'The next cards are due tomorrow.' : `The next cards are due in ${F.span(soon)}.`) : null, h('div.row', {}, link('Back to your decks', '#/', 'go'), n ? link('See your progress', '#/progress') : null, n ? undoB : null))); main.focus({ preventScroll: true }); return;
      }
      const { c, again } = line[0]; const d = deckOf(c.deck); const done = total - line.filter((x) => !x.again).length; const rates = h('div'); const flip = h('button.flip.deal', { type: 'button', 'aria-label': 'Turn the card over', onclick: turn }, h('span', {}, draw(d.design, 'front', c), draw(d.design, 'back', c)));
      const heard = h('p.sr', { 'aria-live': 'polite' }, F.runs(c.front, false).map((r) => (r.gap ? 'blank' : r.t)).join(''));
      function buttons() { rates.className = `rate${again ? ' few' : ''}`; rates.replaceChildren(...(again ? [[1, 'Not yet'], [3, 'Got it']] : RATES).map(([r, t]) => btn([t, again ? null : h('small', {}, F.span(F.review(c.state, r, 0).interval))], () => rate(r), `r${r}`))); }
      function turn() { if (open) { flip.classList.toggle('over'); return; } open = true; flip.classList.add('over'); buttons(); heard.textContent = F.plain(c.back || c.front) + (c.extra ? `. ${c.extra}` : ''); }
      rates.append(btn('Show the answer', turn, 'dark')); rates.firstChild.style.width = '100%';
      show(h('section.study', {}, h('div.row.between', {}, h('strong', {}, again ? `${name}: once more` : name), h('span', {}, again ? 'You missed this one earlier' : `${done} of ${total}`)), h('div.bar', {}, h('i', { style: { width: `${(total ? done / total : 0) * 100}%` } })), flip, heard, rates, h('div.row.between', {}, h('span.hint.keys', {}, 'Keys: Space turns the card, 1 to 4 rate it, U undoes'), h('div.row', {}, undoB, link('Stop', back, 'bare')))));
      keys = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === ' ' || (e.key === 'Enter' && !open)) { if (e.target.closest?.('a,.rate .btn') && open) return; e.preventDefault(); turn(); } else if (/^[1-4]$/.test(e.key) && open) { if (!again) rate(Number(e.key)); else if (e.key === '1' || e.key === '3') rate(Number(e.key)); } else if (e.key.toLowerCase() === 'u') undo(); };
    }
    paint();
  }

  /* ---------- progress ---------- */
  const HEAT = ['#d9dfe7', '#a9c6f5', '#6b9eea', '#2f6fd8', '#123f8f'];
  const level = (n) => (!n ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4); const dayName = (n, o = { day: 'numeric', month: 'short', year: 'numeric' }) => F.dateOf(n).toLocaleDateString('en-GB', o);
  function progress() {
    const now = today(); const perDay = new Map(); for (const l of S.log) perDay.set(l.day, (perDay.get(l.day) || 0) + 1); const st = F.streaks([...perDay.keys()], now); const month = S.log.filter((l) => l.day > now - 30); const knew = month.filter((l) => l.rating > 1).length;
    const head = h('div.head', {}, h('h1', {}, 'Your progress')); const due = Array.from({ length: 14 }, (_, i) => S.cards.filter((c) => c.state.queue !== F.NEW && (i ? c.state.due === now + i : c.state.due <= now)).length);
    if (!S.log.length) { show(head, h('div.panel.stack', {}, h('h2', {}, 'No reviews yet'), h('p', {}, 'Study a deck and this page fills with your streak, a calendar of the days you studied and what comes back next.'), h('div', {}, link('Choose a deck', '#/', 'go')))); return; }
    const weeks = innerWidth < 700 ? 15 : 40; const monday = now - ((F.dateOf(now).getDay() + 6) % 7); const start = monday - (weeks - 1) * 7; const cal = svg('svg', { class: 'chart', viewBox: `0 0 ${weeks * 18 + 34} 146`, role: 'img', 'aria-label': `Calendar of reviews in the last ${weeks} weeks. The table below holds the same numbers.` }); let seen = -1;
    for (let w = 0; w < weeks; w += 1) {
      const first = F.dateOf(start + w * 7); if (first.getMonth() !== seen && w < weeks - 1) { if (seen !== -1 || first.getDate() < 15) cal.append(svg('text', { x: 34 + w * 18, y: 11 }, first.toLocaleDateString('en-GB', { month: 'short' }))); seen = first.getMonth(); }
      for (let i = 0; i < 7; i += 1) { const n = start + w * 7 + i; if (n <= now) cal.append(svg('rect', { x: 34 + w * 18, y: 18 + i * 18, width: 16, height: 16, rx: 3, fill: HEAT[level(perDay.get(n) || 0)], ...tip(`${dayName(n)}: ${many(perDay.get(n) || 0, 'review')}`) })); }
    }
    ['Mon', 'Wed', 'Fri'].forEach((t, i) => cal.append(svg('text', { x: 0, y: 30 + i * 36 }, t)));
    const top = Math.max(...due, 1); const bars = svg('svg', { class: 'chart', viewBox: '0 0 476 190', role: 'img', 'aria-label': 'Cards that come back in the next 14 days. The table below holds the same numbers.' }, svg('line', { x1: 0, x2: 476, y1: 160, y2: 160, stroke: '#8a93a1' }));
    due.forEach((n, i) => { const hh = (n / top) * 130; const x = i * 34 + 5; if (n) bars.append(svg('path', { d: `M${x} 160v${-Math.max(0, hh - 4)}q0 -4 4 -4h16q4 0 4 4v${Math.max(0, hh - 4)}z`, fill: '#1f5fd0' })); if (n === top || i === 0) bars.append(svg('text', { x: x + 12, y: 153 - hh, 'text-anchor': 'middle' }, String(n))); if (i % 2 === 0) bars.append(svg('text', { x: x + 12, y: 178, 'text-anchor': 'middle' }, i ? F.dateOf(now + i).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Today')); bars.append(svg('rect', { x: i * 34, y: 0, width: 34, height: 160, fill: 'transparent', ...tip(`${i ? dayName(now + i, { weekday: 'long', day: 'numeric', month: 'short' }) : 'Today'}: ${many(n, 'card')}`) })); });
    const by = RATES.map(([r, t]) => [t, month.filter((l) => l.rating === r).length]); const most = Math.max(...by.map((b) => b[1]), 1);
    const table = (names, rows) => h('details', {}, h('summary', {}, 'Show as a table'), h('div.scroll', { tabIndex: 0 }, h('table', {}, h('thead', {}, h('tr', {}, names.map((n, i) => h(`th${i ? '.n' : ''}`, {}, n)))), h('tbody', {}, rows.map((r) => h('tr', {}, r.map((v, i) => h(`td${i ? '.n' : ''}`, {}, String(v)))))))));
    show(head, h('div.nums', {}, [[many(st.now, 'day'), 'in a row'], [many(st.best, 'day'), 'longest run'], [String(perDay.get(now) || 0), 'reviews today'], [month.length ? `${Math.round((knew / month.length) * 100)}%` : '0%', 'remembered in the last 30 days']].map(([a, b]) => h('div', {}, h('b', {}, a), b))),
      h('section.panel.sec', {}, h('h2', {}, 'Days you studied'), h('p.hint', {}, `${many(S.log.length, 'review')} in total`), cal, h('div.key', {}, 'None ', HEAT.map((c) => h('i', { style: { background: c } })), ' 30 or more a day'), table(['Day', 'Reviews'], [...perDay].sort((a, b) => b[0] - a[0]).map(([d, n]) => [dayName(d), n]))),
      h('div.pair', {}, h('section.panel.sec', {}, h('h2', {}, 'Coming back'), h('p.hint', {}, 'Cards due in the next 14 days, without new ones'), bars, table(['Day', 'Cards'], due.map((n, i) => [i ? dayName(now + i) : 'Today', n]))), h('section.panel.sec', {}, h('h2', {}, 'How you rated cards'), h('p.hint', {}, 'Last 30 days'), by.map(([t, n]) => h('div.hb', tip(`${t}: ${many(n, 'review')}`), t, h('div', {}, h('i', { style: { width: `${(n / most) * 100}%` } })), `${n} (${Math.round((n / Math.max(1, month.length)) * 100)}%)`)))));
  }

  /* ---------- start ---------- */
  function route() {
    leave?.(); leave = null; keys = null; tipEl.hidden = true; const [page, id, tab] = location.hash.replace(/^#\/?/, '').split('/'); document.title = 'FlashForge: design, study and print flashcards';
    for (const a of $$('[data-nav]')) if (a.dataset.nav === (page === 'progress' || page === 'import' ? page : 'home')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    if (page === 'deck') deckPage(id, tab || 'cards'); else if (page === 'study') study(id); else if (page === 'progress') progress(); else if (page === 'import') importPage(); else home();
  }
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
  addEventListener('keydown', (e) => { if (keys && !$('dialog[open]')) keys(e); });
  addEventListener('pagehide', () => leave?.());
  addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => e.preventDefault());
  let wide = innerWidth; let sizing; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; clearTimeout(sizing); sizing = setTimeout(() => fit(main), 150); });
  $('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
  async function start() {
    try { db = await openDb(); await load(); if (!(await all('meta')).length) { if (!S.decks.length) await addSamples(); await write([['put', 'meta', { id: 'started' }]]); } channel?.addEventListener('message', async () => { await load(); if (!/^#\/(study|deck|import)/.test(location.hash)) route(); }); navigator.storage?.persisted?.(); } catch { db = null; if (!S.decks.length) await addSamples(); setTimeout(() => toast('This browser window does not allow saving. Your cards will be gone when you close it.'), 600); }
    route(); await Promise.all(['700 20px Gabarito', '500 20px Figtree', '700 20px "Anek Bangla"', '650 20px "Noto Serif Bengali"'].map((f) => document.fonts.load(f, 'aআ').catch(() => {}))); fit(main);
  }
  start();
})();
