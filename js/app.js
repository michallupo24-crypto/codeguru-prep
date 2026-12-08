/* ניתוב, עמודים, שיעורים, בחנים, אתגרים */
(function () {
'use strict';
const KEY = 'cgx-v1';
let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { st = {}; }
st.done = st.done || {}; st.quiz = st.quiz || {}; st.ch = st.ch || {}; st.chSrc = st.chSrc || {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
const main = document.getElementById('main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/«(.+?)»/g, '<code>$1</code>').replace(/\[\[([^|\]]+)\|(#[\w-]+)\]\]/g, '<a href="$2">$1</a>');
/* מיזוג ההרחבות והשיעורים החדשים */
if (typeof REMOVED !== 'undefined') { for (let i = LESSONS.length - 1; i >= 0; i--) if (REMOVED.includes(LESSONS[i].id)) LESSONS.splice(i, 1); if (typeof NEW_LESSONS !== 'undefined') for (let i = NEW_LESSONS.length - 1; i >= 0; i--) if (REMOVED.includes(NEW_LESSONS[i].id)) NEW_LESSONS.splice(i, 1); }
if (typeof BASICS !== 'undefined') LESSONS.unshift(...BASICS);
if (typeof NEW_LESSONS !== 'undefined') NEW_LESSONS.forEach(n => { const i = LESSONS.findIndex(l => l.id === n.after); LESSONS.splice(i < 0 ? LESSONS.length : i + 1, 0, n); });
if (typeof EXT !== 'undefined') LESSONS.forEach(l => { const x = EXT[l.id]; if (!x) return; if (x.body) l.body = l.body.concat(x.body); if (x.quiz) l.quiz = (l.quiz || []).concat(x.quiz); });
if (typeof META !== 'undefined') LESSONS.forEach(l => { const m = META[l.id]; if (m) { l.t = m.t; l.learn = m.learn; } if (typeof ANA !== 'undefined' && ANA[l.id]) { const b = l.body.find(x => x[0] === 'ana'); if (b) b[1] = ANA[l.id]; } });
if (typeof GEN_LINKS !== 'undefined') LESSONS.forEach(l => { const g = GEN_LINKS[l.id]; if (g) l.body = l.body.concat([['gen', g[0], g[1]]]); });
const byId = {}; LESSONS.forEach(l => { byId[l.id] = l; });
const ORDER = LEVELS.flatMap(L => LESSONS.filter(l => l.lvl === L.id));
const LV = id => LEVELS.find(L => L.id === id) || LEVELS[0];
const LTAG = L => L.tag || `רמה ${L.id}`;
let cleanup = null, pendingArena = null;

function hl(src) {
  return src.split('\n').map(line => {
    const i = line.indexOf(';'); const code = i < 0 ? line : line.slice(0, i), cm = i < 0 ? '' : line.slice(i);
    let h = esc(code).replace(/^(\s*)([A-Za-z_.][\w.]*:)/, '$1<span class="lb">$2</span>')
      .replace(/\b(0x[0-9a-fA-F]+|[0-9][0-9a-fA-F]*h|\d+)\b/g, '<span class="nu">$1</span>')
      .replace(/^(\s*(?:<span class="lb">[^<]*<\/span>)?\s*)(rep\s+)?([a-z]{2,6})\b/i, (m, a, r, k) => `${a}${r ? '<span class="kw">' + r + '</span>' : ''}<span class="kw">${k}</span>`);
    return h + (cm ? `<span class="cm">${esc(cm)}</span>` : '');
  }).join('\n');
}

/* ---------- בית ---------- */
function home() {
  const total = ORDER.length, done = ORDER.filter(l => st.done[l.id]).length;
  const next = ORDER.find(l => !st.done[l.id]) || ORDER[0];
  const nq = typeof QZ !== 'undefined' ? ORDER.reduce((n, l) => n + (QZ[l.id] || []).length, 0) : LESSONS.reduce((n, l) => n + (l.quiz || []).length, 0);
  main.innerHTML = `
  <section class="hero">
    <div class="hero-txt">
      <h1>לכתוב שורד באסמבלי, ולהישאר אחרונים בזירה</h1>
      <p class="lead">מסלול מסודר מאפס, עם המטבח מההכנה לגאמא: מה זה בייט, דרך המפציץ הראשון, ועד הצייד, הצוות והזומבים. ${total} שיעורים, ${nq} שאלות בדיקה, ${GEN.list.length} סוגי תרגול שמייצרים שאלות בלי הגבלה, ${CHALLENGES.length} אתגרים, וזירה אמיתית.</p>
      <div class="row"><a class="btn" href="#l-${next.id}">${done ? 'להמשיך' : 'להתחיל'}: ${esc(next.t)}</a><a class="btn ghost" href="#arena">לזירה</a></div>
      ${done ? `<p class="sm muted" style="margin-top:14px">הושלמו ${done} מתוך ${total} שיעורים.</p>` : ''}
    </div>
    <figure class="heroart"><div class="screen"><canvas width="256" height="256" id="hero-cv" aria-label="הדגמה חיה: שלושה שורדים בזירה"></canvas></div><figcaption><span class="sm muted">משחקון חי. כל נקודה היא בייט בזירה, בצבע של מי שכתב אליו אחרון.</span><span class="legend" id="hero-cap"></span></figcaption></figure>
  </section>
  <section class="band"><h2>המסלול</h2>
  <ol class="path">${LEVELS.map(L => { const ls = LESSONS.filter(l => l.lvl === L.id), d = ls.filter(l => st.done[l.id]).length;
    return `<li class="stop" style="--lc:${L.color}"><span class="dot">${L.dot ?? L.id}</span><div class="stop-body"><h3>${esc(L.name)} <small>${esc(L.sub)}</small></h3><p class="sm muted">${d ? `${d} מתוך ${ls.length} הושלמו` : `${ls.length} שיעורים`}</p>
    <ul class="lls">${ls.map(l => `<li><a href="#l-${l.id}" class="${st.done[l.id] ? 'done' : ''}"><span class="ck" aria-label="${st.done[l.id] ? 'הושלם' : 'לא הושלם'}">${st.done[l.id] ? '✓' : ''}</span><span><b>${esc(l.t)}</b><small>${esc(l.goal)}, ${l.min} דק׳</small></span></a></li>`).join('')}</ul></div></li>`; }).join('')}</ol></section>`;
  cleanup = ARENA.demo(document.getElementById('hero-cv'), ['farcall', 'repbomb', 'back', 'mover'], document.getElementById('hero-cap'));
}

/* ---------- בלוקים ---------- */
function matrix() {
  if (typeof MATRIX === 'undefined') return '';
  const ids = MATRIX.ids, M = MATRIX.m, n = MATRIX.games;
  const cell = v => { const r = v / n; const hue = r >= .6 ? 'w' : r <= .4 ? 'l' : 'd'; return `<td class="mx ${hue}">${v}</td>`; };
  return `<div class="scroll"><table class="mxt"><caption class="sm muted">שורה מול עמודה: הנקודות של השורה מתוך ${n}. ירוק = ניצחון, אדום = הפסד, אפור = תיקו בערך.</caption>
  <tr><th></th>${ids.map(b => `<th dir="ltr">${b}</th>`).join('')}</tr>
  ${ids.map(a => `<tr><th dir="ltr">${a}</th>${ids.map(b => a === b ? '<td class="mx x">—</td>' : cell(M[a][b])).join('')}</tr>`).join('')}</table></div>`;
}
function block(b, L) {
  const [t, a, o] = b;
  switch (t) {
    case 'p': return `<p>${fmt(a)}</p>`;
    case 'h': return `<h3>${fmt(a)}</h3>`;
    case 'tip': return `<div class="blk tip"><b>טיפ</b>${fmt(a)}</div>`;
    case 'ana': return `<div class="blk ana"><b>במטבח</b>${fmt(a)}</div>`;
    case 'warn': return `<div class="blk warn"><b>זהירות</b>${fmt(a)}</div>`;
    case 'list': return `<ul class="list">${a.map(x => `<li>${fmt(x)}</li>`).join('')}</ul>`;
    case 'table': return `<div class="scroll"><table class="stack"><thead><tr>${a[0].map(h => `<th>${fmt(h)}</th>`).join('')}</tr></thead><tbody>${a.slice(1).map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(a[0][i])}">${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    case 'matrix': return matrix();
    case 'ex': return `<div class="blk ex"><b>תרגיל</b><div class="exq">${fmt(a.split('\n')[0])}${a.includes('\n') ? `<pre class="exc"><code>${hl(a.split('\n').slice(1).join('\n'))}</code></pre>` : ''}</div><details><summary>להציג פתרון</summary><p>${fmt(o)}</p>${b[3] ? `<pre class="exc"><code>${hl(b[3])}</code></pre>` : ''}</details></div>`;
    case 'code': { const opt = o || {}; const src = a || (opt.run && ARENA.LIB[opt.run] ? ARENA.LIB[opt.run].src : ''); return `<div class="codebox"><pre><code>${hl(src.replace(/^\n+|\s+$/g, ''))}</code></pre><div class="cbar"><span class="note">${opt.note ? fmt(opt.note) : ''}</span><button type="button" data-copy>העתקה</button>${opt.run ? `<button type="button" class="go" data-run="${opt.run}">להריץ בזירה</button>` : ''}</div></div>`; }
    case 'img': return `<figure class="ill"><img src="img/${esc(a)}" alt="${esc(o || '')}" loading="lazy" decoding="async">${o ? `<figcaption>${fmt(o)}</figcaption>` : ''}</figure>`;
    case 'fig': return `<figure class="figbox">${G_FIGS(a, o)}${b[3] ? `<figcaption>${fmt(b[3])}</figcaption>` : ''}</figure>`;
    case 'map': return `<div class="amap"><b>מה מייצג מה</b><table>${a.map((r, i) => i ? `<tr><td>${fmt(r[0])}</td><td aria-hidden="true">←</td><td>${fmt(r[1])}</td></tr>` : `<tr class="mh"><th>${fmt(r[0])}</th><th></th><th>${fmt(r[1])}</th></tr>`).join('')}</table></div>`;
    case 'gen': return `<div class="genbox" data-gen="${esc(a.join(','))}"><div class="genhead"><b>${esc(o || 'תרגול')}</b><span class="sm muted">שאלות בלי הגבלה. כל תשובה מחושבת במנוע.</span></div><div class="genq"></div></div>`;
    default: return '';
  }
}
const G_FIGS = (k, o) => (window.FIGS ? FIGS.get(k, o || {}) : '');

/* ---------- מחולל שאלות ---------- */
function genWidget(host, ids, opts = {}) {
  const pool = GEN.list.filter(g => ids.includes(g.id)); if (!pool.length) return;
  const qEl = host.querySelector('.genq'); let streak = 0, right = 0, total = 0;
  const next = () => {
    const g = pool[Math.random() * pool.length | 0]; let q; try { q = GEN.make(g); } catch (e) { qEl.innerHTML = '<p class="muted">שגיאה ביצירת שאלה. לנסות שוב.</p>'; return; }
    let opts2 = null; if (q.k === 'mc') { opts2 = shuffle(q.o.map((t, j) => [t, j === q.a])); } if (q.k === 'tf') opts2 = [['נכון', q.a === true], ['לא נכון', q.a === false]];
    qEl.innerHTML = `<p class="gtag sm">${esc(q.name)}</p><p class="gq">${fmt(q.q)}</p>${q.code ? `<pre class="gcode"><code>${hl(q.code)}</code></pre>` : ''}
      ${opts2 ? `<div class="qopts">${opts2.map(([t], j) => `<button type="button" data-j="${j}">${fmt(t)}</button>`).join('')}</div>` : `<div class="row"><input class="qin" aria-label="תשובה" dir="ltr" autocomplete="off"><button class="btn sm" type="button" data-chk>בדיקה</button></div>`}
      <div class="gres" aria-live="polite"></div><div class="row gnav"><button class="btn ghost sm" type="button" data-show>להציג תשובה</button><button class="btn sm" type="button" data-next>שאלה הבאה</button><span class="sm muted gscore">${total ? `${right} מתוך ${total}, ברצף ${streak}` : ''}</span></div>`;
    let answered = false;
    const explain = ok => { const r = qEl.querySelector('.gres'); const ans = q.k === 'fill' ? q.a[0].toUpperCase() : q.k === 'tf' ? (q.a ? 'נכון' : 'לא נכון') : q.o[q.a];
      r.innerHTML = `<div class="gfb ${ok === true ? 'ok' : ok === false ? 'bad' : ''}"><b>${ok === true ? 'נכון.' : ok === false ? `לא בדיוק. התשובה: ${esc(ans)}` : `התשובה: ${esc(ans)}`}</b>${q.ex.map(x => `<p>${fmt(x)}</p>`).join('')}
        ${q.trace ? `<details ${ok === false ? 'open' : ''}><summary>מעקב שורה-שורה (מהמנוע)</summary><div class="scroll"><table class="trace"><tr><th>פקודה</th><th>מה השתנה</th><th>דגלים</th></tr>${q.trace.rows.map(r2 => `<tr><td dir="ltr"><code>${esc(r2[0])}</code></td><td dir="ltr">${esc(r2[1])}</td><td dir="ltr" class="sm">${esc(r2[2])}</td></tr>`).join('')}</table></div></details>` : ''}</div>`; };
    const grade = ok => { if (answered) return; answered = true; total++; if (ok) { right++; streak++; } else streak = 0; const k = 'g:' + q.gen; st.gen = st.gen || {}; const s2 = st.gen[k] = st.gen[k] || [0, 0]; s2[1]++; if (ok) s2[0]++; save(); explain(ok); qEl.querySelector('.gscore').textContent = `${right} מתוך ${total}, ברצף ${streak}`; };
    if (opts2) qEl.querySelectorAll('.qopts button').forEach(b => b.onclick = () => { const ok = opts2[+b.dataset.j][1]; b.classList.add(ok ? 'ok' : 'bad'); if (!answered) { qEl.querySelectorAll('.qopts button').forEach((x, j) => { if (opts2[j][1]) x.classList.add('ok'); x.disabled = true; }); grade(ok); } });
    else { const inp = qEl.querySelector('.qin'); const go = () => { const v = norm(inp.value); if (!v) return; const ok = q.chk ? q.chk(inp.value) : q.a.map(x => norm(x)).includes(v); inp.disabled = true; qEl.querySelector('[data-chk]').disabled = true; grade(ok); }; qEl.querySelector('[data-chk]').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); }; }
    qEl.querySelector('[data-show]').onclick = () => { if (!answered) { answered = true; total++; streak = 0; } explain(null); qEl.querySelectorAll('.qopts button, .qin, [data-chk]').forEach(x => x.disabled = true); };
    qEl.querySelector('[data-next]').onclick = next;
  };
  next();
}
function wireGen(root) { root.querySelectorAll('.genbox').forEach(h => genWidget(h, h.dataset.gen.split(','))); }


/* ---------- מושגים לחיצים ---------- */
const TERMIDX = (() => { if (typeof TERMS === 'undefined') return []; const out = [];
  TERMS.forEach((t, i) => [t[0], ...t[1]].forEach(w => out.push({ w, i }))); out.sort((a, b) => b.w.length - a.w.length);
  const H = '֐-׿', rx = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  out.forEach(o => { o.re = new RegExp(`(^|[^${H}A-Za-z0-9])((?:[והבכלמש]{1,3}-?)?)(${rx(o.w)})(?=$|[^${H}A-Za-z0-9])`, /[A-Za-z]/.test(o.w) ? 'i' : ''); o.lw = o.w.toLowerCase(); });
  return out; })();
function termify(root, used = new Set()) {
  if (!root || !TERMIDX.length) return used;
  root.querySelectorAll('code').forEach(c => { if (c.closest('pre, .term, button, a')) return; const t = c.textContent.trim().toLowerCase(); const m = TERMIDX.find(o => o.lw === t); if (m && !used.has(m.i)) { used.add(m.i); c.classList.add('termc'); c.dataset.term = m.i; c.tabIndex = 0; c.setAttribute('role', 'button'); } });
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('pre, code, a, button, textarea, input, svg, h1, .term, .qfb, .gres, figcaption') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  for (let node of nodes) {
    let guard = 0;
    while (node && guard++ < 20) { const txt = node.nodeValue; let best = null;
      for (const o of TERMIDX) { if (used.has(o.i)) continue; const m = o.re.exec(txt); if (m) { const at = m.index + m[1].length + m[2].length; if (!best || at < best.at) best = { at, len: m[3].length, o }; } }
      if (!best) break; used.add(best.o.i);
      const mid = node.splitText(best.at), rest = mid.splitText(best.len);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'term'; b.dataset.term = best.o.i; b.textContent = mid.nodeValue; mid.replaceWith(b); node = rest; }
  }
  return used;
}
function termPop(el) {
  document.querySelectorAll('.termpop').forEach(x => x.remove()); const t = TERMS[+el.dataset.term]; if (!t) return;
  const L = location.hash === '#l-' + t[3] ? null : byId[t[3]]; const p = document.createElement('div'); p.className = 'termpop'; p.setAttribute('role', 'dialog');
  p.innerHTML = `<b>${esc(t[0])}</b><p>${fmt(t[2])}</p>${L ? `<a href="#l-${L.id}">נלמד בשיעור: ${esc(L.t)}</a>` : ''}<button type="button" class="tpx" aria-label="סגירה">×</button>`;
  document.body.appendChild(p); const r = el.getBoundingClientRect(); const w = Math.min(340, innerWidth - 24);
  p.style.width = w + 'px'; p.style.top = (scrollY + r.bottom + 8) + 'px'; p.style.left = Math.max(12, Math.min(innerWidth - w - 12, scrollX + r.left + r.width / 2 - w / 2)) + 'px';
  p.querySelector('.tpx').onclick = () => p.remove(); p.querySelector('a')?.addEventListener('click', () => p.remove());
}
document.addEventListener('click', e => { const t = e.target.closest('.term, .termc'); if (t) { e.preventDefault(); termPop(t); return; } if (!e.target.closest('.termpop')) document.querySelectorAll('.termpop').forEach(x => x.remove()); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.termpop').forEach(x => x.remove()); if (e.key === 'Enter' && e.target.classList?.contains('termc')) termPop(e.target); });

/* ---------- בוחן ---------- */
const norm = s => String(s).trim().toLowerCase().replace(/[\u200e\u200f]/g, '').replace(/\s*,\s*/g, ',').replace(/\s+/g, ' ').replace(/^0+(?=[0-9a-f])/, '').replace(/h$/, '');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function quiz(L, host) {
  const Q = (typeof QZ !== 'undefined' && QZ[L.id]) || L.quiz || []; if (!Q.length) return;
  const res = new Array(Q.length).fill(null);
  host.innerHTML = `<h2>שאלות בדיקה: ${Q.length}</h2><p class="sm muted">אין כאן אפשרויות לבחור מהן. כותבים תשובה: מספר, קוד שנבדק במנוע, או הסבר במילים שמשווים לתשובת מודל.</p>${Q.map((q, i) => `<div class="qitem" data-i="${i}"><div class="qq"><span class="qk">${{ fill: 'חישוב', code: 'כתיבת קוד', open: 'הסבר' }[q.k] || ''}</span> ${i + 1}. ${fmt(q.q)}</div>${q.code ? `<pre class="gcode"><code>${hl(q.code)}</code></pre>` : ''}<div class="qa"></div><div class="qfb" aria-live="polite"></div></div>`).join('')}<div class="qsum"><span id="qscore"></span><button class="btn sm ghost" id="qreset">להתחיל מחדש</button></div>`;
  const upd = () => { const ok = res.filter(x => x === true).length; host.querySelector('#qscore').textContent = `${ok} מתוך ${Q.length}`;
    if (ok === Q.length && byId[L.id]) { st.quiz[L.id] = true; if (!st.done[L.id]) { st.done[L.id] = true; markDone(); } save(); host.querySelector('#qscore').textContent += '. השיעור הושלם ✓'; } };
  Q.forEach((q, i) => {
    const el = host.querySelector(`.qitem[data-i="${i}"]`), A = el.querySelector('.qa'), F = el.querySelector('.qfb');
    const show = (cls, html) => { F.className = 'qfb ' + cls; F.innerHTML = html; };
    const expl = () => q.e ? `<p>${fmt(q.e)}</p>` : '';
    if (q.k === 'fill') {
      let tries = 0;
      A.innerHTML = `<div class="row"><input class="qin" aria-label="תשובה" dir="ltr" autocomplete="off"><button class="btn sm" type="button" data-c>בדיקה</button><button class="btn ghost sm" type="button" data-s hidden>להציג פתרון</button></div>`;
      const inp = A.querySelector('input'), sb = A.querySelector('[data-s]');
      const go = () => { const v = norm(inp.value); if (!v) return; tries++; const ok = q.chk ? q.chk(inp.value) : q.a.map(x => norm(x)).includes(v);
        if (ok) { res[i] = true; inp.disabled = true; A.querySelector('[data-c]').disabled = true; sb.hidden = true; show('ok', `<b>נכון.</b>${expl()}`); }
        else { if (res[i] === null) res[i] = false; show('bad', `<b>עוד לא.</b> ${tries >= 2 ? 'אפשר לנסות שוב או להציג פתרון.' : 'כדאי לבדוק שוב את החישוב.'}`); if (tries >= 2) sb.hidden = false; } upd(); };
      A.querySelector('[data-c]').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
      sb.onclick = () => { show('', `<b>התשובה: ${esc(q.a[0].toUpperCase())}</b>${expl()}`); inp.disabled = true; A.querySelector('[data-c]').disabled = true; sb.hidden = true; };
    } else if (q.k === 'code') {
      let tries = 0;
      A.innerHTML = `<textarea class="qcode" dir="ltr" spellcheck="false" rows="${Math.max(4, (q.start || '').split('\n').length + 2)}" aria-label="הקוד שלכם">${esc(q.start || '')}</textarea><div class="row"><button class="btn sm" type="button" data-c>להריץ ולבדוק</button><button class="btn ghost sm" type="button" data-s hidden>להציג פתרון</button></div>`;
      const ta = A.querySelector('textarea'), sb = A.querySelector('[data-s]');
      A.querySelector('[data-c]').onclick = () => { tries++; const r = GEN.check(ta.value, q.spec || {});
        if (r.ok) { res[i] = true; show('ok', `<b>עובד.</b> ${esc(r.msg)} (${r.bytes} בייטים, ${r.steps} פקודות)${expl()}`); sb.hidden = true; }
        else { if (res[i] === null) res[i] = false; show('bad', `<b>עוד לא.</b> ${esc(r.msg)}`); if (tries >= 2 && q.sol) sb.hidden = false; } upd(); };
      sb.onclick = () => { show('', `<b>פתרון אפשרי:</b><pre class="gcode"><code>${hl(q.sol)}</code></pre>${expl()}`); sb.hidden = true; };
    } else {
      const ans = q.ans || (q.o ? q.o[q.a] : q.k === 'tf' ? (q.a ? 'נכון.' : 'לא נכון.') : '');
      const pts = q.pts || [];
      A.innerHTML = `<textarea class="qopen" rows="3" aria-label="התשובה שלכם במילים" placeholder="לכתוב את התשובה במילים שלכם"></textarea><div class="row"><button class="btn sm" type="button" data-c disabled>להשוות לתשובת המודל</button></div>`;
      const ta = A.querySelector('textarea'), cb = A.querySelector('[data-c]');
      ta.oninput = () => { cb.disabled = ta.value.trim().length < 12; };
      cb.onclick = () => { ta.readOnly = true; cb.disabled = true;
        show('', `<b>תשובת מודל:</b><p>${fmt(ans)}</p>${pts.length ? `<p class="sm"><b>מה צריך להופיע בתשובה טובה? לסמן מה היה אצלכם:</b></p><ul class="pts">${pts.map((p, j) => `<li><label><input type="checkbox" data-p="${j}"> ${fmt(p)}</label></li>`).join('')}</ul><div class="row"><button class="btn sm" type="button" data-done>סימנתי</button></div>` : ''}${expl()}`);
        const dn = F.querySelector('[data-done]');
        if (!pts.length) { res[i] = true; upd(); return; }
        dn.onclick = () => { const all = [...F.querySelectorAll('[data-p]')].every(x => x.checked); res[i] = all; dn.disabled = true; F.querySelectorAll('[data-p]').forEach(x => x.disabled = true);
          F.insertAdjacentHTML('beforeend', `<p class="${all ? 'okt' : 'badt'}"><b>${all ? 'מצוין: כל הנקודות.' : 'חסרה נקודה. כדאי לקרוא שוב את החלק הזה בשיעור, ולנסות שוב בהמשך.'}</b></p>`); upd(); };
      };
    }
  });
  host.querySelector('#qreset').onclick = () => quiz(L, host);
  upd();
}
function markDone() { }

/* ---------- שיעור ---------- */
function lesson(id) {
  const L = byId[id]; if (!L) return notFound();
  const lv = LV(L.lvl), k = ORDER.indexOf(L), prev = ORDER[k - 1], next = ORDER[k + 1];
  main.innerHTML = `<article style="--lc:${lv.color}"><header class="lhead"><p class="kick"><span class="lvchip">${esc(lv.tag ? lv.tag : `רמה ${lv.id}: ${lv.name}`)}</span></p><h1>${esc(L.t)}</h1>${L.learn ? `<div class="learn"><b>מה תדעו בסוף השיעור</b><ul>${L.learn.map(x => `<li>${fmt(x)}</li>`).join('')}</ul></div>` : `<p class="meta">המטרה: ${esc(L.goal)}.</p>`}<p class="meta">בערך ${L.min} דקות.</p></header>
  <div class="lbody">${L.body.map(b => block(b, L)).join('')}</div>
  ${L.arena ? `<p><button class="btn ghost" data-arena="${L.arena.join(',')}">לפתוח את הזירה עם ${L.arena.map(x => `<span dir="ltr">${x}</span>`).join(' ו-')}</button></p>` : ''}
  <section class="quiz" id="quiz"></section>
  <div class="row" style="margin-top:14px"><button class="btn ${st.done[L.id] ? 'ghost' : ''}" id="done">${st.done[L.id] ? 'הושלם ✓ (לבטל)' : 'לסמן כהושלם'}</button></div>
  <nav class="pager">${prev ? `<a class="btn ghost" href="#l-${prev.id}">→ ${esc(prev.t)}</a>` : '<span></span>'}${next ? `<a class="btn" href="#l-${next.id}">${esc(next.t)} ←</a>` : `<a class="btn" href="#challenges">לאתגרים ←</a>`}</nav></article>`;
  quiz(L, main.querySelector('#quiz')); wireGen(main);
  { const used = termify(main.querySelector('.lhead')); termify(main.querySelector('.lbody'), used); main.querySelectorAll('#quiz .qq').forEach(q => termify(q, new Set())); }
  const d = main.querySelector('#done'); d.onclick = () => { st.done[L.id] = !st.done[L.id]; save(); d.textContent = st.done[L.id] ? 'הושלם ✓ (לבטל)' : 'לסמן כהושלם'; d.classList.toggle('ghost', !!st.done[L.id]); };
  main.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { const t = b.closest('.codebox').querySelector('pre').innerText;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { b.textContent = 'הועתק ✓'; }, () => { b.textContent = 'לסמן ולהעתיק ידנית'; }); setTimeout(() => b.textContent = 'העתקה', 1600); });
  main.querySelectorAll('[data-run]').forEach(b => b.onclick = () => { const id = b.dataset.run; const vs = (L.arena || ['still']).filter(x => x !== id); pendingArena = { code: ARENA.LIB[id].src, sel: vs.length ? vs : ['still'], useMe: true }; location.hash = '#arena'; });
  main.querySelectorAll('[data-arena]').forEach(b => b.onclick = () => { pendingArena = { sel: b.dataset.arena.split(','), useMe: false }; location.hash = '#arena'; });
  window.scrollTo(0, 0);
}

/* ---------- זירה ---------- */
function arena() {
  const o = pendingArena || {}; pendingArena = null;
  main.innerHTML = `<header class="phead"><h1>הזירה</h1><p class="muted">כותבים שורד, בוחרים יריבים, ומריצים. כל ריבוע בלוח הוא בייט אחד. ריבועים כהים בצבע של שורד הם 0CCh שהוא כתב. הצלב הצהוב מסמן איפה כל שורד מריץ עכשיו. השורד שלי מופיע בלבן. לחיצה על שורד ברשימה מציגה אותו בדיבאגר.</p></header><div id="arena"></div>`;
  cleanup = ARENA.mount(main.querySelector('#arena'), st, Object.assign({ onSave: save }, o));
}

/* ---------- אתגרים ---------- */
function challenges() {
  main.innerHTML = `<header class="phead"><h1>אתגרים</h1><p class="muted">כל אתגר נבדק כמו בתחרות: הרבה משחקונים עם טעינה אקראית, וניקוד. כותבים קוד, לוחצים "בדיקה", ומקבלים תוצאה. לכל אתגר נשמר הקוד האחרון.</p></header>
  <div class="chs">${CHALLENGES.map(c => { const lv = LV(c.lvl), r = st.ch[c.id];
    return `<article class="ch" style="--lc:${lv.color}" id="ch-${c.id}"><header><span class="lvchip">${esc(LTAG(lv))}</span><h2>${esc(c.t)}</h2>${r ? `<span class="badge ${r.ok ? 'ok' : ''}">${r.ok ? '✓ עבר' : 'הכי טוב: ' + r.score}</span>` : ''}</header>
    <p>${fmt(c.d)}</p><p class="sm muted">יריבים: ${c.opp.map(x => `<code>${x}</code>`).join(' ')}. ${c.games} משחקונים, יעד ${c.need} נקודות${c.maxSize ? ', עד ' + c.maxSize + ' בייטים' : ''}.</p>
    <details><summary>לכתוב ולבדוק</summary><textarea class="chsrc" wrap="off" dir="ltr" spellcheck="false" rows="12" aria-label="קוד לאתגר">${esc(st.chSrc[c.id] || '; השורד שלי\n')}</textarea>
    <div class="row"><button class="btn sm" data-check="${c.id}">בדיקה</button><button class="btn sm ghost" data-toarena="${c.id}">לפתוח בזירה</button><span class="prog sm muted"></span></div><div class="chres" aria-live="polite"></div></details></article>`; }).join('')}</div>`;
  main.querySelectorAll('.ch').forEach(el => { const c = CHALLENGES.find(x => 'ch-' + x.id === el.id); const ta = el.querySelector('textarea');
    ta.oninput = () => { st.chSrc[c.id] = ta.value; save(); };
    ta.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end'); } };
    el.querySelector('[data-toarena]').onclick = () => { pendingArena = { code: ta.value, sel: c.opp, useMe: true }; location.hash = '#arena'; };
    el.querySelector('[data-check]').onclick = async e => { const b = e.target; b.disabled = true; const pr = el.querySelector('.prog'), out = el.querySelector('.chres'); out.innerHTML = '';
      const r = await ARENA.check(c, ta.value, (g, t) => { pr.textContent = `משחקון ${g}/${t}`; });
      b.disabled = false; pr.textContent = '';
      const dz = r.deaths ? Object.entries(r.deaths).map(([k, v]) => `${esc(k)} ×${v}`).join(', ') : '';
      out.innerHTML = `<p class="${r.ok ? 'okc' : 'badc'}"><b>${r.ok ? 'עבר! ' : 'עוד לא. '}</b>${esc(r.msg)}</p>${dz ? `<p class="sm muted">פסילות של השורד: ${dz}</p>` : ''}`;
      if (r.score !== undefined) { const p = st.ch[c.id]; if (!p || r.ok || r.score > p.score) st.ch[c.id] = { ok: r.ok || !!(p && p.ok), score: Math.max(r.score, p ? p.score : 0) }; save(); } };
  });
}

/* ---------- תרגול ---------- */
function drill() {
  const all = LESSONS.flatMap(l => (((typeof QZ !== 'undefined' && QZ[l.id]) || l.quiz) || []).map(q => Object.assign({ lvl: l.lvl, from: l.t }, q)));
  const sel = new Set(st.drillLv || LEVELS.map(L => L.id));
  const gs = st.gen || {}; const stat = id => { const v = gs['g:' + id]; return v ? `${v[0]}/${v[1]}` : ''; };
  main.innerHTML = `<header class="phead"><h1>תרגול</h1><p class="muted">שני סוגי תרגול: מחולל שאלות בלי הגבלה, שבו כל שאלה חדשה והתשובה מחושבת בהרצה במנוע, ומאגר השאלות של השיעורים.</p></header>
  <section class="band" id="gensec"><h2>מחולל שאלות</h2><p class="muted">בוחרים נושא. כל שאלה נבנית באקראי, ואחרי התשובה מקבלים הסבר, ולפעמים גם מעקב שורה-שורה מהמנוע.</p>
  <div class="gencats">${GEN.cats.map(([c, n]) => `<div class="gencat"><h3>${esc(n)}</h3><div class="chips">${GEN.list.filter(g => g.cat === c).map(g => `<button type="button" class="chip gchip" data-g="${g.id}"><span>${esc(g.name)}</span>${stat(g.id) ? `<small class="muted"> ${stat(g.id)}</small>` : ''}</button>`).join('')}<button type="button" class="chip gchip all" data-g="${GEN.list.filter(g => g.cat === c).map(g => g.id).join(',')}"><span>הכל בנושא</span></button></div></div>`).join('')}</div>
  <div class="row"><button class="btn" type="button" data-g="${GEN.list.map(g => g.id).join(',')}">ערבוב מכל הנושאים</button></div>
  <div id="genhost"></div></section>
  <section class="band"><h2>מאגר השאלות של השיעורים</h2><p class="muted">שאלות מעורבבות מכל השיעורים. בוחרים רמות וכמות, ומקבלים סט חדש בכל פעם. יש ${all.length} שאלות במאגר.</p></section>
  <div class="drillbar"><div class="chips">${LEVELS.map(L => `<label class="chip" style="--lc:${L.color}"><input type="checkbox" value="${L.id}" ${sel.has(L.id) ? 'checked' : ''}><span>${esc(L.tag ? L.tag : `רמה ${L.id}: ${L.name}`)}</span></label>`).join('')}</div>
  <div class="row"><select id="dn" aria-label="כמה שאלות">${[10, 20, 40].map(n => `<option value="${n}">${n} שאלות</option>`).join('')}</select><button class="btn" id="dgo">סט חדש</button><button class="btn ghost" id="dexam">מבחן מסכם: 30 שאלות מכל הרמות</button></div></div>
  <section class="quiz" id="dq"><p class="muted">לבחור רמות ולהתחיל.</p></section>`;
  main.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const ids = b.dataset.g.split(','); main.querySelectorAll('[data-g]').forEach(x => x.removeAttribute('aria-pressed')); b.setAttribute('aria-pressed', 'true'); const h = main.querySelector('#genhost'); h.innerHTML = `<div class="genbox"><div class="genhead"><b>${esc(b.textContent.trim())}</b></div><div class="genq"></div></div>`; genWidget(h.firstChild, ids); h.scrollIntoView({ block: 'nearest' }); });
  main.querySelectorAll('.chip input').forEach(c => c.onchange = () => { c.checked ? sel.add(+c.value) : sel.delete(+c.value); st.drillLv = [...sel]; save(); });
  const run = (pool, n, title) => { const qs = shuffle(pool).slice(0, n); const host = main.querySelector('#dq');
    if (!qs.length) { host.innerHTML = '<p>לבחור לפחות רמה אחת.</p>'; return; }
    quiz({ id: 'drill', quiz: qs }, host); host.querySelector('h2').textContent = title + `: ${qs.length} שאלות`;
    host.querySelectorAll('.qitem').forEach((el, i) => { el.querySelector('.qq').insertAdjacentHTML('beforeend', `<small class="from">מתוך: ${esc(qs[i].from)}</small>`); });
    host.scrollIntoView({ block: 'start' }); };
  main.querySelector('#dgo').onclick = () => run(all.filter(q => sel.has(q.lvl)), +main.querySelector('#dn').value, 'סט תרגול');
  main.querySelector('#dexam').onclick = () => { const per = {}; LEVELS.forEach(L => per[L.id] = shuffle(all.filter(q => q.lvl === L.id)).slice(0, 5)); run(Object.values(per).flat(), 30, 'מבחן מסכם'); };
}

/* ---------- עזר ---------- */
function ref() {
  main.innerHTML = `<header class="phead"><h1>קידודים וחוקים</h1><p class="muted">דף לשמור פתוח בזמן כתיבה. הקידודים הם בהקסה.</p></header>
  <section class="band"><h2>החוקים בקצרה</h2><dl class="rules">${RULES.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${fmt(v)}</dd></div>`).join('')}</dl></section>
  <section class="band"><h2>מה כתוב, ומה המנוע עושה באמת</h2><p class="muted">בדקנו את קוד המקור של המנוע הרשמי (corewars8086) והרצנו אותו. כשהמסמכים והמנוע לא מסכימים, השורד שלכם יתנהג לפי המנוע.</p><div class="scroll"><table class="stack"><thead><tr><th>נושא</th><th>במסמכים</th><th>במנוע</th></tr></thead><tbody>${DIFFS.map(r => `<tr><td data-l="נושא"><b>${fmt(r[0])}</b></td><td data-l="במסמכים">${fmt(r[1])}</td><td data-l="במנוע">${fmt(r[2])}</td></tr>`).join('')}</tbody></table></div></section>
  <section class="band"><h2>טבלת קידודים</h2><div class="scroll"><table class="stack op"><thead><tr><th>פקודה</th><th>בייטים</th><th>אורך</th><th>הערה</th></tr></thead><tbody>${OPCODES.map(r => `<tr><td data-l="פקודה"><code>${esc(r[0])}</code></td><td data-l="בייטים"><code>${esc(r[1])}</code></td><td data-l="אורך">${r[2]}</td><td data-l="הערה">${fmt(r[3])}</td></tr>`).join('')}</tbody></table></div></section>
  <section class="band"><h2>מקורות רשמיים</h2><ul class="links">${LINKS.map(([t, u, d]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a><span class="sm muted">${esc(d)}</span></li>`).join('')}</ul></section>`;
}
function plan() {
  main.innerHTML = `<header class="phead"><h1>תוכנית הכנה: 6 שבועות</h1><p class="muted">אפשר לדחוס או למתוח. העיקר: כל שבוע מסתיים בקוד שרץ.</p></header>
  <ol class="plan">${PLAN.map(([w, t, d], i) => `<li style="--lc:var(--l${i})"><span class="wk">${esc(w)}</span><div><h3>${esc(t)}</h3><p>${fmt(d)}</p></div></li>`).join('')}</ol>
  <section class="band"><h2>יום התחרות</h2><ul class="list">
    <li>בכל שנה אחד השורדים ננעל אחרי השלב הראשון (ב-2022 שורד 1, ב-2023 שורד 2). השורד שננעל צריך להיות <b>יציב</b> ולא מתוחכם. <a href="#info">החוקים לפי שנה</a>.</li>
    <li>לפני כל הגשה: להריץ במנוע הרשמי, עם שמות הקבצים הנכונים (שם1, שם2).</li>
    <li>ביום התחרות הזמן קצר. כדאי להחזיק מוכנים 2–3 שלדים קצרים (אתגר 8).</li>
    <li>אם יש חתימת nop: הבייט הראשון חייב להיות 90h, ועוד אחד בכל מרווח שהוכרז.</li>
    <li>לוחות זמנים ואחוזים משתנים בין שנים. בודקים בפורום הרשמי.</li></ul></section>`;
}
function gloss() {
  if (typeof TERMS === 'undefined') { main.innerHTML = `<header class="phead"><h1>מילון</h1></header><dl class="rules">${GLOSS.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${fmt(v)}</dd></div>`).join('')}</dl>`; return; }
  const groups = LEVELS.map(Lv => ({ Lv, items: TERMS.filter(t => (byId[t[3]] || {}).lvl === Lv.id) })).filter(g => g.items.length);
  main.innerHTML = `<header class="phead"><h1>מילון מושגים</h1><p class="muted">${TERMS.length} מושגים, לפי השלב שבו לומדים אותם. בכל שיעור אפשר ללחוץ על מושג מסומן בקו מנוקד ולקבל את ההגדרה שלו.</p>
  <label class="gsearch">חיפוש <input type="search" id="gq" placeholder="למשל: דגל, stosw, מקטע"></label></header>
  ${groups.map(g => `<section class="band"><h2>${esc(g.Lv.name)}</h2><dl class="rules">${g.items.map(t => `<div data-k="${esc([t[0], ...t[1]].join(' ').toLowerCase())}"><dt>${esc(t[0])}${t[1].length ? ` <span class="sm muted">(${esc(t[1].join(', '))})</span>` : ''}</dt><dd>${fmt(t[2])} <a class="sm" href="#l-${t[3]}">${esc(byId[t[3]].t)}</a></dd></div>`).join('')}</dl></section>`).join('')}`;
  const q = main.querySelector('#gq'); q.addEventListener('input', () => { const v = q.value.trim().toLowerCase(); main.querySelectorAll('[data-k]').forEach(d => d.hidden = v && !d.dataset.k.includes(v) && !d.textContent.toLowerCase().includes(v)); main.querySelectorAll('section.band').forEach(sec => sec.hidden = ![...sec.querySelectorAll('[data-k]')].some(d => !d.hidden)); });
}
function info() {
  const I = INFO, tbl = t => block(['table', t]), lst = a => block(['list', a]);
  const sec = [['now','מה המצב עכשיו'],['prep','קבצי ההכנה'],['day','יום התחרות'],['divs','מסלולים וגילאים'],['site','אתר ההגשות וחוקי הקבצים'],['rules','חוקים לפי שנה'],['takanon','תקנון'],['forum','מהפורום'],['engine','המנוע והכלים'],['guide','המדריך הרשמי'],['research','מחקר וכתיבה ציבורית'],['winners','זוכים'],['history','היסטוריה'],['links','קישורים']];
  main.innerHTML = `<header class="phead"><h1>מידע ציבורי על התחרות</h1><p class="muted">כל מה שמצאנו במקורות פתוחים: האתר הרשמי, אתר ההגשות, הפורום, מאגרי GitHub הרשמיים ופרסומים. ${esc(I.asof)}.</p>
  <nav class="toc" aria-label="בדף הזה">${sec.map(([i, t]) => `<a href="#info" data-jump="${i}">${t}</a>`).join('')}</nav></header>
  <section class="band" id="s-now"><h2>מה המצב עכשיו</h2>${I.status.map(b => block(b)).join('')}<h3>כמה זמן לפני התחרות מגיעה ההודעה</h3>${tbl(I.lead)}<p>${fmt(I.leadNote)}</p><h3>קודגורו אקסטרים 20 (2025)</h3>${tbl(I.timeline2025)}<p>${fmt(I.stages2025)}</p>${lst(I.facts2025)}<h3>מועדי תחרויות קודמות</h3><p class="muted">מההודעות הישנות שנשארו בקוד האתר. עד 2023 התחרות הייתה בפברואר–אפריל, ומ-2024 עברה לדצמבר.</p>${tbl(I.history2)}</section>
  <section class="band" id="s-prep"><h2>קבצי ההכנה הרשמיים</h2><p>${fmt(I.prep.intro)}</p>${tbl(I.prep.files)}<h3>סרטוני ההכשרה, לפי עונה</h3>${tbl(I.prep.videos)}<p>${fmt(I.prep.watch)}</p><h3>מה יש ב-PDF</h3><p>${fmt(I.prep.pdf)}</p><h3>שורדי level2</h3><p>${fmt(I.prep.level2)}</p></section>
  <section class="band" id="s-day"><h2>יום התחרות: מה ידוע</h2>${lst(I.day)}${block(['tip', 'המשמעות לאימון: לתרגל פירוק של שורדים מהארכיון מתוך הבינארי בלבד, עם שעון. שיעור [[e1: לקרוא שורד מבייטים|#l-e1]].'])}<h3>זומבים</h3><p>${fmt(I.zombies)}</p></section>
  <section class="band" id="s-divs"><h2>מסלולים וגילאים</h2>${tbl(I.divisions)}<p>צוות מגיש שני שורדים, ‏name1 ו-name2. הם מקבלים זיכרון משותף של 1024 בייטים, והנקודות שלהם מתחברות.</p></section>
  <section class="band" id="s-site"><h2>אתר ההגשות וחוקי הקבצים</h2><p class="muted">מתוך קוד המקור הפתוח של אתר ההגשות.</p>${lst(I.site)}<h3>מרווחי החתימה בפועל</h3><p>מדדנו בכל קובץ בארכיון באיזה מרווח מופיע 90h החל מהבייט הראשון. המרווח משתנה משלב לשלב, ולכן כדאי לכתוב שורד שקל להכניס בו nop בכל מרווח.</p>${tbl(I.sigTable)}</section>
  <section class="band" id="s-rules"><h2>חוקים לפי שנה</h2>${lst(I.rules)}${block(['warn', 'החוקים משתנים כל שנה, גם מה מותר לשנות בין שלבים. החוקים של השנה הם אלה שבהודעות הרשמיות.'])}</section>
  <section class="band" id="s-takanon"><h2>תקנון</h2><p class="muted">בתמצית, מתוך התקנון באתר הרשמי.</p>${lst(I.takanon)}${block(['tip', 'המשמעות לאימון: לומדים מהארכיון רעיונות וטכניקות, אבל כותבים את הקוד בעצמנו. שורדים שבאתר הזה נכתבו מאפס.'])}</section>
  <section class="band" id="s-forum"><h2>מהפורום</h2>${lst(I.forum)}</section>
  <section class="band" id="s-engine"><h2>המנוע והכלים</h2>${tbl(I.engine)}</section>
  <section class="band" id="s-guide"><h2>המדריך הרשמי: מה עדיין נכון</h2><p class="muted">המדריך באתר (עמודי "המדריך", "כתוב שורד", "טכניקות מתקדמות") וחוברת "גבהים" נכתבו לפני 2014. השווינו אותם לקוד המנוע 6.0.0.</p>${tbl(I.guide)}<p>${fmt(I.guideOk)}</p><p>${fmt(I.about)}</p></section>
  <section class="band" id="s-research"><h2>מחקר וכתיבה ציבורית</h2>${I.research.map(b => block(b)).join('')}</section>
  <section class="band" id="s-winners"><h2>זוכים</h2><p class="muted">ארבעת המקומות הראשונים, שמות קבוצות ובתי ספר. הרשימה המלאה מ-CGX1 באתר הרשמי. זוכי CGX20 עוד לא פורסמו שם.</p>${tbl(I.winners)}<p>${fmt(I.winnersAll)}</p><p>${fmt(I.schools)}</p><h3>מה מלמדת טבלת תוצאות מלאה</h3>${lst(I.cgx11)}<p>בגמר CGX19 ‏(2024), ‏R_JS ניצחו בין השאר בזכות חטיפה: ה-int 87h היחיד שלהם חיפש רצף בייטים של יריב והחליף אותו בקפיצה לקוד שלהם. הפירוק המלא בשיעור <a href="#l-x6">x6</a> ובמקרה הבוחן <a href="#l-e3">e3</a>.</p></section>
  <section class="band" id="s-history"><h2>היסטוריה</h2>${lst(I.history)}</section>
  <section class="band" id="s-links"><h2>קישורים</h2><ul class="links">${I.links.map(([t, u, d]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a><span class="sm muted">${esc(d)}</span></li>`).join('')}</ul><p class="sm muted">${esc(I.support)}</p></section>`;
  main.querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); document.getElementById('s-' + a.dataset.jump).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }));
}
function notFound() { main.innerHTML = `<p class="loading">העמוד לא נמצא. <a href="#home">חזרה למסלול</a></p>`; }

/* ---------- ניתוב ---------- */
function route() {
  if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
  const h = (location.hash || '#home').slice(1);
  const r = h.startsWith('l-') ? 'home' : h;
  document.querySelectorAll('#nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.r === r && !h.startsWith('l-')) || (a.dataset.r === r && !h.startsWith('l-') && a.setAttribute('aria-current', 'page')));
  document.querySelectorAll('#nav a').forEach(a => { if (a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'page'); });
  const navR = h.startsWith('o-') ? 'official' : null;
  if (navR) document.querySelectorAll('#nav a').forEach(a => { if (a.dataset.r === navR) a.setAttribute('aria-current', 'page'); });
  if (h.startsWith('l-')) lesson(h.slice(2));
  else if (h.startsWith('o-') && typeof PAGES !== 'undefined') { PAGES.odetail(h.slice(2)); termify(main.querySelector('.phead')); }
  else if (typeof PAGES !== 'undefined' && PAGES[h] && h !== 'odetail') PAGES[h]();
  else ({ home, arena, drill, challenges, ref, plan, gloss, info }[h] || notFound)();
  if (!h.startsWith('l-')) window.scrollTo(0, 0);
}
window.APP = { st, save, main, esc, fmt, hl, quiz, shuffle, setCleanup: f => { cleanup = f; } };
window.addEventListener('hashchange', route);
route();
})();
