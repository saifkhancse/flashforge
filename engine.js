/* Scheduling, text parsing and statistics. No page code here, so it can be tested alone. */
(function (root) {
  const NEW = 0; const LEARNING = 1; const REVIEW = 2;
  const DAY = 86400000;
  /** Whole days since 1970 in the visitor's own time zone. */
  const dayOf = (t) => { const d = new Date(t); return Math.floor((t - d.getTimezoneOffset() * 60000) / DAY); };
  const dateOf = (day) => new Date(day * DAY + new Date(day * DAY).getTimezoneOffset() * 60000);

  /** Rounds a half to the even neighbour, like the Python original. */
  const even = (x) => { const f = Math.floor(x); const r = x - f; if (r < 0.5) return f; if (r > 0.5) return f + 1; return f % 2 ? f + 1 : f; };
  const fresh = () => ({ reps: 0, ease: 2.5, interval: 0, due: 0, queue: NEW, lapses: 0 });

  /** One SM-2 step. rating: 1 again, 2 hard, 3 good, 4 easy. */
  function sm2(rating, reps, ease, interval) {
    let next; let e = ease; let queue = REVIEW;
    if (rating === 1) { next = 1; e = Math.max(1.3, ease - 0.2); queue = LEARNING; }
    else if (rating === 2) { next = Math.max(1, Math.trunc(interval * 1.2)); e = Math.max(1.3, ease - 0.15); queue = reps >= 1 ? REVIEW : LEARNING; }
    else if (rating === 3) next = reps === 0 ? 1 : reps === 1 ? 6 : even(interval * ease);
    else { next = reps === 0 ? 4 : reps === 1 ? 6 : even(interval * ease * 1.3); e = Math.min(4, ease + 0.15); }
    return { interval: Math.max(1, next), ease: Number(e.toFixed(4)), queue };
  }
  function review(state, rating, today) {
    const r = sm2(rating, state.reps, state.ease, state.interval);
    return { reps: state.reps + 1, ease: r.ease, interval: r.interval, queue: r.queue, due: today + r.interval, lapses: state.lapses + (rating === 1 ? 1 : 0) };
  }
  /** Cards to study today: due ones first, then new ones up to what is left of the daily limit. */
  function queueFor(cards, today, newLeft) {
    const due = cards.filter((c) => c.state.queue !== NEW && c.state.due <= today).sort((a, b) => a.state.due - b.state.due || a.created - b.created);
    const news = cards.filter((c) => c.state.queue === NEW).sort((a, b) => a.created - b.created).slice(0, Math.max(0, newLeft));
    return [...due, ...news];
  }

  const HOLE = /\{\{c\d+::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;
  const isCloze = (s) => /\{\{c\d+::[\s\S]*?\}\}/.test(s);
  /** Card text as runs. Knows **bold**, *italic* and {{c1::hidden::hint}}. */
  function runs(text, show) {
    const out = []; const mark = (s, extra) => {
      let at = 0; for (const m of s.matchAll(/\*\*([^*\n]+)\*\*|\*([^*\s](?:[^*\n]*[^*\s])?)\*/g)) { if (m.index > at) out.push({ t: s.slice(at, m.index), ...extra }); out.push({ t: m[1] || m[2], b: !!m[1], i: !m[1], ...extra }); at = m.index + m[0].length; }
      if (at < s.length) out.push({ t: s.slice(at), ...extra });
    };
    let at = 0; for (const m of text.matchAll(HOLE)) { if (m.index > at) mark(text.slice(at, m.index), {}); if (show) mark(m[1], { gap: 'shown' }); else out.push({ t: m[2] || '\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0', gap: 'hidden' }); at = m.index + m[0].length; }
    if (at < text.length) mark(text.slice(at), {}); return out;
  }
  const plain = (text) => runs(text, true).map((r) => r.t).join('');

  /** Rows from comma, semicolon or tab separated text, with quotes. Reads Anki's text export header lines. */
  function table(text) {
    let s = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); let sep = ''; const skip = [];
    for (let m = /^#([a-z ]+):(.*)\n?/.exec(s); m; m = /^#([a-z ]+):(.*)\n?/.exec(s)) { if (m[1] === 'separator') { const v = m[2].trim().toLowerCase(); sep = { tab: '\t', comma: ',', semicolon: ';', pipe: '|' }[v] || v[0] || ''; } if (/^(notetype|deck|tags|guid) column$/.test(m[1])) skip.push(Number(m[2]) - 1); s = s.slice(m[0].length); }
    if (!sep) { const lines = s.split('\n').filter((l) => l.trim()).slice(0, 20); const score = (c) => { const n = lines.map((l) => l.replace(/"[^"]*"/g, '').split(c).length - 1); return n.length && Math.min(...n) > 0 ? 1000 + Math.min(...n) : n.filter((v) => v > 0).length; }; sep = ['\t', ';', ',', '|'].map((c) => [c, score(c)]).sort((a, b) => b[1] - a[1])[0]; sep = sep[1] ? sep[0] : '\t'; }
    const rows = []; let row = []; let cell = ''; let quoted = false;
    for (let i = 0; i < s.length; i += 1) {
      const c = s[i];
      if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false; } else cell += c; } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; } else if (c === sep) { row.push(cell.trim()); cell = ''; } else if (c === '\n') { row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; } else cell += c;
    }
    row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); return { rows, sep, skip };
  }
  /** Which column is which, and whether row one holds names. */
  function guess(rows, skip = []) {
    const names = { front: /^(front|question|word|term|text)$/i, back: /^(back|answer|meaning|translation|definition)$/i, extra: /^(extra|hint|pronunciation|example|note|notes|tags)$/i };
    const head = (rows[0] || []).map((c) => Object.keys(names).find((k) => names[k].test(c)) || ''); const header = head.includes('front') || head.includes('back');
    const width = Math.max(0, ...rows.slice(0, 50).map((r) => r.length)); const cols = Array.from({ length: width }, (_, i) => (skip.includes(i) ? '' : header ? head[i] || '' : ['front', 'back', 'extra'][i - skip.filter((k) => k < i).length] || '')); if (header && !cols.includes('front')) { const i = cols.indexOf(''); if (i >= 0) cols[i] = 'front'; }
    return { header, cols };
  }
  const quote = (v) => (/[",\n;\t]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  /** A cell that starts like a formula gets a leading apostrophe, so a spreadsheet does not run it. */
  const cellOf = (v) => quote(/^[=+@\t]|^-(?=[^\d\s])/.test(v) ? `'${v}` : v);
  const csv = (cards) => `\ufefffront,back,extra\r\n${cards.map((c) => [c.front, c.back, c.extra].map((v) => cellOf(v || '')).join(',')).join('\r\n')}\r\n`;

  /** Study days in a row, up to today or yesterday, and the longest run ever. */
  function streaks(days, today) {
    const d = [...new Set(days)].sort((a, b) => b - a); if (!d.length) return { now: 0, best: 0 };
    let best = 1; let run = 1; let now = 0; for (let i = 1; i < d.length; i += 1) { run = d[i - 1] - d[i] === 1 ? run + 1 : 1; best = Math.max(best, run); }
    if (d[0] >= today - 1) { now = 1; while (d[now] === d[now - 1] - 1) now += 1; } return { now, best };
  }
  const span = (n) => (n < 30 ? `${n} day${n === 1 ? '' : 's'}` : n < 365 ? `${(n / 30.4).toFixed(n < 91 ? 1 : 0).replace(/\.0$/, '')} months` : `${(n / 365).toFixed(1).replace(/\.0$/, '')} years`);

  const api = { NEW, LEARNING, REVIEW, dayOf, dateOf, fresh, sm2, review, queueFor, isCloze, runs, plain, table, guess, csv, streaks, span };
  if (typeof module !== 'undefined') module.exports = api; else root.Forge = api;
})(typeof self !== 'undefined' ? self : this);
