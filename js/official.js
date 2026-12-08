/* עמודי "חידות רשמיות" ו"יום גמר". נטען לפני app.js, ומשתמש בעזרים שלו (esc, fmt, hl, quiz, st, save, main) בזמן הקריאה. */
var PAGES = PAGES || {};
(function () {
'use strict';
let st, save, main, esc, fmt, hl, quiz, shuffle;
const init = () => ({ st, save, main, esc, fmt, hl, quiz, shuffle } = APP);
const HX = v => v.toString(16).toUpperCase().padStart(2, '0');
const H4 = v => (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0') + 'h';
const binOf = o => o.bin.split(' ').map(x => parseInt(x, 16));
const hxNorm = s => String(s).trim().toUpperCase().replace(/[‎‏]/g, '').replace(/0X/g, '').replace(/[\s,:]+/g, '').replace(/H$/, '').replace(/^0+(?=[0-9A-F])/, '');
const ORDER_OFF = () => OFF_GROUPS.flatMap(([g]) => OFFICIAL.filter(o => o.grp === g));
const S = () => (st.off = st.off || {});

function listingTable(bytes) {
  const rows = DIS.listing(bytes, 0);
  return `<table class="dis" dir="ltr"><thead><tr><th>היסט</th><th>בייטים</th><th>פקודה</th></tr></thead><tbody>${rows.map(r => `<tr><td dir="ltr">${HX(r.off)}</td><td dir="ltr" class="mono">${r.bytes.map(HX).join(' ')}</td><td dir="ltr" class="mono">${esc(r.t)}</td></tr>`).join('')}</tbody></table>`;
}
const toQuiz = q0 => { const q = Object.assign({}, q0, { q: q0.q + '\u200F' }); return q.open || q.pts
  ? { k: 'open', q: q.q, ans: q.ans ? q.ans.join('. ') : q.pts.join('. '), pts: q.pts || [], e: q.e || '' }
  : q.hx ? { k: 'fill', q: q.q, a: [q.hx], chk: v => hxNorm(v) === hxNorm(q.hx), e: q.e }
  : { k: 'fill', q: q.q, a: q.ans, e: q.e }; };

/* בדיקה במנוע: הפתרון + הזומבי (או כמה עותקים) + שורד שעומד במקום */
function runOff(o, src, speed, games, onProg) {
  return new Promise(res => {
    let code; try { code = CGX.assemble(src).bytes; } catch (e) { res({ err: (e.line ? 'שורה ' + e.line + ': ' : '') + e.message }); return; }
    if (!code.length) { res({ err: 'אין קוד.' }); return; }
    const zb = binOf(o), tally = { ok: 0, me: {}, zd: {}, out: 0 }; let g = 0; const seed0 = Math.random() * 1e6 | 0; let sample = null;
    const one = () => {
      const P = [{ name: 'הפתרון שלכם', team: 'me', code }];
      for (let i = 0; i < (o.copies || 1); i++) P.push({ name: 'זומבי' + (o.copies ? ' ' + (i + 1) : ''), team: 'z' + i, code: zb, zombie: true });
      P.push({ name: 'still', team: 'idle', code: [0xEB, 0xFE] });
      const w = new ENGINE.War(P, { seed: seed0 + g * 7919, zombieSpeed: speed }); w.run(5000);
      const s = w.S.find(x => x.name === 'הפתרון שלכם'), zs = w.S.filter(x => x.zombie);
      const inside = z => { const zp = ((z.SR[1] * 16 + z.ip) - 0x10000) & 0xFFFF; return z.alive && zp >= s.load && zp < s.load + code.length; };
      const nIn = zs.filter(inside).length;
      if (!s.alive) { const k = s.why.replace(/ \(.*\)$/, ''); tally.me[k] = (tally.me[k] || 0) + 1; }
      else if (nIn === zs.length) tally.ok++;
      else { const dead = zs.find(z => !z.alive); if (dead) { const k = dead.why.replace(/ \(.*\)$/, ''); tally.zd[k] = (tally.zd[k] || 0) + 1; } else tally.out++; }
      if (!sample && !(s.alive && nIn === zs.length)) { const z = zs.find(z => !inside(z)) || zs[0]; sample = { load: s.load, zload: z.load, zip: ((z.SR[1] * 16 + z.ip) - 0x10000) & 0xFFFF, zcs: z.SR[1], zal: z.alive, zwhy: z.why, sal: s.alive, swhy: s.why }; }
      g++; onProg && onProg(g, games);
      if (g < games) setTimeout(one, 0); else res({ tally, games, bytes: code.length, sample });
    };
    setTimeout(one, 0);
  });
}

/* ---------- רשימת החידות ---------- */
PAGES.official = function () {
  init();
  const done = ORDER_OFF().filter(o => (S()[o.id] || {}).ok).length;
  main.innerHTML = `<header class="phead"><h1>חידות ההכנה הרשמיות</h1>
  <p class="lead">${OFFICIAL.length - 1} החידות שצוות התחרות פרסם בקבצי ההכנה (15 החידות של 2021 ו-3 האתגרים של 2025), ועוד חימום. בכל חידה מקבלים זומבי כבייטים, בדיוק כמו בתחרות, ומשתלטים עליו.</p>
  <p class="muted">נפתרו ${done} מתוך ${OFFICIAL.length}.</p></header>
  <section class="band"><h2>מה זה "להשתלט על זומבי"</h2>
  <p>זומבי הוא תוכנה של צוות התחרות שרצה בזירה יחד עם השורדים. הוא לא מקבל נקודות, אבל הוא מריץ פקודות. מי שגורם לו להריץ את הקוד שלו מקבל עוד "מעבד" שעובד בשבילו. במטבח: רובוט שעושה בדיוק מה שכתוב בפתק שלו. משנים לו שורה אחת בפתק, והוא עובד אצלנו.</p>
  <p><b>מתי חידה פתורה:</b> מריצים 20 משחקונים, כל אחד עם טעינה אקראית. במשחקון מוצלח, אחרי 5,000 סבבים הזומבי חי ומריץ פקודות מתוך הקוד שלכם, וגם השורד שלכם חי.</p>
  <h3>שיטת העבודה, בכל חידה</h3>
  <ol class="steps">
    <li><b>לקרוא את הבייטים.</b> פקודה אחרי פקודה, ולכתוב ליד כל אחת מה היא עושה.</li>
    <li><b>למצוא איפה הזומבי נתקע.</b> כמעט כל זומבי נגמר בלולאה של 2 בייטים (למשל «jmp bx» או «jmp $»), ואחריה 2 בייטים שנקרא להם X.</li>
    <li><b>לגלות איפה הלולאה בזירה.</b> כתובת קבועה, הדלפה (הזומבי כותב את הכתובת שלו), חישוב, סריקה, או int 87h שמחפשת את הבייטים.</li>
    <li><b>להכין מלכודת.</b> לכתוב ל-[X] את הכתובת של קוד שלכם.</li>
    <li><b>להחליף את הלולאה ב-FF 26.</b> הבייטים FF 26 ואחריהם X הם «jmp [X]», והזומבי קופץ למלכודת. קודם שלב 4, ורק אחר כך שלב 5.</li>
  </ol></section>
  ${OFF_GROUPS.map(([g, name]) => `<section class="band"><h2>${esc(name)}</h2><div class="olist">${OFFICIAL.filter(o => o.grp === g).map(o => { const r = S()[o.id] || {};
    return `<a class="ocard" href="#o-${o.id}"><span class="onum">${esc(String(o.num))}</span><span class="obody"><b>${esc(o.t)}</b><small class="muted" dir="ltr">${esc(o.name)}</small></span><span class="ost">${r.ok ? '<span class="badge ok">✓ נפתרה</span>' : r.best !== undefined ? `<span class="badge">הכי טוב: ${r.best}/20</span>` : ''}</span></a>`; }).join('')}</div></section>`).join('')}
  <section class="band"><p class="muted sm">המקור: תיקיית "אתגרים לדוגמה" וקובץ Challenges.zip מקבצי ההכנה שבאתר הרשמי. הבייטים כאן הם הבינארי של כל זומבי. הפירוק, השאלות, הרמזים והפתרונות נכתבו כאן ונבדקו במנוע של האתר.</p></section>`;
};

/* ---------- חידה אחת ---------- */
PAGES.odetail = function (id) {
  init();
  const list = ORDER_OFF(), i = list.findIndex(o => o.id === id), o = list[i];
  if (!o) { main.innerHTML = '<p class="loading">החידה לא נמצאה. <a href="#official">לרשימה</a></p>'; return; }
  const r = S()[o.id] = S()[o.id] || {}; const prev = list[i - 1], next = list[i + 1];
  const bytes = binOf(o); let hintN = r.hints || 0; let speed = r.speed || o.speed;
  const speedNote = o.grp === 'y2025' ? 'אתגרי 2025 נבדקים כמו במנוע של היום: זומבים מריצים 2 פקודות בכל סבב.' : 'החידות נכתבו ב-2021, כשזומבים הריצו פקודה אחת בסבב. במנוע של היום הם מריצים 2. רוב הפתרונות עובדים בשתי המהירויות, אבל במנעולים (5, 12, 14) המהירות משנה.';
  main.innerHTML = `<p class="crumbs"><a href="#official">חידות רשמיות</a> / ${esc(OFF_GROUPS.find(g => g[0] === o.grp)[1])}</p>
  <header class="phead"><span class="lvchip">${typeof o.num === 'number' ? 'חידה ' + o.num : esc(String(o.num))} · <span dir="ltr">${esc(o.name)}</span></span><h1>${esc(o.t)}</h1>
  <div class="learn"><b>מה תדעו בסוף החידה</b><ul>${o.learn.map(x => `<li>${fmt(x)}</li>`).join('')}</ul></div>
  <p><b>המשימה:</b> ${fmt(o.task)}${o.copies ? ` בזירה ${o.copies} עותקים של הזומבי.` : ''}</p></header>

  <section class="band ostep"><h2><span class="sn">1</span> הזומבי, כמו שמקבלים אותו</h2>
  <p class="muted">${bytes.length} בייטים. בתחרות מקבלים רק את הקובץ הבינארי, בלי קוד מקור.</p>
  <pre class="hexline" dir="ltr">${esc(o.bin)}</pre>
  <p>הפירוק לפקודות (מה ש-ndisasm היה מראה). שימו לב: לפעמים יש בסוף נתונים ולא פקודות.</p>
  ${listingTable(bytes)}
  <details class="reveal"><summary>לנסות לכתוב במילים מה כל שורה עושה, ואז לפתוח את ההסבר</summary><ul class="readl">${o.read.map(([a, b]) => `<li><code dir="ltr">${esc(a)}</code> ${fmt(b)}</li>`).join('')}</ul></details></section>

  <section class="band ostep"><h2><span class="sn">2</span> שאלות פענוח</h2><div class="quiz" id="oq"></div></section>

  <section class="band ostep"><h2><span class="sn">3</span> רמזים, אחד אחד</h2>
  <div id="hints">${o.hints.map((h, k) => `<div class="hint" data-k="${k}" ${k < hintN ? '' : 'hidden'}><b>רמז ${k + 1}.</b> ${fmt(h)}</div>`).join('')}</div>
  <button class="btn sm ghost" type="button" id="hbtn" ${hintN >= o.hints.length ? 'hidden' : ''}>להציג רמז ${hintN + 1}</button></section>

  <section class="band ostep"><h2><span class="sn">4</span> לכתוב ולבדוק במנוע</h2>
  <textarea class="chsrc" id="osrc" wrap="off" dir="ltr" spellcheck="false" rows="14" aria-label="הפתרון שלכם">${esc(r.src || '; הפתרון שלי\n')}</textarea>
  <div class="row"><label class="sm">מהירות הזומבי <select id="ospd"><option value="1" ${speed == 1 ? 'selected' : ''}>פקודה אחת בסבב (2021)</option><option value="2" ${speed == 2 ? 'selected' : ''}>2 פקודות בסבב (המנוע היום)</option></select></label>
  <button class="btn" type="button" id="orun">בדיקה: 20 משחקונים</button><span class="sm muted" id="oprog"></span></div>
  <p class="sm muted">${speedNote}</p>
  <div id="ores" aria-live="polite"></div></section>

  <section class="band ostep"><h2><span class="sn">5</span> פתרון מוסבר</h2>
  <div id="osol">${r.tried || r.ok ? '' : '<p class="muted">כדאי לנסות לפחות בדיקה אחת לפני הפתרון.</p>'}<button class="btn sm ghost" type="button" id="osb">להציג את הפתרון</button></div></section>

  <nav class="onav">${prev ? `<a class="btn ghost sm" href="#o-${prev.id}">→ ${esc(prev.t)}</a>` : '<span></span>'}${next ? `<a class="btn sm" href="#o-${next.id}">${esc(next.t)} ←</a>` : `<a class="btn sm" href="#final">לסימולציית יום גמר ←</a>`}</nav>`;

  quiz({ id: 'o-' + o.id, quiz: o.qs.map(toQuiz) }, main.querySelector('#oq'));
  main.querySelector('#oq h2').textContent = `${o.qs.length} שאלות. התשובות בהקסה אפשר לכתוב עם h או בלי`;
  const hb = main.querySelector('#hbtn');
  hb.onclick = () => { if (hintN >= o.hints.length) return; main.querySelector(`.hint[data-k="${hintN}"]`).hidden = false; hintN++; r.hints = hintN; save(); hb.textContent = `להציג רמז ${hintN + 1}`; hb.hidden = hintN >= o.hints.length; };
  const ta = main.querySelector('#osrc');
  ta.oninput = () => { r.src = ta.value; save(); };
  ta.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end'); } };
  main.querySelector('#ospd').onchange = e => { speed = +e.target.value; r.speed = speed; save(); };
  const showSol = () => { main.querySelector('#osol').innerHTML = `<pre class="gcode"><code>${hl(o.sol)}</code></pre><ul>${o.expl.map(x => `<li>${fmt(x)}</li>`).join('')}</ul><div class="row"><button class="btn sm ghost" type="button" id="ocopy">להעתיק לעורך ולבדוק</button></div>`;
    main.querySelector('#ocopy').onclick = () => { ta.value = o.sol; r.src = o.sol; save(); ta.scrollIntoView({ block: 'center' }); }; };
  main.querySelector('#osb').onclick = showSol;
  const rb = main.querySelector('#orun');
  rb.onclick = async () => {
    rb.disabled = true; const pr = main.querySelector('#oprog'), out = main.querySelector('#ores'); out.innerHTML = '';
    const res = await runOff(o, ta.value, speed, 20, (g, t) => pr.textContent = `משחקון ${g}/${t}`);
    rb.disabled = false; pr.textContent = ''; r.tried = true;
    if (res.err) { out.innerHTML = `<p class="badc"><b>שגיאת אסמבלר.</b> ${esc(res.err)}</p>`; save(); return; }
    const t = res.tally, ok = t.ok >= res.games - 1;
    r.best = Math.max(r.best || 0, t.ok); if (ok) r.ok = true; save();
    const li = [];
    if (t.ok) li.push(`<li class="okc">${t.ok} משחקונים: הזומבי רץ בתוך הקוד שלכם.</li>`);
    Object.entries(t.me).forEach(([k, v]) => li.push(`<li class="badc">${v} משחקונים: השורד שלכם נפסל (${esc(k)}).</li>`));
    Object.entries(t.zd).forEach(([k, v]) => li.push(`<li class="badc">${v} משחקונים: הזומבי נפסל (${esc(k)}). בדרך כלל: הוא קפץ לכתובת לא נכונה, או שהלולאה הוחלפה לפני שהמלכודת הייתה מוכנה.</li>`));
    if (t.out) li.push(`<li>${t.out} משחקונים: הזומבי חי, אבל לא אצלכם. בדרך כלל: הוא עדיין בלולאה שלו, כלומר ההחלפה לא קרתה או נכתבה למקום אחר.</li>`);
    const sm = res.sample;
    const smp = sm ? `<p class="sm muted">משחקון לדוגמה שלא הצליח: השורד שלכם ב-${H4(sm.load)}, הזומבי נטען ב-${H4(sm.zload)}, ובסוף ${sm.zal ? `הוא רץ בכתובת ${H4(sm.zip)}${sm.zcs !== 0x1000 ? ` (עם CS = ${H4(sm.zcs)})` : ''}` : `הוא נפסל: ${esc(sm.zwhy)}`}.${sm.sal ? '' : ` השורד שלכם: ${esc(sm.swhy)}.`}</p>` : '';
    out.innerHTML = `<p class="${ok ? 'okc' : 'badc'}"><b>${ok ? 'החידה נפתרה! ' : 'עוד לא. '}${t.ok} מתוך ${res.games}.</b> (${res.bytes} בייטים)</p>${ok && t.ok < res.games ? '<p class="sm">משחקון אחד מתוך 20 נחשב עדיין פתרון: לפעמים הטעינה האקראית שמה את השורד בדיוק במקום שהזומבי כותב אליו. כדאי להציץ במשחקון לדוגמה.</p>' : ''}<ul>${li.join('')}</ul>${smp}${!ok && t.ok ? '<p class="sm">הצלחה חלקית אומרת שהרעיון נכון, ומשהו תלוי במיקום או בזמן. כדאי לבדוק את המשחקון לדוגמה.</p>' : ''}`;
    if (!main.querySelector('#osol pre')) main.querySelector('#osol p')?.remove();
  };
};

/* ---------- סימולציית יום גמר ---------- */
const OPP_POOL = ['bomber', 'safebomb', 'back', 'repbomb', 'heavyb', 'pusher', 'farcall', 'mover', 'healer', 'stamp'];
const Z_POOL = ['r1', 'r2', 'r3', 'r4', 'r6', 'r7', 'r9', 'r10', 'r11', 'r13', 'r8', 'r15', 'c1', 'c2', 'c3'];
const GAPS = [49, 64, 100, 128];
const RUN_GAMES = 40;
const NAMES = ['יריב 1', 'יריב 2', 'יריב 3'];
const COLORS = ['#F2A65A', '#7FC8A9', '#E07A9C'];
const fmtT = ms => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function sigBad(b, F) { const bad = []; for (let i = F.offset; i < b.length; i += F.gap) if (b[i] !== 0x90) bad.push(i); return bad; }
function asmOf(src) { try { const b = CGX.assemble(src || '').bytes; return { b }; } catch (e) { return { err: (e.line ? 'שורה ' + e.line + ': ' : '') + e.message }; } }
function libB(id) { return CGX.assemble(SURVIVORS.find(s => s.id === id).src).bytes; }

function finalRun(F, games, onProg, only) {
  return new Promise(res => {
    const P = [];
    [F.src1, F.src2].forEach((s, k) => { const a = asmOf(s); if (a.b && a.b.length) P.push({ name: 'name' + (k + 1), team: 'אתם', code: a.b, color: '#FFFFFF' }); });
    F.opp.forEach((id, k) => { if (!only || only === id) P.push({ name: NAMES[k], team: NAMES[k], code: libB(id), color: COLORS[k] }); });
    if (F.zombie && !only) { const z = OFFICIAL.find(o => o.id === F.zombie); P.push({ name: 'זומבי', team: 'זומבי', code: binOf(z), zombie: true, color: '#9C96C9' }); }
    const score = {}, deaths = {}; let g = 0; const seed0 = Math.random() * 1e6 | 0;
    const one = () => {
      const w = new ENGINE.War(P, { seed: seed0 + g * 7919 }); w.run(200000); w.finish();
      w.teams.forEach(t => { if (!t.zombie) score[t.name] = (score[t.name] || 0) + t.score; });
      w.S.forEach(s => { if (!s.alive && !s.zombie) { const k = s.why.replace(/ \(.*\)$/, ''); deaths[s.name] = deaths[s.name] || {}; deaths[s.name][k] = (deaths[s.name][k] || 0) + 1; } });
      g++; onProg && onProg(g, games); if (g < games) setTimeout(one, 0); else res({ score, deaths, games });
    };
    setTimeout(one, 0);
  });
}
function scoreTable(r) {
  const rows = Object.entries(r.score).sort((a, b) => b[1] - a[1]);
  return `<table class="dis"><thead><tr><th>מקום</th><th>צוות</th><th>נקודות</th><th>פסילות</th></tr></thead><tbody>${rows.map(([n, v], k) => {
    const dz = Object.entries(r.deaths).filter(([s]) => (n === 'אתם' ? /^name/.test(s) : s === n)).map(([s, d]) => Object.entries(d).map(([why, c]) => `${n === 'אתם' ? s + ': ' : ''}${esc(why)} ×${c}`).join(', ')).join('; ');
    return `<tr${n === 'אתם' ? ' class="me"' : ''}><td>${k + 1}</td><td>${esc(n)}</td><td>${(Math.round(v * 10) / 10)}</td><td class="sm">${dz || '—'}</td></tr>`; }).join('')}</tbody></table>`;
}

PAGES.final = function () {
  init();
  const F = st.fin;
  if (!F) {
    main.innerHTML = `<header class="phead"><h1>סימולציית יום גמר</h1>
    <p class="lead">יום אחד, עם שעון: מקבלים יריבים כבינארי בלבד, מפרקים, כותבים שני שורדים לצוות, ומריצים פעמיים. כמו בגמר.</p></header>
    <section class="band"><h2>מה ידוע על יום הגמר</h2><ul>${INFO.day.map(x => `<li>${fmt(x)}</li>`).join('')}</ul>
    <p>הסימולציה בנויה על זה: <b>3 יריבים בלי קוד מקור</b> מספריית השורדים של האתר, <b>זומבי</b> מחידות ההכנה, <b>חתימת nop</b> כמו באתר ההגשות, ו<b>שתי ריצות</b>: אחת באמצע, ואחת בסוף, וכל אחת שווה חצי מהציון (כמו בגמר 2007).</p></section>
    <section class="band"><h2>להתחיל</h2>
    <div class="row"><label>כמה זמן <select id="fdur"><option value="60">שעה</option><option value="90" selected>שעה וחצי</option><option value="180">שלוש שעות (כמו בגמר)</option></select></label>
    <label><input type="checkbox" id="fz" checked> עם זומבי</label></div>
    <ol class="steps"><li><b>פירוק.</b> לכל יריב: מה הוא עושה, איפה הוא כותב, ואיך מנצחים אותו. לזומבי: איך משתלטים.</li><li><b>כתיבה.</b> name1 ו-name2, עד 512 בייטים כל אחד, עם החתימה.</li><li><b>ריצה 1</b> (${RUN_GAMES} משחקונים, חצי מהציון). אחריה אפשר לשנות.</li><li><b>ריצה 2</b> בסוף (החצי השני). אחריה: הציון, ומי היו היריבים.</li></ol>
    <button class="btn" type="button" id="fgo">להתחיל את השעון</button></section>`;
    main.querySelector('#fgo').onclick = () => {
      const opp = shuffle(OPP_POOL).slice(0, 3);
      st.fin = { start: Date.now(), dur: +main.querySelector('#fdur').value * 60000, opp, zombie: main.querySelector('#fz').checked ? shuffle(Z_POOL)[0] : null,
        gap: shuffle(GAPS)[0], offset: 0, notes: {}, src1: '; name1\nnop\n', src2: '; name2\nnop\n', runs: [] };
      save(); PAGES.final();
    };
    return;
  }
  const left = () => F.start + F.dur - Date.now(); const over = () => left() <= 0 || F.runs.length >= 2;
  const z = F.zombie && OFFICIAL.find(o => o.id === F.zombie);
  const cards = [...F.opp.map((id, k) => ({ key: 'o' + k, title: NAMES[k], bytes: libB(id) })), ...(z ? [{ key: 'z', title: 'הזומבי', bytes: binOf(z) }] : [])];
  const prompts = { o: ['מה הוא עושה, במשפט אחד?', 'איפה הוא כותב, ובאיזה קצב?', 'איך מנצחים אותו, או איך לא נפגעים ממנו?'], z: ['איפה הלולאה שבה הוא נתקע?', 'איך מגלים איפה הוא?', 'איך משתלטים עליו (מה כותבים, ובאיזה סדר)?'] };
  main.innerHTML = `<header class="phead"><h1>סימולציית יום גמר</h1>
  <div class="ftimer" id="ftimer" role="timer" aria-live="off"></div>
  <p class="muted">החתימה השנה: <b>בייט 90h בכל מיקום i שבו i mod ${F.gap} = ${F.offset}</b>. כלומר הבייט הראשון חייב להיות nop, ועוד אחד כל ${F.gap} בייטים. ${z ? 'הזומבי רץ במהירות של היום: 2 פקודות בסבב.' : ''}</p></header>

  <section class="band"><h2><span class="sn">1</span> היריבים: רק בינארי</h2>
  <div class="fcards">${cards.map(c => `<article class="fcard"><h3>${esc(c.title)} <small class="muted">${c.bytes.length} בייטים</small></h3>
    <pre class="hexline" dir="ltr">${c.bytes.map(HX).join(' ')}</pre>
    <details><summary>לפרק (כמו ndisasm)</summary>${listingTable(c.bytes)}</details>
    ${prompts[c.key[0]].map((p, k) => `<label class="fnote"><span>${esc(p)}</span><textarea rows="2" data-n="${c.key}-${k}">${esc(F.notes[c.key + '-' + k] || '')}</textarea></label>`).join('')}
    ${c.key[0] === 'o' ? `<button class="btn sm ghost" type="button" data-quick="${F.opp[+c.key[1]]}">בדיקה מהירה: אתם מול ${esc(c.title)} בלבד (10 משחקונים, לא נספר)</button><div class="sm" data-qres="${F.opp[+c.key[1]]}"></div>` : ''}</article>`).join('')}</div></section>

  <section class="band"><h2><span class="sn">2</span> השורדים של הצוות</h2>
  <div class="fsrc">${[1, 2].map(k => `<div><h3 dir="ltr">name${k}</h3><textarea class="chsrc" data-src="${k}" wrap="off" dir="ltr" spellcheck="false" rows="16" aria-label="name${k}">${esc(F['src' + k])}</textarea><div class="sm" data-chk="${k}"></div></div>`).join('')}</div></section>

  <section class="band"><h2><span class="sn">3</span> ריצות רשמיות</h2>
  <p>כל ריצה: ${RUN_GAMES} משחקונים, כל הצוותים והזומבי יחד. ריצה 1 שווה חצי, ריצה 2 שווה חצי. ${F.runs.length ? '' : 'מומלץ להריץ את ריצה 1 בערך באמצע הזמן.'}</p>
  <div class="row"><button class="btn" type="button" id="frun"></button><span class="sm muted" id="fprog"></span></div><div id="fres">${F.runs.map((r, k) => `<h3>ריצה ${k + 1}</h3>${scoreTable(r)}`).join('')}</div></section>

  <section class="band" id="fsum"></section>
  <section class="band"><button class="btn sm ghost" type="button" id="freset">להתחיל סימולציה חדשה</button></section>`;

  main.querySelectorAll('[data-n]').forEach(t => t.oninput = () => { F.notes[t.dataset.n] = t.value; save(); });
  const chk = k => { const a = asmOf(F['src' + k]), box = main.querySelector(`[data-chk="${k}"]`);
    if (a.err) { box.innerHTML = `<span class="badc">${esc(a.err)}</span>`; return false; }
    const bad = sigBad(a.b, F), big = a.b.length > 512;
    box.innerHTML = `${a.b.length} בייטים. ${big ? '<span class="badc">יותר מ-512: האתר ידחה.</span> ' : ''}${bad.length ? `<span class="badc">חתימה חסרה: צריך 90h בהיסטים ${bad.map(HX).join(', ')}.</span>` : '<span class="okc">החתימה תקינה.</span>'}`;
    return !big && !bad.length; };
  main.querySelectorAll('[data-src]').forEach(t => { const k = t.dataset.src; chk(k);
    t.oninput = () => { F['src' + k] = t.value; save(); chk(k); };
    t.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); t.setRangeText('    ', t.selectionStart, t.selectionEnd, 'end'); } }; });
  main.querySelectorAll('[data-quick]').forEach(b => b.onclick = async () => { const id = b.dataset.quick, out = main.querySelector(`[data-qres="${id}"]`); b.disabled = true;
    const r = await finalRun(F, 10, (g, t) => out.textContent = `${g}/${t}`, id); b.disabled = false;
    out.innerHTML = `אתם: ${Math.round((r.score['אתם'] || 0) * 10) / 10}, היריב: ${Math.round((Object.entries(r.score).find(([n]) => n !== 'אתם') || [0, 0])[1] * 10) / 10} (מתוך 10).`; });

  const rb = main.querySelector('#frun');
  const paint = () => {
    const l = left(), tm = main.querySelector('#ftimer'); if (!tm) return false;
    tm.textContent = F.runs.length >= 2 ? 'הסימולציה הסתיימה' : l > 0 ? `נשארו ${fmtT(l)}` : 'הזמן נגמר: נשארה רק ריצה 2';
    tm.classList.toggle('low', l > 0 && l < 10 * 60000);
    const lock = l <= 0 || F.runs.length >= 2; main.querySelectorAll('[data-src]').forEach(t => t.readOnly = lock);
    rb.hidden = F.runs.length >= 2; rb.textContent = F.runs.length === 0 && l > 0 ? 'ריצה 1' : 'ריצה 2 (הסופית)';
    return true; };
  paint(); const iv = setInterval(() => { if (!paint()) clearInterval(iv); }, 1000); APP.setCleanup(() => clearInterval(iv));

  rb.onclick = async () => {
    if (!chk(1) && !chk(2)) { main.querySelector('#fprog').textContent = 'צריך לפחות שורד אחד שעובר את הבדיקות.'; return; }
    const okIds = [1, 2].filter(k => chk(k)); const saved = { src1: F.src1, src2: F.src2 }; if (!okIds.includes(1)) F.src1 = ''; if (!okIds.includes(2)) F.src2 = '';
    rb.disabled = true; const r = await finalRun(F, RUN_GAMES, (g, t) => main.querySelector('#fprog').textContent = `משחקון ${g}/${t}`);
    Object.assign(F, saved); rb.disabled = false; main.querySelector('#fprog').textContent = '';
    r.at = Date.now() - F.start; F.runs.push(r); save(); PAGES.final(); };

  if (F.runs.length >= 2) {
    const tot = {}; F.runs.forEach(r => Object.entries(r.score).forEach(([n, v]) => tot[n] = (tot[n] || 0) + v / 2));
    const rank = Object.entries(tot).sort((a, b) => b[1] - a[1]); const me = rank.findIndex(([n]) => n === 'אתם') + 1;
    main.querySelector('#fsum').innerHTML = `<h2><span class="sn">4</span> סיכום</h2>
    <p class="lead">ציון סופי: <b>${Math.round((tot['אתם'] || 0) * 10) / 10}</b> מתוך ${RUN_GAMES}. מקום ${me} מתוך ${rank.length}. ריצה 1 אחרי ${fmtT(F.runs[0].at)}, ריצה 2 אחרי ${fmtT(F.runs[1].at)}.</p>
    <h3>מי היו היריבים</h3>${F.opp.map((id, k) => { const s = SURVIVORS.find(x => x.id === id);
      return `<article class="fcard"><h3>${esc(NAMES[k])}: <span dir="ltr">${esc(s.name)}</span>, ${esc(s.title)}</h3><p>${fmt(s.what)}</p>
      <p class="sm muted">מה כתבתם: ${prompts.o.map((p, j) => esc(F.notes['o' + k + '-' + j] || '—')).join(' / ')}</p>
      <details><summary>קוד המקור</summary><pre class="gcode"><code>${hl(s.src)}</code></pre></details></article>`; }).join('')}
    ${z ? `<article class="fcard"><h3>הזומבי: <span dir="ltr">${esc(z.name)}</span></h3><p>${fmt(z.t)}. הפירוק המלא, השאלות והפתרון: <a href="#o-${z.id}">בחידה עצמה</a>.</p><p class="sm muted">מה כתבתם: ${prompts.z.map((p, j) => esc(F.notes['z-' + j] || '—')).join(' / ')}</p></article>` : ''}
    <h3>מה לבדוק אחרי סימולציה</h3><ul><li>ממה נפסלו השורדים שלכם? הטבלה של כל ריצה מראה את הסיבות.</li><li>מי מהיריבים לקח הכי הרבה נקודות, ולמה? לקרוא את ההסבר שלו ולהשוות למה שכתבתם.</li><li>האם הזומבי עבד בשבילכם או נגדכם?</li></ul>`;
  }
  main.querySelector('#freset').onclick = () => { if (F.runs.length < 2 && !confirm('הסימולציה הנוכחית תימחק. להמשיך?')) return; delete st.fin; save(); PAGES.final(); };
};
})();
