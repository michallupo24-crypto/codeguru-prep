/* ממשק הזירה: ציור, הרצה, דיבאגר, טורניר. משתמש ב-CGX (cpu.js) וב-DIS (dis.js). */
(function (G) {
'use strict';
const LIB = {}; SURVIVORS.forEach(s => { LIB[s.id] = s; });
const bytesOf = {}; function libBytes(id) { if (!bytesOf[id]) bytesOf[id] = CGX.assemble(LIB[id].src).bytes; return bytesOf[id]; }
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const BG = [36, 32, 58], BG2 = [39, 35, 63], MK = [255, 227, 110];

function draw(cv, w) {
  const ctx = cv.getContext('2d'); if (!cv._img) cv._img = ctx.createImageData(256, 256);
  const d = cv._img.data, A = w.arena, O = w.owner; const cols = w.S.map(s => hexRGB(s.color || '#ffffff'));
  for (let i = 0; i < 65536; i++) {
    const o = O[i], p = i * 4; let c;
    if (o < 0) c = A[i] === 0xCC ? ((i >> 8) + i) & 1 ? BG : BG2 : [92, 86, 124];
    else { c = cols[o]; if (A[i] === 0xCC) { const k = ((i >> 8) + i) & 1 ? .34 : .28, q = 1 - k; d[p] = c[0] * k + 36 * q; d[p + 1] = c[1] * k + 32 * q; d[p + 2] = c[2] * k + 58 * q; d[p + 3] = 255; continue; } }
    d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
  }
  for (const s of w.S) { if (!s.alive) continue; for (const k of [-256, -1, 0, 1, 256]) { const p = ((s.ip + k) & 0xFFFF) * 4; d[p] = MK[0]; d[p + 1] = MK[1]; d[p + 2] = MK[2]; } }
  ctx.putImageData(cv._img, 0, 0);
}

/* משחק הדגמה בעמוד הבית */
const tmOf = id => (/^(twin|jumper)[12]$/.test(id) ? id.slice(0, -1) : id);
const libP = id => ({ name: LIB[id].name, team: tmOf(id), code: libBytes(id), color: LIB[id].color, zombie: !!LIB[id].zombie });
function demo(cv, ids, cap) {
  const players = ids.map(libP);
  let w = new ENGINE.War(players, { seed: Math.random() * 1e9 | 0 }); let stop = false; let wait = 0;
  if (cap) cap.innerHTML = ids.map(id => `<span><i style="background:${LIB[id].color}"></i><span dir="ltr">${LIB[id].name}</span> ${LIB[id].title}</span>`).join('');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = () => { if (stop || !cv.isConnected) return;
    if (w.over()) { if (++wait > 90) { w = new ENGINE.War(players, { seed: Math.random() * 1e9 | 0 }); wait = 0; } }
    else w.run(reduce ? 4000 : 220);
    draw(cv, w); requestAnimationFrame(tick); };
  tick(); return () => { stop = true; };
}

/* טורניר בחלקים, כדי שהדף לא ייתקע */
function tournamentAsync(players, games, onProgress) {
  return new Promise(res => {
    const score = {}, deaths = {}; let g = 0; const seed0 = Math.random() * 1e6 | 0;
    const one = () => {
      const w = new ENGINE.War(players, { seed: seed0 + g * 7919 }); w.run(200000); w.finish();
      w.teams.forEach(t => { if (!t.zombie) score[t.name] = (score[t.name] || 0) + t.score; });
      w.S.forEach(s => { if (!s.alive) { const k = s.why.replace(/ \(.*\)$/, ''); deaths[s.name] = deaths[s.name] || {}; deaths[s.name][k] = (deaths[s.name][k] || 0) + 1; } });
      g++; onProgress && onProgress(g, games);
      if (g < games) setTimeout(one, 0); else res({ score, deaths, games });
    };
    setTimeout(one, 0);
  });
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const H = (v, n = 4) => CGX.hex(v, n);
const REG = ['AX', 'CX', 'DX', 'BX', 'SP', 'BP', 'SI', 'DI'];

/* הזירה המלאה */
function mount(host, st, opts = {}) {
  const sel = new Set(opts.sel || st.arenaSel || ['bomber', 'still']);
  let useMe = opts.useMe ?? (st.arenaMe ?? true);
  let w = null, running = false, speed = st.arenaSpeed || 200, raf = 0, dbg = 0, mine = null;
  host.innerHTML = `
  <div class="ar">
    <section class="ar-side">
      <div class="ar-card"><h3>השורד שלי</h3>
        <div class="row" style="margin-bottom:8px"><label class="tog"><input type="checkbox" id="ar-me"> להכניס לזירה</label>
        <select id="ar-tpl" aria-label="להתחיל מדוגמה"><option value="">להתחיל מדוגמה…</option>${SURVIVORS.map(s => `<option value="${s.id}">${esc(s.name)}: ${esc(s.title)}</option>`).join('')}</select></div>
        <textarea id="ar-src" wrap="off" spellcheck="false" dir="ltr" rows="14" aria-label="קוד השורד"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn sm" id="ar-asm">הרכבה</button><button class="btn sm ghost" id="ar-bytes">בייטים</button><span id="ar-asmres" class="sm"></span></div>
        <div id="ar-list" class="ar-list" hidden></div>
      </div>
      <div class="ar-card"><h3>יריבים</h3><div class="ar-pick">${SURVIVORS.map(s => `<label style="--c:${s.color}"><input type="checkbox" value="${s.id}" ${sel.has(s.id) ? 'checked' : ''}><i></i><span><b dir="ltr">${esc(s.name)}</b> ${esc(s.title)}</span><button type="button" class="info" data-info="${s.id}" aria-label="מה הוא עושה">?</button></label>`).join('')}</div><p id="ar-info" class="sm muted" hidden></p></div>
    </section>
    <section class="ar-main">
      <div class="ar-ctrl row">
        <button class="btn" id="ar-run">הרצה</button><button class="btn ghost sm" id="ar-step">סבב אחד</button><button class="btn ghost sm" id="ar-new">משחקון חדש</button>
        <label class="sm">מהירות <select id="ar-speed">${[1, 10, 50, 200, 1000, 5000].map(v => `<option value="${v}" ${v === speed ? 'selected' : ''}>${v} סבבים בפריים</option>`).join('')}</select></label>
      </div>
      <div class="ar-board"><canvas id="ar-cv" width="256" height="256" aria-label="מפת הזירה: כל ריבוע הוא בייט, בצבע של מי שכתב אליו אחרון"></canvas></div>
      <div class="ar-status"><span id="ar-round" class="mono">סבב 0</span><span id="ar-msg"></span></div>
      <div id="ar-players" class="ar-players"></div>
      <div class="ar-card" id="ar-dbg"></div>
      <div class="ar-card"><h3>טורניר</h3><p class="sm muted">הרבה משחקונים עם הגרלות שונות, כמו בתחרות. מי ששורד עד הסוף מתחלק בנקודה.</p>
        <div class="row"><select id="ar-games">${[10, 20, 50, 100].map(v => `<option ${v === 20 ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="btn sm" id="ar-tour">להריץ טורניר</button><span id="ar-tprog" class="sm muted"></span></div>
        <div id="ar-tres"></div></div>
    </section>
  </div>`;
  const $ = s => host.querySelector(s);
  const src = $('#ar-src'); src.value = opts.code ?? st.mySrc ?? LIB.bomber.src;
  $('#ar-me').checked = useMe;
  const save = () => { st.mySrc = src.value; st.arenaSel = [...sel]; st.arenaMe = useMe; st.arenaSpeed = speed; opts.onSave && opts.onSave(); };
  const asm = () => { try { const r = CGX.assemble(src.value); mine = r.bytes; $('#ar-asmres').innerHTML = `<span class="okc">✓ ${r.bytes.length} בייטים</span>`; return r; } catch (e) { mine = null; $('#ar-asmres').innerHTML = `<span class="badc">${e.line ? 'שורה ' + e.line + ': ' : ''}${esc(e.message)}</span>`; return null; } };
  const listing = () => { const r = asm(); if (!r) return; $('#ar-list').innerHTML = `<table class="mono"><tr><th>היסט</th><th>בייטים</th><th>פקודה</th></tr>${DIS.listing(r.bytes, 0).map(x => `<tr><td>${H(x.off)}</td><td>${x.bytes.map(b => H(b, 2)).join(' ')}</td><td dir="ltr">${esc(x.t)}</td></tr>`).join('')}</table>`; };
  const players = () => { const P = []; if (useMe) { const r = asm(); if (!r) return null; P.push({ name: 'me', team: 'me', code: r.bytes, color: '#FFFFFF' }); }
    SURVIVORS.filter(s => sel.has(s.id)).forEach(s => P.push(libP(s.id)));
    return P; };
  const fresh = () => { stop(); const P = players(); if (!P) { $('#ar-msg').textContent = 'יש שגיאה בקוד השורד שלי. לתקן או לבטל את "להכניס לזירה".'; return; } if (P.length < 1) { $('#ar-msg').textContent = 'לבחור לפחות שורד אחד.'; return; }
    w = new ENGINE.War(P, { seed: Math.random() * 1e9 | 0 }); dbg = 0; $('#ar-msg').textContent = ''; render(); };
  const stop = () => { running = false; cancelAnimationFrame(raf); $('#ar-run').textContent = 'הרצה'; };
  const render = () => { if (!w) return; draw($('#ar-cv'), w); $('#ar-round').textContent = 'סבב ' + w.round.toLocaleString('he-IL');
    $('#ar-players').innerHTML = w.S.map((s, k) => `<button class="pl ${s.alive ? '' : 'dead'} ${k === dbg ? 'on' : ''}" data-k="${k}" style="--c:${s.color}"><i></i><b dir="ltr">${esc(s.name)}</b><span>${s.alive ? `חי, ${s.ops.toLocaleString('he-IL')} פקודות${s.energy ? ', אנרגיה ' + s.energy : ''}` : `נפסל בסבב ${s.diedAt.toLocaleString('he-IL')}: ${esc(s.why)}`}</span></button>`).join('');
    host.querySelectorAll('.pl').forEach(b => b.onclick = () => { dbg = +b.dataset.k; render(); });
    const s = w.S[dbg]; if (s) { const A = ENGINE.ARENA_LIN; const rd = a => { const L = ((s.SR[1] << 4) + (a & 0xFFFF)) % 0x100000; return (L >= A && L < A + 0x10000) ? w.M[L] : 0; }; let a = s.ip; const L = []; for (let k = 0; k < 7; k++) { const d = DIS.dis(rd, a); L.push(`<tr class="${k ? '' : 'cur'}"><td>${H(a)}</td><td>${Array.from({ length: d.len }, (_, j) => H(rd(a + j), 2)).join(' ')}</td><td dir="ltr">${esc(d.t)}</td></tr>`); a = (a + d.len) & 0xFFFF; }
      const segName = v => v === ENGINE.ARENA_SEG ? 'זירה' : (v << 4) === s.sh ? 'משותף' : (v << 4) === s.st ? 'מחסנית' : H(v);
      const F = (m, c) => (s.fl & m ? c : '·');
      $('#ar-dbg').innerHTML = `<h3>דיבאגר: <span dir="ltr">${esc(s.name)}</span>${s.zombie ? ' (זומבי)' : ''}</h3><div class="regs mono">${REG.map((r, i) => `<span><b>${r}</b>${H(s.R[i])}</span>`).join('')}<span><b>IP</b>${H(s.ip)}</span><span><b>CS</b>${segName(s.SR[1])}</span><span><b>DS</b>${segName(s.SR[3])}</span><span><b>ES</b>${segName(s.SR[0])}</span><span><b>SS</b>${segName(s.SR[2])}</span><span><b>דגלים</b>${F(ENGINE.CF, 'C')}${F(ENGINE.ZF, 'Z')}${F(ENGINE.SF, 'S')}${F(ENGINE.DF, 'D')}</span><span><b>טעינה</b>${H(s.load)}</span><span><b>פצצות</b>${s.b1} כבדות, ${s.b2} חכמה</span><span><b>אנרגיה</b>${s.energy}</span></div><table class="mono dis">${L.join('')}</table>`; }
    if (w.over() && running) { stop(); const t = w.finish(); $('#ar-msg').innerHTML = t.length ? `סוף: ${t.map(i => '<b dir="ltr">' + esc(w.teams[i].name) + '</b>').join(', ')} ${t.length > 1 ? 'מתחלקים בנקודה' : 'מנצח'}` : 'סוף: אף צוות לא שרד'; } };
  const loop = () => { if (!running) return; w.run(speed); render(); if (running) raf = requestAnimationFrame(loop); };
  $('#ar-run').onclick = () => { if (!w || w.over()) fresh(); if (!w) return; if (running) { stop(); return; } running = true; $('#ar-run').textContent = 'עצירה'; loop(); };
  $('#ar-step').onclick = () => { if (!w) fresh(); if (!w) return; stop(); w.step(); render(); };
  $('#ar-new').onclick = fresh;
  $('#ar-speed').onchange = e => { speed = +e.target.value; save(); };
  $('#ar-me').onchange = e => { useMe = e.target.checked; save(); fresh(); };
  $('#ar-asm').onclick = () => { asm(); save(); fresh(); };
  $('#ar-bytes').onclick = () => { const L = $('#ar-list'); L.hidden = !L.hidden; if (!L.hidden) listing(); };
  $('#ar-tpl').onchange = e => { const s = LIB[e.target.value]; if (s) { src.value = s.src; asm(); save(); fresh(); } e.target.value = ''; };
  src.oninput = () => { clearTimeout(src._t); src._t = setTimeout(() => { asm(); save(); if (!$('#ar-list').hidden) listing(); }, 400); };
  src.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); const p = src.selectionStart; src.setRangeText('    ', p, src.selectionEnd, 'end'); } };
  host.querySelectorAll('.ar-pick input').forEach(c => c.onchange = () => { c.checked ? sel.add(c.value) : sel.delete(c.value); save(); fresh(); });
  host.querySelectorAll('[data-info]').forEach(b => b.onclick = e => { e.preventDefault(); const s = LIB[b.dataset.info]; const p = $('#ar-info'); p.hidden = false; p.innerHTML = `<b dir="ltr">${esc(s.name)}</b>: ${esc(s.what)}`; });
  $('#ar-tour').onclick = async () => { const P = players(); if (!P || !P.length) return; stop(); const n = +$('#ar-games').value; $('#ar-tour').disabled = true;
    const r = await tournamentAsync(P, n, (g, t) => { $('#ar-tprog').textContent = `${g}/${t}`; });
    $('#ar-tour').disabled = false; $('#ar-tprog').textContent = '';
    const names = [...new Set(P.filter(p => !p.zombie).map(p => p.team || p.name))];
    $('#ar-tres').innerHTML = `<table><tr><th>צוות</th><th>נקודות</th><th>מתוך</th><th>סיבות פסילה</th></tr>${names.sort((a, b) => (r.score[b] || 0) - (r.score[a] || 0)).map(nm => `<tr><td dir="ltr">${esc(nm)}</td><td class="num">${Math.round((r.score[nm] || 0) * 10) / 10}</td><td>${n}</td><td class="sm">${Object.entries(P.filter(p => (p.team || p.name) === nm).reduce((o, p) => Object.assign(o, r.deaths[p.name] || {}), {})).map(([k, v]) => esc(k) + ' ×' + v).join('<br>') || '—'}</td></tr>`).join('')}</table>`; };
  asm(); fresh();
  return () => stop();
}

/* בדיקת אתגר */
async function check(ch, code, onProgress) {
  let r; try { r = CGX.assemble(code); } catch (e) { return { ok: false, msg: (e.line ? 'שורה ' + e.line + ': ' : '') + e.message }; }
  const b = r.bytes; const has = seq => b.some((x, i) => seq.every((y, j) => b[i + j] === y));
  if (ch.maxSize && b.length > ch.maxSize) return { ok: false, msg: `השורד ${b.length} בייטים. המקסימום באתגר: ${ch.maxSize}.` };
  if (ch.ban && has(ch.ban)) return { ok: false, msg: 'באתגר הזה אסור להשתמש ב-int 87h.' };
  if (ch.must && !has(ch.must)) return { ok: false, msg: 'באתגר הזה חייבים להשתמש ב-int 87h.' };
  const P = [{ name: 'me', team: 'me', code: b, color: '#FFFFFF' }, ...ch.opp.map(libP)];
  const t = await tournamentAsync(P, ch.games, onProgress); const sc = Math.round((t.score.me || 0) * 10) / 10;
  return { ok: sc >= ch.need, score: sc, msg: `${sc} נקודות מתוך ${ch.games}. היעד: ${ch.need}.`, deaths: t.deaths.me };
}
G.ARENA = { mount, demo, check, LIB, libBytes };
})(window);
