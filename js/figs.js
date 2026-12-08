/* שרטוטים טכניים (SVG) לשיעורים. כל שרטוט מקבל פרמטרים ומחזיר SVG בצבעי האתר. */
(function (G) {
'use strict';
const P = ['#9C95B8', '#7DB4EA', '#E98AA3', '#6FC7AA', '#A99BF5', '#EBB04E'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" font-size="${o.fs || 14}" font-weight="${o.fw || 500}" fill="${o.c || 'currentColor'}" ${o.mono ? 'font-family="IBM Plex Mono, ui-monospace, monospace" direction="ltr"' : 'font-family="Assistant, system-ui, sans-serif"'} ${o.op ? `opacity="${o.op}"` : ''}>${esc(s)}</text>`;
const svg = (w, h, body, label) => `<svg class="fig" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label || '')}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const box = (x, y, w, h, fill, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 10}" fill="${fill}" ${o.stroke ? `stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''} ${o.op ? `fill-opacity="${o.op}"` : ''}/>`;
const arrow = (x1, y1, x2, y2, c = 'currentColor') => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="2" fill="none" marker-end="url(#ah)" opacity=".7"/>`;
const defs = `<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="currentColor"/></marker></defs>`;
const F = {};

/* רצועת זיכרון: תאים עם כתובת מעל וערך בפנים. cells: [[כתובת, ערך, הדגשה?, תווית?]] */
F.mem = ({ cells, title, note }) => { const n = cells.length, cw = 74, W = n * cw + 40, H = 150;
  let b = defs + (title ? T(W / 2, 22, title, { fw: 600 }) : '');
  cells.forEach(([a, v, hl, lab], i) => { const x = 20 + (n - 1 - i) * cw; // מימין לשמאל? לא: כתובות עולות משמאל לימין כמו בזיכרון
    const X = 20 + i * cw; b += T(X + cw / 2 - 2, 48, a, { mono: 1, fs: 12, op: .6 }) + box(X, 56, cw - 6, 46, hl ? P[hl % 6] : 'var(--wash)', { stroke: hl ? 'none' : 'var(--line)', op: hl ? .55 : 1 }) + T(X + cw / 2 - 3, 85, v, { mono: 1, fs: 17, fw: 600 }) + (lab ? T(X + cw / 2 - 3, 124, lab, { fs: 12, op: .75 }) : ''); });
  if (note) b += T(W / 2, 144, note, { fs: 12, op: .7 });
  return svg(W, H, b, title); };

/* אוגר 16 ביט: AX מחולק ל-AH ו-AL */
F.reg = ({ name = 'AX', v = 0x1234 }) => { const hi = (v >> 8).toString(16).toUpperCase().padStart(2, '0'), lo = (v & 255).toString(16).toUpperCase().padStart(2, '0'); const n = name[0];
  const b = T(210, 26, `${name} = ${hi}${lo}h`, { mono: 1, fs: 18, fw: 700 }) + box(60, 44, 300, 70, 'var(--wash)', { stroke: 'var(--line)' }) + box(64, 48, 144, 62, P[1], { op: .45, r: 8 }) + box(212, 48, 144, 62, P[3], { op: .45, r: 8 }) +
    T(136, 88, hi, { mono: 1, fs: 26, fw: 700 }) + T(284, 88, lo, { mono: 1, fs: 26, fw: 700 }) + T(136, 136, `${n}H: הבייט העליון`, { fs: 13 }) + T(284, 136, `${n}L: הבייט התחתון`, { fs: 13 });
  return svg(420, 150, b, `${name} מחולק לשני בייטים`); };

/* ביטים של בייט, עם משקלים */
F.bits = ({ v = 0xB5 }) => { const bits = v.toString(2).padStart(8, '0'); let b = '';
  for (let i = 0; i < 8; i++) { const x = 20 + i * 52, on = bits[i] === '1'; b += T(x + 23, 22, String(2 ** (7 - i)), { fs: 12, op: .6 }) + box(x, 30, 46, 46, on ? P[4] : 'var(--wash)', { stroke: on ? 'none' : 'var(--line)', op: on ? .6 : 1, r: 8 }) + T(x + 23, 60, bits[i], { mono: 1, fs: 20, fw: 700 }); }
  const sum = [...bits].map((c, i) => c === '1' ? 2 ** (7 - i) : 0).filter(Boolean).join(' + ');
  b += T(228, 100, `${sum} = ${v} = ${v.toString(16).toUpperCase()}h`, { mono: 1, fs: 13 });
  b += `<path d="M20 112 H222 M226 112 H428" stroke="${P[2]}" stroke-width="3" opacity=".6"/>` + T(121, 132, `ספרת הקסה ${(v >> 4).toString(16).toUpperCase()}`, { fs: 12 }) + T(327, 132, `ספרת הקסה ${(v & 15).toString(16).toUpperCase()}`, { fs: 12 });
  return svg(448, 140, b, 'שמונה ביטים של בייט'); };

/* המחסנית: צלחות. items מלמטה למעלה, sp מצביע על העליונה */
F.stack = ({ items = ['0005', '0007'], title = 'המחסנית אחרי push 5, push 7' }) => { const H = 70 + items.length * 44 + 30; let b = defs + T(170, 22, title, { fw: 600 });
  items.forEach((v, i) => { const y = H - 40 - (i + 1) * 44; b += box(80, y, 160, 38, P[(i + 1) % 6], { op: .5 }) + T(160, y + 25, v, { mono: 1, fs: 17, fw: 600 }) + T(300, y + 24, `${(0x800 - (i + 1) * 2).toString(16).toUpperCase().padStart(4, '0')}h`, { mono: 1, fs: 12, op: .6 }); });
  const top = H - 40 - items.length * 44; b += T(28, top + 24, 'SP', { mono: 1, fw: 700 }) + arrow(44, top + 19, 76, top + 19);
  b += `<path d="M70 ${H - 34} H250" stroke="currentColor" stroke-width="3" opacity=".25"/>` + T(160, H - 12, 'תחתית: SP התחיל ב-0800h', { fs: 12, op: .7 });
  return svg(360, H, b, title); };

/* הזירה: 64KB עם שורדים במקומות אקראיים */
F.arena = ({ s = [[0x1A00, 'שורד 1', 1], [0x5200, 'שורד 2', 2], [0x9E00, 'זומבי', 5], [0xD400, 'שורד 3', 3]] }) => { const W = 640, x0 = 20, w = 600; let b = defs + box(x0, 40, w, 46, 'var(--board)', { r: 12 });
  for (let i = 0; i <= 16; i++) b += `<path d="M${x0 + i * w / 16} 86 v6" stroke="currentColor" opacity=".3"/>`;
  s.forEach(([a, n, c]) => { const x = x0 + a / 65536 * w; b += box(x, 44, 10, 38, P[c], { r: 3 }) + T(x + 5, 116, n, { fs: 12 }) + T(x + 5, 132, a.toString(16).toUpperCase().padStart(4, '0') + 'h', { mono: 1, fs: 11, op: .6 }); });
  b += T(x0, 26, '0000h', { mono: 1, fs: 12, a: 'start' }) + T(x0 + w, 26, 'FFFFh', { mono: 1, fs: 12, a: 'end' }) + T(W / 2, 26, 'הזירה: 65,536 בייטים, כולם מתחילים כ-CCh', { fs: 13, fw: 600 });
  return svg(W, 144, b, 'מפת הזירה'); };

/* מקטע והיסט */
F.seg = ({ seg = 0x1000, off = 0x0123 }) => { const phys = seg * 16 + off; const hx = (v, n = 4) => v.toString(16).toUpperCase().padStart(n, '0');
  const b = box(20, 30, 150, 54, P[1], { op: .45 }) + T(95, 64, `${hx(seg)}0`, { mono: 1, fs: 20, fw: 700 }) + T(95, 104, `מקטע ×16 (${hx(seg)}h)`, { fs: 12 }) + T(195, 66, '+', { fs: 26, fw: 700 }) +
    box(220, 30, 150, 54, P[3], { op: .45 }) + T(295, 64, ` ${hx(off)}`, { mono: 1, fs: 20, fw: 700 }) + T(295, 104, 'היסט', { fs: 12 }) + T(395, 66, '=', { fs: 26, fw: 700 }) +
    box(420, 30, 170, 54, P[4], { op: .5 }) + T(505, 64, hx(phys, 5), { mono: 1, fs: 20, fw: 700 }) + T(505, 104, 'כתובת אמיתית', { fs: 12 });
  return svg(610, 120, b, 'מקטע והיסט'); };

/* פקודה = בייטים (Little Endian) */
F.enc = ({ ins = 'mov ax, 1234h', bytes = ['B8', '34', '12'], labels = ['mov ax', 'הבייט הקטן', 'הבייט הגדול'] }) => { const n = bytes.length, W = Math.max(380, 60 + n * 96); let b = T(W / 2, 26, ins, { mono: 1, fs: 18, fw: 700 });
  bytes.forEach((x, i) => { const X = (W - n * 96) / 2 + i * 96; b += box(X, 44, 86, 52, P[(i + 1) % 6], { op: .45 }) + T(X + 43, 78, x, { mono: 1, fs: 22, fw: 700 }) + T(X + 43, 118, labels[i] || '', { fs: 12 }); });
  return svg(W, 132, b, 'קידוד פקודה'); };

/* לולאה עם מונה */
F.loop = ({ n = 3 }) => { let b = defs + box(150, 20, 220, 44, P[3], { op: .45 }) + T(260, 48, 'add ax, 5', { mono: 1, fs: 16, fw: 600 }) + box(150, 92, 220, 44, P[4], { op: .45 }) + T(260, 120, 'loop: CX = CX − 1', { mono: 1, fs: 15, fw: 600 }) +
    arrow(260, 64, 260, 90) + `<path d="M150 114 C70 114 70 42 146 42" stroke="currentColor" stroke-width="2" fill="none" marker-end="url(#ah)" opacity=".7"/>` + T(70, 82, 'CX ≠ 0: חוזרים', { fs: 12 }) + arrow(260, 136, 260, 166) + T(260, 182, 'CX = 0: ממשיכים הלאה', { fs: 12 });
  for (let i = 0; i < n; i++) b += `<circle cx="${420 + i * 26}" cy="70" r="10" fill="${P[2]}" opacity=".6"/>`; b += T(420 + (n - 1) * 13, 100, `CX=${n}: ${n} סיבובים`, { fs: 12 });
  return svg(540, 192, b, 'לולאה עם CX'); };

/* קפיצה מותנית */
F.jcc = () => { const b = defs + box(170, 16, 200, 40, P[1], { op: .45 }) + T(270, 42, 'cmp ax, 5', { mono: 1, fs: 16, fw: 600 }) + arrow(270, 56, 270, 78) +
    `<path d="M270 80 L350 112 L270 144 L190 112z" fill="${P[5]}" fill-opacity=".45"/>` + T(270, 117, 'ZF = 1 ?', { mono: 1, fs: 14, fw: 600 }) +
    arrow(350, 112, 430, 112) + T(390, 104, 'כן', { fs: 12 }) + box(432, 92, 96, 40, P[3], { op: .45 }) + T(480, 117, 'jz: קופצים', { fs: 13 }) +
    arrow(270, 144, 270, 172) + T(282, 162, 'לא', { fs: 12, a: 'start' }) + box(190, 174, 160, 40, 'var(--wash)', { stroke: 'var(--line)' }) + T(270, 199, 'השורה הבאה', { fs: 13 });
  return svg(540, 224, b, 'cmp וקפיצה מותנית'); };

/* מפציץ: פצצות כל step מאחרי הקוד */
F.bomber = ({ step = 4 }) => { let b = defs; const x0 = 20; for (let i = 0; i < 26; i++) { const isCode = i < 4; const bomb = !isCode && (i - 4) % step === 0;
    b += box(x0 + i * 23, 40, 20, 36, isCode ? P[1] : bomb ? P[2] : 'var(--wash)', { r: 4, op: isCode ? .6 : bomb ? .7 : 1, stroke: isCode || bomb ? 'none' : 'var(--line)', sw: 1 }); if (bomb) b += T(x0 + i * 23 + 10, 64, 'CC', { mono: 1, fs: 9, fw: 700 }); }
  b += T(x0 + 46, 96, 'הקוד', { fs: 12 }) + T(330, 26, `פצצה כל ${step} בייטים, מיד אחרי הקוד`, { fs: 13, fw: 600 }) + arrow(x0 + 100, 108, x0 + 400, 108); b += T(x0 + 250, 126, 'BX מתקדם', { fs: 12 });
  return svg(640, 136, b, 'מפציץ'); };

G.FIGS = { get: (k, o = {}) => F[k] ? F[k](o) : '' };
})(typeof window !== 'undefined' ? window : globalThis);
