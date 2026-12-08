/* מפרק (Disassembler) לתת-הקבוצה של 8086 שהמנוע תומך בה. מחזיר טקסט ואורך לכל פקודה. */
(function (G) {
'use strict';
const R16 = ['ax', 'cx', 'dx', 'bx', 'sp', 'bp', 'si', 'di'], R8 = ['al', 'cl', 'dl', 'bl', 'ah', 'ch', 'dh', 'bh'], SR = ['es', 'cs', 'ss', 'ds'];
const ALU = ['add', 'or', 'adc', 'sbb', 'and', 'sub', 'xor', 'cmp'], SHF = ['rol', 'ror', 'rcl', 'rcr', 'shl', 'shr', 'sal', 'sar'];
const JCC = ['jo', 'jno', 'jb', 'jae', 'jz', 'jnz', 'jbe', 'ja', 'js', 'jns', 'jp', 'jnp', 'jl', 'jge', 'jle', 'jg'];
const EA = ['bx+si', 'bx+di', 'bp+si', 'bp+di', 'si', 'di', 'bp', 'bx'];
const SIMPLE = { 0x90: 'nop', 0xA4: 'movsb', 0xA5: 'movsw', 0xA6: 'cmpsb', 0xA7: 'cmpsw', 0xAA: 'stosb', 0xAB: 'stosw', 0xAC: 'lodsb', 0xAD: 'lodsw', 0xAE: 'scasb', 0xAF: 'scasw', 0x98: 'cbw', 0x99: 'cwd', 0x9C: 'pushf', 0x9D: 'popf', 0x9E: 'sahf', 0x9F: 'lahf', 0xC3: 'ret', 0xFC: 'cld', 0xFD: 'std', 0xF8: 'clc', 0xF9: 'stc', 0xF5: 'cmc', 0xFA: 'cli', 0xFB: 'sti', 0xD7: 'xlat' };
const h = (v, n) => (v >>> 0).toString(16).toUpperCase().padStart(n, '0') + 'h';
const hx = (v, n) => { const s = (v >>> 0).toString(16).toUpperCase().padStart(n, '0'); return (/^[A-F]/.test(s) ? '0' : '') + s + 'h'; };

function dis(rd, addr) {
  let p = addr; const b8 = () => { const v = rd(p & 0xFFFF); p++; return v; }; const b16 = () => { const a = b8(); return a | (b8() << 8); };
  const s8 = () => { const v = b8(); return v & 0x80 ? v - 256 : v; };
  let seg = '', rep = '', op;
  for (let k = 0; k < 4; k++) { op = b8(); if ([0x26, 0x2E, 0x36, 0x3E].includes(op)) { seg = SR[(op >> 3) & 3] + ':'; continue; } if (op === 0xF3 || op === 0xF2) { rep = op === 0xF3 ? 'rep ' : 'repne '; continue; } break; }
  const modrm = (w, size) => { const m = b8(); const mod = m >> 6, reg = (m >> 3) & 7, rm = m & 7; let e;
    if (mod === 3) e = (w ? R16 : R8)[rm];
    else { let a; if (mod === 0 && rm === 6) a = hx(b16(), 4); else { a = EA[rm]; if (mod === 1) { const d = s8(); a += (d < 0 ? '-' : '+') + hx(Math.abs(d), 2); } else if (mod === 2) a += '+' + hx(b16(), 4); } e = (size ? (w ? 'word ' : 'byte ') : '') + '[' + seg + a + ']'; }
    return { reg, e, isM: mod !== 3 }; };
  const rel = d => hx((p + d) & 0xFFFF, 4);
  let t;
  if (op === 0xCC) t = 'int3 (0CCh)';
  else if (SIMPLE[op]) t = rep + SIMPLE[op];
  else if (op < 0x40 && (op & 7) < 6) { const f = ALU[op >> 3], d = op & 7, w = d & 1;
    if (d < 4) { const r = modrm(w); t = d < 2 ? `${f} ${r.e}, ${(w ? R16 : R8)[r.reg]}` : `${f} ${(w ? R16 : R8)[r.reg]}, ${r.e}`; }
    else t = `${f} ${w ? 'ax' : 'al'}, ${w ? hx(b16(), 4) : hx(b8(), 2)}`; }
  else if ([0x06, 0x0E, 0x16, 0x1E].includes(op)) t = 'push ' + SR[op >> 3];
  else if ([0x07, 0x17, 0x1F].includes(op)) t = 'pop ' + SR[op >> 3];
  else if (op >= 0x40 && op < 0x50) t = (op < 0x48 ? 'inc ' : 'dec ') + R16[op & 7];
  else if (op >= 0x50 && op < 0x58) t = 'push ' + R16[op & 7];
  else if (op >= 0x58 && op < 0x60) t = 'pop ' + R16[op & 7];
  else if (op >= 0x70 && op < 0x80) { const d = s8(); t = JCC[op & 15] + ' ' + rel(d); }
  else if (op >= 0x80 && op <= 0x83) { const w = op & 1; const r = modrm(w, true); let v = op === 0x81 ? b16() : b8(); if (op === 0x83 && v & 0x80) v = v - 256; t = `${ALU[r.reg]} ${r.e}, ${v < 0 ? '-' + hx(-v, 2) : hx(v, op === 0x81 ? 4 : 2)}`; }
  else if (op === 0x84 || op === 0x85) { const w = op & 1, r = modrm(w); t = `test ${r.e}, ${(w ? R16 : R8)[r.reg]}`; }
  else if (op === 0x86 || op === 0x87) { const w = op & 1, r = modrm(w); t = `xchg ${r.e}, ${(w ? R16 : R8)[r.reg]}`; }
  else if (op >= 0x88 && op <= 0x8B) { const w = op & 1, r = modrm(w); const R = (w ? R16 : R8)[r.reg]; t = op & 2 ? `mov ${R}, ${r.e}` : `mov ${r.e}, ${R}`; }
  else if (op === 0x8C) { const r = modrm(1); t = `mov ${r.e}, ${SR[r.reg & 3]}`; }
  else if (op === 0x8D) { const r = modrm(1); t = `lea ${R16[r.reg]}, ${r.e}`; }
  else if (op === 0x8E) { const r = modrm(1); t = `mov ${SR[r.reg & 3]}, ${r.e}`; }
  else if (op === 0x8F) { const r = modrm(1, true); t = `pop ${r.e}`; }
  else if (op > 0x90 && op < 0x98) t = 'xchg ax, ' + R16[op & 7];
  else if (op === 0x9B) { if (rd(p & 0xFFFF) === 0x9B) { p += 1; t = 'nrg  (9B 9B)'; } else t = 'wait (בודד: פוסל)'; }
  else if (op >= 0xA0 && op <= 0xA3) { const w = op & 1; const a = `[${seg}${hx(b16(), 4)}]`; t = op < 0xA2 ? `mov ${w ? 'ax' : 'al'}, ${a}` : `mov ${a}, ${w ? 'ax' : 'al'}`; }
  else if (op === 0xA8) t = 'test al, ' + hx(b8(), 2);
  else if (op === 0xA9) t = 'test ax, ' + hx(b16(), 4);
  else if (op >= 0xB0 && op < 0xB8) t = `mov ${R8[op & 7]}, ${hx(b8(), 2)}`;
  else if (op >= 0xB8 && op < 0xC0) t = `mov ${R16[op & 7]}, ${hx(b16(), 4)}`;
  else if (op === 0xC2) t = 'ret ' + hx(b16(), 4);
  else if (op === 0xC6 || op === 0xC7) { const w = op & 1; const r = modrm(w, true); t = `mov ${r.e}, ${w ? hx(b16(), 4) : hx(b8(), 2)}`; }
  else if (op === 0xCD) { const n = b8(); t = 'int ' + hx(n, 2) + (n === 0x86 ? '  (פצצה כבדה)' : n === 0x87 ? '  (פצצה חכמה)' : '  (לא נתמך: פוסל)'); }
  else if (op >= 0xD0 && op <= 0xD3) { const w = op & 1, r = modrm(w, true); t = `${SHF[r.reg]} ${r.e}, ${op >= 0xD2 ? 'cl' : '1'}`; }
  else if (op >= 0xE0 && op <= 0xE3) { const d = s8(); t = ['loopnz', 'loopz', 'loop', 'jcxz'][op - 0xE0] + ' ' + rel(d); }
  else if (op === 0xE8) { const d = b16(); t = 'call ' + rel(d << 16 >> 16); }
  else if (op === 0xE9) { const d = b16(); t = 'jmp ' + rel(d << 16 >> 16); }
  else if (op === 0xEB) { const d = s8(); t = 'jmp short ' + rel(d); }
  else if (op === 0xF6 || op === 0xF7) { const w = op & 1, r = modrm(w, true); const f = ['test', 'test', 'not', 'neg', 'mul', 'imul', 'div', 'idiv'][r.reg]; t = r.reg < 2 ? `test ${r.e}, ${w ? hx(b16(), 4) : hx(b8(), 2)}` : `${f} ${r.e}`; }
  else if (op === 0xFE || op === 0xFF) { const w = op & 1, r = modrm(w, true); t = ({ 0: 'inc', 1: 'dec', 2: 'call', 3: 'call far', 4: 'jmp', 5: 'jmp far', 6: 'push' }[r.reg] || '??') + ' ' + (r.reg === 3 || r.reg === 5 ? r.e.replace(/^(word|byte) /, '') : r.e); }
  else if (op === 0xC4 || op === 0xC5) { const r = modrm(1); t = `${op === 0xC4 ? 'les' : 'lds'} ${R16[r.reg]}, ${r.e}`; }
  else t = `db ${hx(op, 2)}  (לא חוקי: פוסל)`;
  return { t, len: p - addr };
}
function listing(bytes, base = 0) {
  const rd = a => bytes[(a - base) & 0xFFFF] ?? 0xCC; const out = []; let a = base;
  while (a - base < bytes.length) { const d = dis(rd, a); out.push({ off: a, len: d.len, bytes: bytes.slice(a - base, a - base + d.len), t: d.t }); a += d.len; }
  return out;
}
G.DIS = { dis, listing, h };
})(typeof window !== 'undefined' ? window : globalThis);
