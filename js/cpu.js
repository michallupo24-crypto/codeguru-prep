/* מנוע זירה בסגנון קודגורו אקסטרים: אסמבלר + מעבד 8086 (תת-קבוצה רחבה) + זירה.
   נכתב לפי החוקים המפורסמים באתר קודגורו (tech3, tech4). זה מנוע תרגול, לא המנוע הרשמי. */
(function (G) {
'use strict';
const R16 = ['ax', 'cx', 'dx', 'bx', 'sp', 'bp', 'si', 'di'];
const R8 = ['al', 'cl', 'dl', 'bl', 'ah', 'ch', 'dh', 'bh'];
const SR = ['es', 'cs', 'ss', 'ds'];
const ALU = ['add', 'or', 'adc', 'sbb', 'and', 'sub', 'xor', 'cmp'];
const SHF = ['rol', 'ror', 'rcl', 'rcr', 'shl', 'shr', 'sal', 'sar'];
const JCC = { jo: 0, jno: 1, jb: 2, jc: 2, jnae: 2, jnb: 3, jae: 3, jnc: 3, je: 4, jz: 4, jne: 5, jnz: 5, jbe: 6, jna: 6, ja: 7, jnbe: 7, js: 8, jns: 9, jp: 10, jpe: 10, jnp: 11, jpo: 11, jl: 12, jnge: 12, jge: 13, jnl: 13, jle: 14, jng: 14, jg: 15, jnle: 15 };
const SIMPLE = { nop: [0x90], movsb: [0xA4], movsw: [0xA5], cmpsb: [0xA6], cmpsw: [0xA7], stosb: [0xAA], stosw: [0xAB], lodsb: [0xAC], lodsw: [0xAD], scasb: [0xAE], scasw: [0xAF], cbw: [0x98], cwd: [0x99], pushf: [0x9C], popf: [0x9D], sahf: [0x9E], lahf: [0x9F], ret: [0xC3], cld: [0xFC], std: [0xFD], clc: [0xF8], stc: [0xF9], cmc: [0xF5], cli: [0xFA], sti: [0xFB], xlat: [0xD7], xlatb: [0xD7], wait: [0x9B], nrg: [0x9B, 0x9B], retf: [0xCB], iret: [0xCF] };

class AsmError extends Error { constructor(msg, line) { super(msg); this.line = line; } }

/* ---------- ביטויים ---------- */
function evalExpr(src, labels, here, line, loose) {
  const s = src.trim(); let i = 0;
  const peek = () => { while (s[i] === ' ' || s[i] === '\t') i++; return s[i]; };
  const num = () => {
    peek(); let m;
    const rest = s.slice(i);
    if ((m = rest.match(/^'(.)'/)) || (m = rest.match(/^"(.)"/))) { i += m[0].length; return m[1].charCodeAt(0); }
    if ((m = rest.match(/^0x[0-9a-f]+/i))) { i += m[0].length; return parseInt(m[0], 16); }
    if ((m = rest.match(/^[0-9][0-9a-f]*h\b/i))) { i += m[0].length; return parseInt(m[0].slice(0, -1), 16); }
    if ((m = rest.match(/^[01]+b\b/i))) { i += m[0].length; return parseInt(m[0].slice(0, -1), 2); }
    if ((m = rest.match(/^[0-9]+/))) { i += m[0].length; return parseInt(m[0], 10); }
    if ((m = rest.match(/^\$\$/))) { i += 2; return 0; }
    if ((m = rest.match(/^\$/))) { i += 1; return here; }
    if ((m = rest.match(/^[a-z_@.][a-z0-9_@.]*/i))) { i += m[0].length; const k = m[0].toLowerCase(); if (k in labels) return labels[k]; if (loose) return 0; throw new AsmError('תווית לא מוכרת: ' + m[0], line); }
    throw new AsmError('ביטוי לא תקין: ' + src, line);
  };
  const unary = () => { const c = peek(); if (c === '-') { i++; return -unary(); } if (c === '+') { i++; return unary(); } if (c === '(') { i++; const v = add(); if (peek() !== ')') throw new AsmError('חסר סוגר', line); i++; return v; } return num(); };
  const mul = () => { let v = unary(); for (;;) { const c = peek(); if (c === '*') { i++; v *= unary(); } else if (c === '/') { i++; const d = unary(); v = d ? Math.trunc(v / d) : 0; } else if (c === '%') { i++; const d = unary(); v = d ? v % d : 0; } else return v; } };
  const add = () => { let v = mul(); for (;;) { const c = peek(); if (c === '+') { i++; v += mul(); } else if (c === '-') { i++; v -= mul(); } else return v; } };
  const v = add(); if (peek() !== undefined) throw new AsmError('ביטוי לא תקין: ' + src, line); return v;
}

/* ---------- אופרנדים ---------- */
function parseOperand(t, labels, here, line, loose) {
  let s = t.trim(); const low = s.toLowerCase();
  let size = 0; let m;
  if ((m = low.match(/^(byte|word)\s*(ptr)?\s*/))) { size = m[1] === 'byte' ? 1 : 2; s = s.slice(m[0].length); }
  const l2 = s.toLowerCase().trim();
  if (R16.includes(l2)) return { k: 'r', r: R16.indexOf(l2), sz: 2 };
  if (R8.includes(l2)) return { k: 'r', r: R8.indexOf(l2), sz: 1 };
  if (SR.includes(l2)) return { k: 's', r: SR.indexOf(l2), sz: 2 };
  let seg = -1;
  let ss = s.trim();
  if ((m = ss.toLowerCase().match(/^(es|cs|ss|ds)\s*:\s*/))) { seg = SR.indexOf(m[1]); ss = ss.slice(m[0].length); }
  if (ss.startsWith('[')) {
    if (!ss.endsWith(']')) throw new AsmError('חסר ] באופרנד: ' + t, line);
    let inner = ss.slice(1, -1).trim();
    if ((m = inner.toLowerCase().match(/^(es|cs|ss|ds)\s*:\s*/))) { seg = SR.indexOf(m[1]); inner = inner.slice(m[0].length); }
    const regs = []; let disp = '';
    inner.replace(/\s+/g, '').split(/(?=[+-])/).forEach(part => {
      const sign = part[0] === '-' ? '-' : '+'; const body = part.replace(/^[+-]/, '').toLowerCase();
      if (['bx', 'bp', 'si', 'di'].includes(body)) { if (sign === '-') throw new AsmError('אי אפשר להחסיר אוגר', line); regs.push(body); }
      else disp += sign + body;
    });
    const d = disp ? evalExpr(disp, labels, here, line, loose) : 0;
    return { k: 'm', regs: regs.sort(), disp: d, hasDisp: !!disp, seg, sz: size };
  }
  return { k: 'i', v: evalExpr(s, labels, here, line, loose), sz: size };
}
const RM = { 'bx,si': 0, 'bx,di': 1, 'bp,si': 2, 'bp,di': 3, 'si': 4, 'di': 5, 'bp': 6, 'bx': 7 };
function modrm(op, regField) {
  if (op.k === 'r') return [0xC0 | (regField << 3) | op.r];
  const key = op.regs.join(',');
  if (!op.regs.length) { const d = op.disp & 0xFFFF; return [(regField << 3) | 6, d & 0xFF, d >> 8]; }
  if (!(key in RM)) throw new AsmError('צירוף אוגרים לא חוקי בכתובת: [' + key + ']', op.line);
  const rm = RM[key]; const d = op.disp;
  if (d === 0 && !(rm === 6) && !op.big) return [(regField << 3) | rm];
  if (d >= -128 && d <= 127 && !op.big) return [0x40 | (regField << 3) | rm, d & 0xFF];
  return [0x80 | (regField << 3) | rm, d & 0xFF, (d >> 8) & 0xFF];
}
function segPre(op) { if (op.k === 'm' && op.seg >= 0) throw new AsmError('קידומת סגמנט (כמו es:) פוסלת את השורד במנוע הרשמי: המנוע לא מממש אותה. במקום זה משנים את DS (למשל push es / pop ds)', op.line); return []; }
const w16 = v => [v & 0xFF, (v >> 8) & 0xFF];

/* ---------- מקודד ---------- */
function encode(mn, ops, here, line, labels, loose, shortPref) {
  const n = ops.length; const A = ops[0], B = ops[1];
  const need = k => { if (n !== k) throw new AsmError(`הפקודה ${mn} צריכה ${k} אופרנדים`, line); };
  const size = () => { const s = (A && A.k === 'r' ? A.sz : 0) || (B && B.k === 'r' ? B.sz : 0) || (A && A.sz) || (B && B.sz); if (!s) throw new AsmError(`לא ברור אם זה byte או word. הוסיפו byte או word לפני הסוגריים (${mn})`, line); return s; };
  if (SIMPLE[mn]) { need(0); return SIMPLE[mn].slice(); }
  if (mn === 'rep' || mn === 'repe' || mn === 'repz') return [0xF3];
  if (mn === 'repne' || mn === 'repnz') return [0xF2];
  if (ALU.includes(mn)) {
    need(2); const f = ALU.indexOf(mn); const sz = size(); const w = sz === 2 ? 1 : 0;
    if (B.k === 'i') {
      const v = B.v;
      if (A.k === 'r' && A.r === 0) { return sz === 2 ? [f * 8 + 5, ...w16(v)] : [f * 8 + 4, v & 0xFF]; }
      if (sz === 2 && v >= -128 && v <= 127) return [...segPre(A), 0x83, ...modrm(A, f), v & 0xFF];
      return [...segPre(A), 0x80 | w, ...modrm(A, f), ...(sz === 2 ? w16(v) : [v & 0xFF])];
    }
    if (B.k === 'r') return [...segPre(A), f * 8 + w, ...modrm(A, B.r)];
    if (A.k === 'r' && B.k === 'm') return [...segPre(B), f * 8 + 2 + w, ...modrm(B, A.r)];
    throw new AsmError('צירוף אופרנדים לא חוקי ב-' + mn, line);
  }
  if (mn === 'mov') {
    need(2);
    if (A.k === 's') { if (B.k === 's' || B.k === 'i') throw new AsmError('אי אפשר להעביר ישירות לאוגר סגמנט. משתמשים ב-push/pop או באוגר רגיל', line); return [...segPre(B), 0x8E, ...modrm(B, A.r)]; }
    if (B.k === 's') return [...segPre(A), 0x8C, ...modrm(A, B.r)];
    const sz = size(); const w = sz === 2 ? 1 : 0;
    if (B.k === 'i') { if (A.k === 'r') return sz === 2 ? [0xB8 + A.r, ...w16(B.v)] : [0xB0 + A.r, B.v & 0xFF]; return [...segPre(A), 0xC6 | w, ...modrm(A, 0), ...(sz === 2 ? w16(B.v) : [B.v & 0xFF])]; }
    if (A.k === 'r' && A.r === 0 && B.k === 'm' && !B.regs.length) return [...segPre(B), 0xA0 | w, ...w16(B.disp)];
    if (B.k === 'r' && B.r === 0 && A.k === 'm' && !A.regs.length) return [...segPre(A), 0xA2 | w, ...w16(A.disp)];
    if (B.k === 'r') return [...segPre(A), 0x88 | w, ...modrm(A, B.r)];
    if (A.k === 'r' && B.k === 'm') return [...segPre(B), 0x8A | w, ...modrm(B, A.r)];
    throw new AsmError('אי אפשר להעביר מזיכרון לזיכרון בפקודה אחת', line);
  }
  if (mn === 'lea') { need(2); if (A.k !== 'r' || B.k !== 'm') throw new AsmError('lea צריך אוגר וכתובת', line); return [0x8D, ...modrm(B, A.r)]; }
  if (mn === 'test') { need(2); const sz = size(); const w = sz === 2 ? 1 : 0; if (B.k === 'i') { if (A.k === 'r' && A.r === 0) return sz === 2 ? [0xA9, ...w16(B.v)] : [0xA8, B.v & 0xFF]; return [...segPre(A), 0xF6 | w, ...modrm(A, 0), ...(sz === 2 ? w16(B.v) : [B.v & 0xFF])]; } const [m_, r_] = B.k === 'r' ? [A, B] : [B, A]; return [...segPre(m_), 0x84 | w, ...modrm(m_, r_.r)]; }
  if (mn === 'xchg') { need(2); const sz = size(); if (sz === 2 && A.k === 'r' && B.k === 'r' && (A.r === 0 || B.r === 0)) return [0x90 + (A.r || B.r)]; const [m_, r_] = B.k === 'r' ? [A, B] : [B, A]; return [...segPre(m_), 0x86 | (sz === 2 ? 1 : 0), ...modrm(m_, r_.r)]; }
  if (mn === 'inc' || mn === 'dec') { need(1); const f = mn === 'inc' ? 0 : 1; const sz = size(); if (A.k === 'r' && sz === 2) return [0x40 + f * 8 + A.r]; return [...segPre(A), sz === 2 ? 0xFF : 0xFE, ...modrm(A, f)]; }
  if (['not', 'neg', 'mul', 'imul', 'div', 'idiv'].includes(mn)) { need(1); const f = { not: 2, neg: 3, mul: 4, imul: 5, div: 6, idiv: 7 }[mn]; const sz = size(); return [...segPre(A), sz === 2 ? 0xF7 : 0xF6, ...modrm(A, f)]; }
  if (SHF.includes(mn)) { const f = SHF.indexOf(mn) === 6 ? 4 : SHF.indexOf(mn); const sz = size(); const w = sz === 2 ? 1 : 0; if (n === 1 || (B.k === 'i' && B.v === 1)) return [...segPre(A), 0xD0 | w, ...modrm(A, f)]; if (B.k === 'r' && B.r === 1 && B.sz === 1) return [...segPre(A), 0xD2 | w, ...modrm(A, f)]; throw new AsmError('ב-8086 מזיזים ב-1 או ב-CL בלבד', line); }
  if (mn === 'push' || mn === 'pop') { need(1); const p = mn === 'push'; if (A.k === 's') { if (!p && A.r === 1) throw new AsmError('pop cs לא חוקי', line); return [(A.r << 3) | (p ? 6 : 7)]; } if (A.k === 'r') { if (A.sz !== 2) throw new AsmError('push/pop עובדים על 16 ביט', line); return [(p ? 0x50 : 0x58) + A.r]; } if (A.k === 'm') return p ? [...segPre(A), 0xFF, ...modrm(A, 6)] : [...segPre(A), 0x8F, ...modrm(A, 0)]; throw new AsmError('ב-8086 אין push לקבוע', line); }
  if (mn === 'int') { need(1); if (A.k !== 'i') throw new AsmError('int צריך מספר', line); return [0xCD, A.v & 0xFF]; }
  const rel = (len, target) => target - (here + len);
  if (mn in JCC || ['loop', 'loope', 'loopz', 'loopne', 'loopnz', 'jcxz'].includes(mn)) {
    need(1); const op = mn in JCC ? 0x70 + JCC[mn] : { loop: 0xE2, loope: 0xE1, loopz: 0xE1, loopne: 0xE0, loopnz: 0xE0, jcxz: 0xE3 }[mn];
    const r = rel(2, A.v); if ((r < -128 || r > 127) && !loose) throw new AsmError(`הקפיצה ${mn} רחוקה מדי (${r} בתים). קפיצה מותנית ב-8086 מגיעה רק עד 127 בתים`, line);
    return [op, r & 0xFF];
  }
  if (mn === 'jmp' || mn === 'call') {
    need(1);
    if (A.k === 'r' || A.k === 'm') return [...segPre(A), 0xFF, ...modrm(A, mn === 'jmp' ? 4 : 2)];
    if (mn === 'jmp') { const r = rel(2, A.v); if (shortPref || (r >= -128 && r <= 127 && !loose)) return [0xEB, r & 0xFF]; return [0xE9, ...w16(rel(3, A.v))]; }
    return [0xE8, ...w16(rel(3, A.v))];
  }
  throw new AsmError('פקודה לא מוכרת: ' + mn, line);
}

function assemble(src) {
  const lines = src.split(/\r?\n/).map((raw, k) => {
    let s = raw.replace(/;.*$/, '').trim();
    return { raw, s, no: k + 1 };
  });
  let labels = {}; let out = null; let sizes = {};
  for (let pass = 0; pass < 6; pass++) {
    const loose = pass === 0; let here = 0; const bytes = []; const map = []; const newLabels = {}; let changed = false;
    for (const L of lines) {
      let s = L.s; if (!s) continue; let m;
      while ((m = s.match(/^([a-z_@.][a-z0-9_@.]*)\s*:\s*/i))) { newLabels[m[1].toLowerCase()] = here; s = s.slice(m[0].length); }
      if (!s) continue;
      const low = s.toLowerCase();
      if (/^(org|bits|cpu|use16|\.model|\.code|\.data|\.stack|ideal|end|assume|segment|ends|proc|endp|jumps|section)\b/.test(low) || /^[a-z_]\w*\s+(segment|ends|proc|endp)\b/.test(low)) continue;
      let times = 1;
      if ((m = s.match(/^times\s+(\S+)\s+(.*)$/i))) { times = evalExpr(m[1], Object.assign({}, labels, newLabels), here, L.no, loose); s = m[2]; }
      if ((m = s.match(/^([a-z_@.][a-z0-9_@.]*)\s+(equ)\s+(.*)$/i))) { newLabels[m[1].toLowerCase()] = evalExpr(m[3], Object.assign({}, labels, newLabels), here, L.no, loose); continue; }
      if ((m = s.match(/^([a-z_@.][a-z0-9_@.]*)\s+(db|dw)\b/i)) && !(m[1].toLowerCase() in SIMPLE)) { newLabels[m[1].toLowerCase()] = here; s = s.slice(m[1].length).trim(); }
      for (let t = 0; t < Math.max(0, times); t++) {
        let enc;
        const dm = s.match(/^(db|dw)\s+(.*)$/i);
        if (dm) {
          enc = [];
          splitOps(dm[2]).forEach(p => { const q = p.trim(); if (/^(['"]).*\1$/.test(q) && q.length > 3) { for (const ch of q.slice(1, -1)) enc.push(ch.charCodeAt(0) & 0xFF); } else { const v = evalExpr(q, Object.assign({}, labels, newLabels), here, L.no, loose); if (dm[1].toLowerCase() === 'db') enc.push(v & 0xFF); else enc.push(...w16(v)); } });
        } else {
          const mm = s.match(/^(\w+)\s*(.*)$/); if (!mm) throw new AsmError('שורה לא מובנת', L.no);
          let mn = mm[1].toLowerCase(); let rest = mm[2].trim(); const pre = [];
          if (['rep', 'repe', 'repz', 'repne', 'repnz'].includes(mn) && rest) { pre.push(mn.startsWith('repn') ? 0xF2 : 0xF3); const m2 = rest.match(/^(\w+)\s*(.*)$/); mn = m2[1].toLowerCase(); rest = m2[2]; }
          let shortPref = false; if (/^short\s+/i.test(rest)) { shortPref = true; rest = rest.replace(/^short\s+/i, ''); }
          rest = rest.replace(/^near\s+/i, '');
          let far = false; if (/^far\s+/i.test(rest)) { far = true; rest = rest.replace(/^far\s+/i, ''); }
          const fsg = (mn === 'jmp' || mn === 'call') && rest.match(/^([^\[\]:]+):([^\[\]:]+)$/);
          const ops = rest && !fsg ? splitOps(rest).map(x => { const o = parseOperand(x, Object.assign({}, labels, newLabels), here, L.no, loose); o.line = L.no; return o; }) : [];
          const key = L.no + ':' + t;
          if (fsg) { const sg = evalExpr(fsg[1].trim(), Object.assign({}, labels, newLabels), here, L.no, loose), of = evalExpr(fsg[2].trim(), Object.assign({}, labels, newLabels), here, L.no, loose); enc = [mn === 'jmp' ? 0xEA : 0x9A, ...w16(of), ...w16(sg)]; }
          else if (far) { if (!['jmp', 'call'].includes(mn) || ops.length !== 1 || ops[0].k !== 'm') throw new AsmError('far עובד רק עם call או jmp לכתובת בזיכרון, למשל call far [bx]', L.no); enc = [0xFF, ...modrm(ops[0], mn === 'jmp' ? 5 : 3)]; }
          else if (mn === 'les' || mn === 'lds') { if (ops.length !== 2 || ops[0].k !== 'r' || ops[1].k !== 'm') throw new AsmError(mn + ' צריך אוגר וכתובת', L.no); enc = [mn === 'les' ? 0xC4 : 0xC5, ...modrm(ops[1], ops[0].r)]; }
          else enc = [...pre, ...encode(mn, ops, here + pre.length, L.no, labels, loose, shortPref)];
          if (pass > 0 && sizes[key] !== undefined && enc.length < sizes[key] && (mn === 'jmp')) { /* מאפשר כיווץ */ }
          if (sizes[key] !== enc.length) { sizes[key] = enc.length; changed = true; }
        }
        map.push({ off: here, len: enc.length, line: L.no });
        bytes.push(...enc); here += enc.length;
      }
    }
    const lblChanged = JSON.stringify(newLabels) !== JSON.stringify(labels);
    labels = newLabels; out = { bytes, map, labels };
    if (pass > 0 && !changed && !lblChanged) break;
  }
  if (out.bytes.length > 512) throw new AsmError(`השורד גדול מדי: ${out.bytes.length} בתים. המקסימום בתחרות הוא 512`, 0);
  return out;
}
function splitOps(s) { const r = []; let d = 0, q = null, cur = ''; for (const ch of s) { if (q) { cur += ch; if (ch === q) q = null; continue; } if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; } if (ch === '[' || ch === '(') d++; if (ch === ']' || ch === ')') d--; if (ch === ',' && d === 0) { r.push(cur); cur = ''; } else cur += ch; } if (cur.trim()) r.push(cur); return r; }

/* ---------- זירה ומעבד ---------- */
const ARENA = 0x1000, SHARED = 0x2000, STACK = 0x3000;
function hex(v, n = 4) { return (v >>> 0).toString(16).toUpperCase().padStart(n, '0'); }

G.CGX = { assemble, AsmError, hex, R16, R8, SR };
})(typeof window !== 'undefined' ? window : globalThis);
