/* מחולל שאלות: כל שאלה נבנית באקראי, והתשובה מחושבת בהרצה אמיתית במנוע (לא ביד).
   כל מחולל מחזיר { q, code?, k: 'fill'|'mc'|'tf', a, o?, ex: [שורות הסבר], trace? } */
(function (G) {
'use strict';
const E = G.ENGINE, A = G.CGX;
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const h = (v, n = 4) => (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
const hx = (v, n) => h(v, n) + 'h';
const imm = v => { const s = (v >>> 0).toString(16).toUpperCase(); return (/^[A-F]/.test(s) ? '0' : '') + s + 'h'; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uniq = (right, wrongs, n = 4) => { const out = [right]; for (const w of wrongs) if (out.length < n && !out.includes(w)) out.push(w); return out; };
const REG = ['ax', 'bx', 'cx', 'dx'];
const RI = { ax: 0, cx: 1, dx: 2, bx: 3, sp: 4, bp: 5, si: 6, di: 7 };

/* הרצה: מרכיבים, טוענים לזירה, ומריצים פקודה-פקודה עד סוף הקוד. מחזיר את המצב אחרי כל פקודה */
function run(src, opts = {}) {
  const code = A.assemble(src).bytes;
  const avoid = opts.avoid || [];
  let w, s;
  for (let tries = 0; tries < 40; tries++) {
    w = new E.War([{ name: 'q', code }, { name: 'idle', code: [0xEB, 0xFE] }], { seed: 1 + rnd(1e6), zombieSpeed: 1 });
    s = w.S.find(x => x.name === 'q');
    const far = a => w.S.every(x => { const d = (a - x.load) & 0xFFFF; return d >= x.size + 4 && d < 0x10000 - 0x40; });
    if (avoid.every(far)) break;
  }
  const end = s.load + code.length, steps = [];
  const snap = () => ({ R: Array.from(s.R), fl: s.fl, ip: s.ip, SR: Array.from(s.SR) });
  let guard = 0;
  while (s.alive && ((s.ip - s.load) & 0xFFFF) < code.length && guard++ < (opts.max || 3000)) {
    const at = (s.ip - s.load) & 0xFFFF; const before = snap();
    w.exec(s);
    steps.push({ at, before, after: snap() });
  }
  return { w, s, code, steps, load: s.load, mem: a => w.arena[a & 0xFFFF], word: a => w.arena[a & 0xFFFF] | (w.arena[(a + 1) & 0xFFFF] << 8) };
}
const reg = (r, name) => r.s.R[RI[name]];

/* שורות הקוד והשינוי אחרי כל אחת: טבלת מעקב להסבר */
function trace(src, r, show = ['ax', 'bx', 'cx', 'dx']) {
  const lines = src.split('\n').map(x => x.replace(/;.*/, '').trim()).filter(Boolean).filter(x => !/^\w+:$/.test(x));
  const rows = [];
  for (const st of r.steps.slice(0, 40)) {
    const ch = show.filter(n => st.before.R[RI[n]] !== st.after.R[RI[n]]).map(n => `${n.toUpperCase()}=${h(st.after.R[RI[n]])}`);
    const z = st.after.fl & E.ZF ? 1 : 0, c = st.after.fl & E.CF ? 1 : 0;
    rows.push([dis(r.code, st.at), ch.join(', ') || '—', `ZF=${z} CF=${c}`]);
  }
  return { lines, rows, cut: r.steps.length > 40 };
}
function dis(code, at) { try { return G.DIS ? G.DIS.dis(a => code[a] ?? 0xCC, at).t : '+' + at; } catch (e) { return '+' + at; } }

/* ---------- המחוללים ---------- */
const GEN = [];
const add = (id, cat, lvl, name, f) => GEN.push({ id, cat, lvl, name, f });

/* בסיסי מספרים */
add('h2d', 'num', 0, 'הקסה לעשרוני', () => { const big = rnd(3) === 0; const v = big ? 0x100 + rnd(0xF00) : rnd(256); const dg = h(v, big ? 3 : 2);
  const parts = dg.split('').map((d, i) => `${d}×${16 ** (dg.length - 1 - i)}`);
  return { q: `כמה זה ${dg}h בעשרוני?`, k: 'fill', a: [String(v)], ex: [`כל ספרה בהקסה שווה פי 16 מהספרה שמימינה.`, `${parts.join(' + ')} = ${v}`, `(A=10, B=11, C=12, D=13, E=14, F=15)`] }; });
add('d2h', 'num', 0, 'עשרוני להקסה', () => { const v = 10 + rnd(246);
  return { q: `כתבו את ${v} בהקסה (בלי h).`, k: 'fill', a: [h(v, 2).toLowerCase(), h(v, 1).toLowerCase(), '0' + h(v, 2).toLowerCase()], ex: [`מחלקים ב-16: ${v} = ${Math.floor(v / 16)}×16 + ${v % 16}.`, `${Math.floor(v / 16)} → ${h(Math.floor(v / 16), 1)}, ‏${v % 16} → ${h(v % 16, 1)}. התשובה: ${h(v, 2)}h.`] }; });
add('b2h', 'num', 0, 'בינארי להקסה', () => { const v = rnd(256); const b = v.toString(2).padStart(8, '0');
  return { q: `כתבו את ${b.slice(0, 4)} ${b.slice(4)}b בהקסה.`, k: 'fill', a: [h(v, 2).toLowerCase(), h(v, 1).toLowerCase()], ex: [`כל 4 ביטים הם ספרת הקסה אחת.`, `${b.slice(0, 4)} = ${parseInt(b.slice(0, 4), 2)} → ${h(v >> 4, 1)}`, `${b.slice(4)} = ${parseInt(b.slice(4), 2)} → ${h(v & 15, 1)}`, `התשובה: ${h(v, 2)}h.`] }; });
add('neg', 'num', 1, 'מספרים שליליים', () => { const n = 1 + rnd(20); const v = (256 - n) & 0xFF;
  if (rnd(2)) return { q: `איזה בייט מייצג ‎-${n} (בשיטת המשלים ל-2)? כתבו בהקסה.`, k: 'fill', a: [h(v, 2).toLowerCase()], ex: [`‎-${n} = 256 − ${n} = ${v} = ${h(v, 2)}h.`, `בדיקה: ${h(v, 2)}h + ${n} = 100h, והבייט עצמו מתאפס.`] };
  return { q: `הבייט ${h(v, 2)}h. כמה הוא שווה אם קוראים אותו כמספר עם סימן? (עשרוני, עם מינוס אם צריך)`, k: 'fill', a: ['-' + n], ex: [`הביט העליון דולק (${h(v, 2)}h ≥ 80h), ולכן זה מספר שלילי: ${v} − 256 = ‎-${n}.`] }; });

/* אוגרים וחשבון */
add('parts', 'reg', 0, 'AH, AL ו-AX', () => { const v = rnd(0x10000); const r = pick(['a', 'b', 'c', 'd']); const t = rnd(3);
  if (t === 0) return { q: `${r.toUpperCase()}X = ${hx(v)}. כמה זה ${r.toUpperCase()}H?`, k: 'fill', a: [h(v >> 8, 2).toLowerCase()], ex: [`${r.toUpperCase()}H הוא הבייט העליון: שתי הספרות השמאליות.`, `${hx(v)} → ${r.toUpperCase()}H=${h(v >> 8, 2)}, ${r.toUpperCase()}L=${h(v & 255, 2)}.`] };
  if (t === 1) return { q: `${r.toUpperCase()}X = ${hx(v)}. כמה זה ${r.toUpperCase()}L?`, k: 'fill', a: [h(v & 255, 2).toLowerCase()], ex: [`${r.toUpperCase()}L הוא הבייט התחתון: שתי הספרות הימניות.`] };
  const b = rnd(256); const src = `mov ${r}x, ${imm(v)}\nmov ${r}l, ${imm(b)}`; const R = run(src);
  return { q: `מה יהיה ב-${r.toUpperCase()}X?`, code: src, k: 'fill', a: [h(reg(R, r + 'x'), 4).toLowerCase()], ex: [`כתיבה ל-${r.toUpperCase()}L משנה רק את הבייט התחתון. הבייט העליון נשאר ${h(v >> 8, 2)}.`, `התשובה: ${hx(reg(R, r + 'x'))}.`], trace: trace(src, R) }; });
add('arith', 'reg', 0, 'מעקב: mov, add, sub, inc, dec', () => {
  const regs = shuffle(REG).slice(0, 2); const [x, y] = regs; const lines = [`mov ${x}, ${imm(rnd(0x200))}`, `mov ${y}, ${imm(rnd(0x100))}`];
  const ops = [() => `add ${x}, ${y}`, () => `sub ${x}, ${imm(1 + rnd(0x40))}`, () => `inc ${x}`, () => `dec ${y}`, () => `add ${y}, ${x}`, () => `mov ${y}, ${x}`, () => `xchg ${x}, ${y}`, () => `add ${x}, ${imm(rnd(0x100))}`];
  for (let i = 0; i < 2 + rnd(3); i++) lines.push(pick(ops)());
  const src = lines.join('\n'); const R = run(src); const ask = pick(regs);
  return { q: `מה יהיה ב-${ask.toUpperCase()} בסוף?`, code: src, k: 'fill', a: [h(reg(R, ask)).toLowerCase(), h(reg(R, ask), 1).toLowerCase()], ex: [`עוקבים שורה אחרי שורה. ‏mov מעתיק, ‏xchg מחליף, ‏add ו-sub משנים רק את היעד (השמאלי).`], trace: trace(src, R) }; });
add('bits', 'reg', 1, 'and, or, xor, shl, shr', () => { const v = rnd(256), m = rnd(256); const op = pick(['and', 'or', 'xor', 'shl', 'shr', 'not']);
  const src = op === 'not' ? `mov al, ${imm(v)}\nnot al` : /sh/.test(op) ? `mov al, ${imm(v)}\n${op} al, 1` : `mov al, ${imm(v)}\n${op} al, ${imm(m)}`;
  const R = run(src); const res = reg(R, 'ax') & 255; const b = x => x.toString(2).padStart(8, '0');
  const ex = op === 'not' ? [`not הופך כל ביט: ${b(v)} → ${b(res)}.`] : /sh/.test(op) ? [`${op} מזיז את כל הביטים במקום אחד ${op === 'shl' ? 'שמאלה (כמו כפול 2)' : 'ימינה (כמו חלקי 2)'}.`, `${b(v)} → ${b(res)}`] : [`${op} עובד ביט-ביט:`, `  ${b(v)}`, `${op} ${b(m)}`, `= ${b(res)}`, op === 'and' ? 'and: ‏1 רק אם שניהם 1.' : op === 'or' ? 'or: ‏1 אם לפחות אחד 1.' : 'xor: ‏1 אם הם שונים.'];
  return { q: `מה יהיה ב-AL? (הקסה)`, code: src, k: 'fill', a: [h(res, 2).toLowerCase(), h(res, 1).toLowerCase()], ex: [...ex, `בהקסה: ${h(res, 2)}h.`] }; });
add('wrap', 'reg', 1, 'גלישה', () => { const byte = rnd(2); const v = byte ? 0xF0 + rnd(16) : 0xFFF0 + rnd(16); const d = 1 + rnd(0x30);
  const src = byte ? `mov al, ${imm(v)}\nadd al, ${imm(d)}` : `mov ax, ${imm(v)}\nadd ax, ${imm(d)}`; const R = run(src); const res = byte ? reg(R, 'ax') & 255 : reg(R, 'ax'); const cf = R.s.fl & E.CF ? 1 : 0;
  const askCF = rnd(3) === 0;
  return { q: askCF ? 'מה יהיה הדגל CF אחרי החיבור? (0 או 1, ולחשוב למה)' : `מה יהיה ב-${byte ? 'AL' : 'AX'}? (הקסה)`, code: src, k: 'fill', a: askCF ? [String(cf)] : [h(res, byte ? 2 : 4).toLowerCase(), h(res, 1).toLowerCase()],
    ex: [`${byte ? 'AL הוא 8 ביטים: עד FFh' : 'AX הוא 16 ביטים: עד FFFFh'}. מה שעובר את זה נחתך, כמו מד-מרחק שחוזר ל-0.`, `${hx(v)} + ${hx(d)} = ${hx(v + d)} → נשאר ${hx(res, byte ? 2 : 4)}. ‏CF=1 מסמן שהייתה גלישה.`] }; });

/* זרימה */
add('jcc', 'flow', 1, 'cmp וקפיצה', () => { const a = rnd(0x100), near = rnd(3) === 0; const b = near ? a : rnd(0x100); const j = pick(['jz', 'jnz', 'ja', 'jb', 'jae', 'jbe']);
  const src = `mov ax, ${imm(a)}\ncmp ax, ${imm(b)}\n${j} yes\nmov bx, 1\njmp done\nyes: mov bx, 2\ndone: nop`; const R = run(src); const jumped = reg(R, 'bx') === 2;
  const meaning = { jz: 'שווים (ZF=1)', jnz: 'שונים (ZF=0)', ja: 'גדול, בלי סימן (CF=0 וגם ZF=0)', jb: 'קטן, בלי סימן (CF=1)', jae: 'גדול או שווה (CF=0)', jbe: 'קטן או שווה (CF=1 או ZF=1)' }[j];
  const z = a === b ? 1 : 0, c = a < b ? 1 : 0;
  return { q: 'מה יהיו ZF ו-CF מיד אחרי ה-cmp? כתבו כך: ZF,CF (למשל 0,1). אחר כך ההסבר יראה אם הייתה קפיצה.', code: src, k: 'fill', a: [`${z},${c}`, `${z} ${c}`, `${z}${c}`], ex: [`cmp מחשב ${hx(a)} − ${hx(b)} בלי לשמור, ורק מעדכן דגלים: ZF=${z}, CF=${c}.`, `${j} קופץ אם ${meaning}.`, jumped ? 'כאן התנאי מתקיים, ולכן קופצים.' : 'כאן התנאי לא מתקיים, ולכן ממשיכים לשורה הבאה.'] }; });
add('loop', 'flow', 1, 'לולאות', () => { const n = 1 + rnd(9), k = 1 + rnd(9), a = rnd(20); const t = rnd(3);
  if (t === 2) { const src = `mov cx, 0\nmov ax, 0\nl: inc ax\nloop l`; return { q: 'כמה פעמים תרוץ השורה inc ax? (עשרוני)', code: src, k: 'fill', a: ['65536', '65,536'], ex: ['loop קודם מקטין את CX ב-1, ואז בודק אם CX שונה מ-0.', 'CX=0 → אחרי ההקטנה FFFFh, שזה לא 0, וממשיכים. הלולאה תרוץ 65,536 פעמים.', 'זה מלכודת נפוצה: לולאה עם CX=0 היא הכי ארוכה שיש.'] }; }
  const src = `mov cx, ${n}\nmov ax, ${a}\nl: add ax, ${k}\nloop l`; const R = run(src);
  return { q: t ? `מה יהיה ב-AX בסוף? (עשרוני)` : `כמה פעמים תרוץ השורה add?`, code: src, k: 'fill', a: [t ? String(reg(R, 'ax')) : String(n)], ex: [`loop מקטין את CX ב-1 וקופץ אם CX עדיין לא 0. מתחילים מ-CX=${n}, אז הגוף רץ ${n} פעמים.`, t ? `AX = ${a} + ${n}×${k} = ${a + n * k}.` : ''].filter(Boolean) }; });

/* זיכרון ומחסנית */
add('stack', 'mem', 1, 'push ו-pop', () => { const vals = [rnd(0x100), rnd(0x100), rnd(0x100)]; const order = shuffle(['ax', 'bx', 'cx']);
  const src = `mov ax, ${imm(vals[0])}\nmov bx, ${imm(vals[1])}\nmov cx, ${imm(vals[2])}\npush ax\npush bx\npush cx\npop ${order[0]}\npop ${order[1]}\npop ${order[2]}`; const R = run(src); const ask = pick(['ax', 'bx', 'cx']);
  return { q: `מה יהיה ב-${ask.toUpperCase()} בסוף?`, code: src, k: 'fill', a: [h(reg(R, ask)).toLowerCase(), h(reg(R, ask), 1).toLowerCase()], ex: ['מחסנית היא ערימת צלחות: מה שנכנס אחרון יוצא ראשון.', `נכנסו לפי הסדר: AX, ‏BX, ‏CX. יוצאים בסדר הפוך: קודם הערך של CX, אחר כך של BX, ואחרון של AX.`, `pop ${order[0]} מקבל את ${hx(vals[2])}, ‏pop ${order[1]} את ${hx(vals[1])}, ‏pop ${order[2]} את ${hx(vals[0])}.`], trace: trace(src, R) }; });
add('sp', 'mem', 1, 'SP אחרי push', () => { const n = 1 + rnd(4), m = rnd(n + 1); const src = Array(n).fill('push ax').concat(Array(m).fill('pop bx')).join('\n'); const R = run(src);
  return { q: 'SP מתחיל ב-0800h. כמה יהיה SP בסוף? (הקסה)', code: src, k: 'fill', a: [h(reg(R, 'sp')).toLowerCase(), h(reg(R, 'sp'), 1).toLowerCase()], ex: ['כל push מוריד את SP ב-2 (המחסנית גדלה כלפי מטה). כל pop מעלה ב-2.', `${hx(0x800)} − ${n}×2 + ${m}×2 = ${hx(reg(R, 'sp'))}.`] }; });
add('endian', 'mem', 1, 'Little Endian', () => { const v = 0x100 + rnd(0xFF00); const adr = 0x2000 + rnd(0x40) * 0x100; const hi = rnd(2);
  const src = `mov word [${imm(adr)}], ${imm(v)}\nmov al, [${imm(adr + hi)}]`; const R = run(src, { avoid: [adr] }); const al = reg(R, 'ax') & 255;
  return { q: 'מה יהיה ב-AL? (הקסה)', code: src, k: 'fill', a: [h(al, 2).toLowerCase(), h(al, 1).toLowerCase()], ex: ['מילה (2 בייטים) נשמרת בזיכרון "הפוך": הבייט הקטן בכתובת הנמוכה. זה Little Endian.', `${hx(v)} נשמר כ: [${hx(adr)}]=${h(v & 255, 2)}, ‏[${hx(adr + 1)}]=${h(v >> 8, 2)}.`, `קוראים בייט מ-${hx(adr + hi)}: ‏${hx(al, 2)}.`] }; });
add('addr', 'mem', 1, 'לאן כותבים', () => { const bx = 0x3000 + rnd(0x20) * 0x100, si = rnd(0x40), d = rnd(0x20); const src = `mov bx, ${imm(bx)}\nmov si, ${imm(si)}\nmov byte [bx+si+${imm(d)}], 0CCh`; const t = (bx + si + d) & 0xFFFF;
  return { q: 'לאיזו כתובת בזירה נכתב ה-CCh? (הקסה)', code: src, k: 'fill', a: [h(t).toLowerCase(), h(t, 1).toLowerCase()], ex: ['[bx+si+k] היא סכום: ‏BX ועוד SI ועוד המספר.', `${hx(bx)} + ${hx(si)} + ${hx(d)} = ${hx(t)}.`] }; });
add('stos', 'mem', 2, 'stosw ו-DI', () => { const di = 0x4000 + rnd(0x80) * 0x10, n = 1 + rnd(4), back = rnd(3) === 0; const src = `push ds\npop es\nmov di, ${imm(di)}\n${back ? 'std\n' : ''}mov ax, 0CCCCh\n` + Array(n).fill('stosw').join('\n'); const R = run(src, { avoid: [di, di - 16] });
  return { q: `כמה יהיה DI בסוף? (הקסה)`, code: src, k: 'fill', a: [h(reg(R, 'di')).toLowerCase(), h(reg(R, 'di'), 1).toLowerCase()], ex: ['stosw כותב את AX ל-ES:DI, ואז מזיז את DI ב-2.', back ? 'std הדליק את דגל הכיוון (DF=1), אז DI יורד.' : 'DF=0 (ברירת המחדל), אז DI עולה.', `${hx(di)} ${back ? '−' : '+'} ${n}×2 = ${hx(reg(R, 'di'))}.`] }; });
add('seg', 'mem', 2, 'מקטע והיסט', () => { const seg = 0x1000 - 8 + rnd(16), ar = 0x100 + rnd(0xFE00); const phys = 0x10000 + ar, off = phys - seg * 16;
  return { q: `CS=${hx(seg)}, ‏IP=${hx(off)}. לאיזה היסט בזירה זה מצביע? (הזירה היא המקטע 1000h)`, k: 'fill', a: [h(ar).toLowerCase(), h(ar, 1).toLowerCase()], ex: ['כתובת אמיתית = מקטע × 16 + היסט.', `${hx(seg)}×16 + ${hx(off)} = ${hx(phys, 5)}.`, `הזירה מתחילה ב-10000h, אז ההיסט בזירה הוא ${hx(phys, 5)} − 10000h = ${hx(ar)}.`] }; });

/* קידוד */
const ENC = ['nop', 'inc ax', 'dec bx', 'push ax', 'pop cx', 'stosw', 'stosb', 'movsw', 'lodsw', 'cld', 'std', 'xchg ax, bx', 'jmp $', 'mov ax, 1234h', 'mov bx, 0CCCCh', 'mov al, 0CCh', 'int 86h', 'int 87h', 'add ax, bx', 'mov [bx], al', 'mov [bx], ax', 'rep stosw', 'call far [bx]', 'jmp ax', 'jmp bx', 'push cs', 'pop es', 'ret'];
const bytesOf = s => A.assemble(s).bytes;
const bstr = b => b.map(x => h(x, 2)).join(' ');
add('enc', 'enc', 1, 'פקודה לבייטים', () => { const s = pick(ENC); const b = bytesOf(s); const wr = [];
  if (b.length > 1) wr.push(bstr(b.slice().reverse())); wr.push(bstr(bytesOf(pick(ENC.filter(x => x !== s))))); wr.push(bstr(bytesOf(pick(ENC.filter(x => x !== s))))); wr.push(bstr(b.map((x, i) => i === 0 ? (x ^ 1) : x)));
  return { q: `כתבו את הבייטים של «${s}» בהקסה, עם רווח בין בייט לבייט.`, k: 'fill', a: [bstr(b).toLowerCase()], ex: [`${s} → ${bstr(b)} (${b.length} ${b.length === 1 ? 'בייט' : 'בייטים'}).`, b.length >= 3 ? 'מספר של 16 ביט נכתב Little Endian: הבייט הקטן קודם.' : 'שווה לזכור את הקידודים הקצרים: מהם בונים שורדים ומחפשים חתימות.'] }; });
add('dec', 'enc', 1, 'בייטים לפקודה', () => { const s = pick(ENC); const b = bytesOf(s); const others = shuffle(ENC.filter(x => bstr(bytesOf(x)) !== bstr(b))).slice(0, 3);
  return { q: `כתבו את הפקודה שהבייטים שלה הם ${bstr(b)}.`, k: 'fill', a: [s], chk: v => { try { return bstr(A.assemble(v).bytes) === bstr(b); } catch (e) { return false; } }, ex: [`${bstr(b)} = ${s}. (כל כתיב שהאסמבלר הופך לאותם בייטים מתקבל.)`] }; });
add('len', 'enc', 1, 'אורך פקודה', () => { const s = pick(ENC); const n = bytesOf(s).length;
  return { q: `כמה בייטים תופסת «${s}»?`, k: 'fill', a: [String(n)], ex: [`${s} → ${bstr(bytesOf(s))}: ‏${n}.`] }; });

/* הזירה */
const KILL = [['db 0CCh', 'db 0CCh', true, 'CCh הוא int 3: פסיקה שהמנוע לא מתיר. בגלל זה הזירה מתמלאת בו.'], ['nop', 'nop', false, '90h לא עושה כלום, וזה חוקי.'], ['db 26h, 90h', 'db 26h, 90h', true, 'קידומת סגמנט (26h=ES:) פוסלת במנוע.'], ['db 9Bh, 90h', 'db 9Bh, 90h', true, '9Bh בודד (WAIT) פוסל. רק 9B 9B הוא NRG.'], ['db 9Bh, 9Bh', 'db 9Bh, 9Bh', false, 'שני 9Bh ברצף הם NRG: מוסיפים אנרגיה.'], ['int 21h', 'int 21h', true, 'רק int 86h ו-int 87h מותרים.'], ['int 86h', 'int 86h', false, 'הפצצה הכבדה: מותרת (פעמיים במשחקון).'], ['hlt (F4h)', 'db 0F4h', true, 'hlt פוסל.'], ['imul bx', 'imul bx', true, 'imul פוסל במנוע הזה.'], ['mul bx', 'mul bx', false, 'mul מותר.'], ['push cs', 'push cs', false, 'מותר: שומר את CS במחסנית.'], ['in al, 60h (E4h 60h)', 'db 0E4h, 60h', true, 'פקודות חומרה (in/out) פוסלות.'], ['db 0Fh', 'db 0Fh', true, '0Fh הוא קידומת של פקודות 286 ומעלה: פוסל.'], ['xchg ax, ax (87 C0)', 'db 87h, 0C0h', false, '87 C0: חוקי, כמו nop של 2 בייטים.'], ['aaa (37h)', 'db 37h', true, 'aaa פוסל במנוע.'], ['daa (27h)', 'db 27h', true, 'daa פוסל במנוע.'], ['cld', 'cld', false, 'מותר: מכבה את דגל הכיוון.'], ['db 0C1h, 0E0h, 2', 'db 0C1h, 0E0h, 2', true, 'C1h (הזזה במספר, של 186) פוסל. ב-8086 מזיזים ב-1 או ב-CL.']];
add('kill', 'arena', 0, 'מה פוסל שורד', () => { const safe = shuffle(KILL.filter(x => !x[2])); const bad = KILL.filter(x => x[2]); const lines = safe.slice(0, 3).map(x => x); const k = rnd(4); if (k < 3) lines[k] = pick(bad);
  const killAt = lines.findIndex(x => x[2]); const ans = killAt < 0 ? 0 : killAt + 1;
  return { q: 'שורד מריץ את שלוש השורות לפי הסדר. באיזו שורה הוא נפסל? (1, 2 או 3. אם אף אחת לא פוסלת: 0)', code: lines.map((x, i) => `${x[0]}`).join('\n'), k: 'fill', a: [String(ans)], ex: lines.map((x, i) => `שורה ${i + 1}: ${x[0]}: ${x[3]}`) }; });
add('load', 'arena', 0, 'מה יש באוגרים בהתחלה', () => { const L = 0x1000 + rnd(0xE000); const t = pick([['AX', h(L)], ['IP', h(L)], ['BX', '0'], ['CX', '0'], ['DI', '0'], ['CS', '1000'], ['DS', '1000'], ['SP', '800']]);
  return { q: `שורד נטען בכתובת ${hx(L)}. מה יש ב-${t[0]} לפני הפקודה הראשונה? (הקסה)`, k: 'fill', a: [t[1].toLowerCase(), t[1].toLowerCase().replace(/^0+(?=.)/, '')], ex: ['בהתחלה: AX=IP=כתובת הטעינה. ‏BX, ‏CX, ‏DX, ‏SI, ‏DI, ‏BP ודגלים: 0. ‏CS=DS=הזירה. ‏ES=הזיכרון המשותף (1024 בייטים). ‏SS:SP=מחסנית פרטית של 2048 בייטים.'] }; });
add('bomb', 'arena', 1, 'לאן נופלת הפצצה', () => { const L = 0x1000 + rnd(0xD0) * 0x100 + rnd(0x100), step = pick([2, 4, 8, 16]), k = 1 + rnd(6);
  const src = `start:\nmov bx, ax\nadd bx, end-start\nmov al, 0CCh\nbomb:\nmov [bx], al\nadd bx, ${step}\njmp bomb\nend:`; const len = bytesOf(src).length; const t = (L + len + step * (k - 1)) & 0xFFFF;
  return { q: `השורד נטען בכתובת ${hx(L)}. באיזו כתובת נופלת הפצצה מספר ${k}? (הקסה)`, code: src, k: 'fill', a: [h(t).toLowerCase(), h(t, 1).toLowerCase()], ex: [`בהתחלה AX=${hx(L)}. אורך הקוד ${len} בייטים, אז BX מתחיל ב-${hx(L + len)}: מיד אחרי השורד.`, `כל סיבוב: פצצה, ואז BX += ${step}. הפצצה ה-${k}: ‏${hx(L + len)} + ${k - 1}×${step} = ${hx(t)}.`] }; });
add('selfhit', 'arena', 2, 'האם יפגע בעצמו', () => { const step = pick([2, 4, 8, 16, 32]); const src = `start:\nmov bx, ax\nadd bx, end-start\nmov al, 0CCh\nbomb:\nmov [bx], al\nadd bx, ${step}\njmp bomb\nend:`; const len = bytesOf(src).length;
  // הלולאה היא 7 הבייטים האחרונים. אחרי סיבוב שלם (64K) BX חוזר; נפגע אם אחת מכתובות הלולאה מקבלת פצצה
  const loopStart = len - 7; let hit = false; for (let o = loopStart; o < len; o++) if (((o - len) % step + step) % step === 0) hit = true; if (65536 % step) hit = true;
  let first = 0; for (let o = loopStart; o < len; o++) if (((o - len) % step + step) % step === 0) { first = o; break; }
  return { q: `אורך השורד ${len} בייטים, והלולאה היא 7 הבייטים האחרונים (היסטים ${loopStart} עד ${len - 1}). הפצצות מתחילות בהיסט ${len} וקופצות ${step}. אחרי שהן מקיפות את הזירה, באיזה היסט בלולאה תיפול הפצצה הראשונה? (עשרוני. אם אף אחד: 0)`, code: src, k: 'fill', a: [String(first)],
    ex: [`הלולאה (mov [bx],al; add bx,${step}; jmp) היא 7 בייטים, בהיסטים ${loopStart}–${len - 1}. הפצצות נופלות בהיסטים ${len}, ${len}+${step}, ...`, 65536 % step ? `${step} לא מחלק את 65,536, אז אחרי סיבוב BX מגיע לכל מקום, כולל הלולאה.` : `${step} מחלק את 65,536, אז BX חוזר תמיד לאותם מקומות: היסטים ששקולים ל-${len} מודולו ${step}.`, first ? `הראשונה נופלת בהיסט ${first}:` + ' אחת מהפצצות נופלת בתוך הלולאה: השורד פוגע בקוד של עצמו. לפעמים הוא מת מיד, ולפעמים הפקודה רק משתנה (למשל 88 07 הופך ל-88 CC), והשורד ממשיך לעשות משהו אחר.' : 'אף אחד מהם לא נופל בתוך הלולאה, אז הוא בטוח מעצמו.'] }; });

const CATS = [['num', 'בסיסי מספרים'], ['reg', 'אוגרים וחשבון'], ['flow', 'קפיצות ולולאות'], ['mem', 'זיכרון ומחסנית'], ['enc', 'קידוד'], ['arena', 'הזירה']];
function make(g) { for (let t = 0; t < 5; t++) { try { const q = g.f(); q.gen = g.id; q.name = g.name; return q; } catch (e) { if (t === 4) throw e; } } }

/* בדיקת קוד שכתבו: מרכיבים, מריצים במנוע, ובודקים את התוצאה לפי spec:
   pre: {ax:.., bx:.., mem:{כתובת:[בייטים]}}, regs: {ax:ערך}, mem: {כתובת:[בייטים]}, flags: {ZF:1}, forbid: ['mov'], maxBytes, maxSteps, alive */
function check(src, spec = {}) {
  let code; try { code = A.assemble(src).bytes; } catch (e) { return { ok: false, msg: 'שגיאת הרכבה' + (e.line ? ` בשורה ${e.line}` : '') + ': ' + e.message }; }
  if (!code.length) return { ok: false, msg: 'אין קוד.' };
  const clean = src.toLowerCase().replace(/;.*$/gm, '');
  for (const f of spec.forbid || []) if (new RegExp('\\b' + f + '\\b').test(clean)) return { ok: false, msg: `בתרגיל הזה אסור להשתמש ב-${f}.` };
  if (spec.maxBytes && code.length > spec.maxBytes) return { ok: false, msg: `הקוד ${code.length} בייטים. המגבלה: ${spec.maxBytes}.` };
  const memAddrs = Object.keys(Object.assign({}, spec.mem || {}, (spec.pre || {}).mem || {})).map(Number);
  let w, s;
  for (let t = 0; t < 40; t++) { w = new E.War([{ name: 'me', code }, { name: 'idle', code: [0xEB, 0xFE] }], { seed: 1 + rnd(1e6), zombieSpeed: 1 }); s = w.S.find(x => x.name === 'me');
    const far = a => w.S.every(x => { const d = (a - x.load) & 0xFFFF; return d >= x.size + 8 && d < 0x10000 - 0x40; }); if (memAddrs.every(far)) break; }
  const pre = spec.pre || {};
  for (const [a, bytes] of Object.entries(spec.mem || {})) bytes.forEach((v, i) => { w.arena[(+a + i) & 0xFFFF] = 0; });
  for (const k of Object.keys(pre)) if (k in RI) s.R[RI[k]] = pre[k] & 0xFFFF;
  if (pre.mem) for (const a of Object.keys(pre.mem)) pre.mem[a].forEach((v, i) => { w.arena[(+a + i) & 0xFFFF] = v; });
  if (pre.es === 'arena') s.SR[0] = s.SR[1];
  if (pre.shared) for (const a of Object.keys(pre.shared)) pre.shared[a].forEach((v, i) => { w.M[s.sh + +a + i] = v; });
  const max = spec.maxSteps || 5000; let n = 0;
  while (s.alive && ((s.ip - s.load) & 0xFFFF) < code.length && n++ < max) w.exec(s);
  const notes = [];
  if (spec.alive !== false && !s.alive) return { ok: false, msg: `השורד נפסל: ${s.why}.` };
  if (n >= max && spec.mustEnd) return { ok: false, msg: `הקוד לא הסתיים אחרי ${max} פקודות. אולי לולאה אינסופית?` };
  let ok = true;
  for (const [r, v] of Object.entries(spec.regs || {})) { const got = s.R[RI[r]]; if (got !== (v & 0xFFFF)) { ok = false; notes.push(`${r.toUpperCase()} יצא ${h(got)}h, וצריך ${h(v)}h.`); } }
  for (const [a, bytes] of Object.entries(spec.mem || {})) bytes.forEach((v, i) => { const ad = (+a + i) & 0xFFFF, got = w.arena[ad]; if (got !== v) { ok = false; if (notes.length < 4) notes.push(`בכתובת ${h(ad)}h יש ${h(got, 2)}h, וצריך ${h(v, 2)}h.`); } });
  for (const [f, v] of Object.entries(spec.flags || {})) { const got = s.fl & E[f] ? 1 : 0; if (got !== v) { ok = false; notes.push(`${f} יצא ${got}, וצריך ${v}.`); } }
  if (spec.ip !== undefined) { /* לא בשימוש */ }
  return { ok, msg: ok ? 'הקוד עבר את הבדיקה במנוע.' : notes.join(' '), bytes: code.length, steps: n };
}
G.GEN = { list: GEN, cats: CATS, make, run, check };
})(typeof window !== 'undefined' ? window : globalThis);
