/* מנוע הזירה: תרגום נאמן של המנוע הרשמי (github.com/codeguru-il/corewars8086, הקבצים Cpu.java ו-War.java) ל-JavaScript.
   כולל גם את המוזרויות של המנוע הרשמי, בכוונה: rep רץ איטרציה אחת בכל תור, פצצות מוגבלות לכל המשחקון,
   קידומות סגמנט פוסלות, OF לא מתעדכן בחשבון, NRG = שני בייטים 9B. נבדק מול המנוע הרשמי בהשוואה של אלפי פקודות. */
(function (G) {
'use strict';
const ARENA_SEG = 0x1000, ARENA_LIN = 0x10000, MEM = 0x100000, STACK = 2048, SHARED = 1024, MIN_GAP = 1024, MAX_ROUND = 200000;
const CF = 1, PF = 4, AF = 0x10, ZF = 0x40, SF = 0x80, TF = 0x100, IF_ = 0x200, DF = 0x400, OF = 0x800;
class Ex { constructor(kind, why) { this.kind = kind; this.why = why; } }
const WHY = { inv: 'פקודה לא חוקית', uns: 'פקודה לא נתמכת', unimp: 'פקודה שהמנוע לא מממש', int: 'פסיקה אסורה', div: 'חלוקה באפס או גלישה', mem: 'גישה לזיכרון אסור' };
const PAR = new Uint8Array(256); for (let i = 0; i < 256; i++) { let v = i, p = 0; while (v) { p ^= v & 1; v >>= 1; } PAR[i] = p ? 0 : 1; }
const sx8 = v => (v & 0x80 ? v - 256 : v);
const hex = (v, n = 4) => (v >>> 0).toString(16).toUpperCase().padStart(n, '0');

/* java.util.Random, כדי שאפשר יהיה לשחזר משחקון של המנוע הרשמי בדיוק (לבדיקות) */
function javaRandom(seed) {
  const M = (1n << 48n) - 1n; let st = (BigInt(seed) ^ 0x5DEECE66Dn) & M;
  const next = bits => { st = (st * 0x5DEECE66Dn + 0xBn) & M; return Number(BigInt.asIntN(32, st >> BigInt(48 - bits))); };
  const nextInt = bound => { if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(next(31))) >> 31n); let bits, val; do { bits = next(31); val = bits % bound; } while (bits - val + (bound - 1) < 0 || bits - val + (bound - 1) > 0x7FFFFFFF); return val; };
  return nextInt;
}
function mix32(x) { x = (x ^ 0x9E3779B9) | 0; x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B); x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35); return (x ^ (x >>> 16)) | 0; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

class War {
  /* players: [{name, code (bytes), team?, zombie?, zombieH?, color?}]. שחקנים עם אותו team הם צוות. זומבים הם צוות אחד משותף. */
  constructor(players, opts = {}) {
    this.opts = Object.assign({ rounds: MAX_ROUND, seed: (Math.random() * 2 ** 31) | 0, zombieSpeed: 2 }, opts);
    if (this.opts.javaSeed !== undefined) { const ni = javaRandom(this.opts.javaSeed); this.rint = ni; } else { const r = mulberry(mix32(this.opts.seed)); this.rint = n => Math.floor(r() * n); }
    const groups = [], gmap = {};
    players.forEach((p, k) => {
      const key = p.zombie ? '#ZoMbIeS' : (p.team || p.name);
      if (!(key in gmap)) { gmap[key] = groups.length; groups.push({ name: p.zombie ? 'zombies' : (p.team || p.name), zombie: !!p.zombie, ws: [] }); }
      groups[gmap[key]].ws.push(p);
    });
    this.teams = groups.map(g => ({ name: g.name, zombie: g.zombie, score: 0 }));
    for (let attempt = 0; attempt < 50; attempt++) { try { this.load(groups); break; } catch (e) { if (!(e instanceof Ex) || attempt === 49) throw e; } }
    this.round = 0;
  }
  load(groups) {
    const rnd = this.rint;
    this.S = []; let next = (ARENA_SEG + 0x1000) * 16;
    const alloc = n => { const a = next; next += n; return a; };
    const left = groups.map((g, i) => i);
    const plan = [];
    while (left.length) {
      const k = rnd(left.length), gi = left[k]; left.splice(k, 1);
      const g = groups[gi]; const sh = alloc(SHARED);
      for (const p of g.ws) {
        const size = p.code.length; let off = 0, ok = false;
        for (let t = 0; t < 100 && !ok; t++) {
          off = rnd(65536); ok = true;
          if (off < MIN_GAP || off + size > 65536 - MIN_GAP) ok = false;
          for (const q of plan) { if (off + size >= q.off - MIN_GAP && off < q.off + q.size + MIN_GAP) ok = false; }
        }
        if (!ok) throw new Ex('load', 'אין מקום בזירה');
        plan.push({ p, gi, off, size, sh, st: alloc(STACK) });
      }
    }
    this.M = new Uint8Array(next + 16); this.M.fill(0xCC, ARENA_LIN, ARENA_LIN + 0x10000);
    this.arena = this.M.subarray(ARENA_LIN, ARENA_LIN + 0x10000);
    this.owner = new Int16Array(65536).fill(-1);
    plan.forEach((q, i) => {
      const p = q.p; this.M.set(p.code, ARENA_LIN + q.off);
      for (let k = 0; k < q.size; k++) this.owner[q.off + k] = i;
      const R = new Uint16Array(8); R[0] = q.off; R[4] = STACK;
      const SR = new Uint16Array(4); SR[0] = q.sh >> 4; SR[1] = ARENA_SEG; SR[2] = q.st >> 4; SR[3] = ARENA_SEG;
      this.S.push({ i, name: p.name, color: p.color, team: q.gi, zombie: !!p.zombie, zombieH: !!p.zombieH, alive: true, why: '', diedAt: 0,
        load: q.off, size: q.size, R, SR, ip: q.off, fl: 0, energy: 0, b1: 2, b2: 1, ops: 0, sh: q.sh, st: q.st, writes: 0 });
    });
    this.alive = this.S.length; this.survAlive = this.S.filter(s => !s.zombie).length;
  }
  /* ---------- זיכרון, לפי RestrictedAccessRealModeMemory ---------- */
  lin(seg, off) { return ((seg << 4) + (off & 0xFFFF)) % MEM; }
  ok(s, L) { return (L >= ARENA_LIN && L <= ARENA_LIN + 0xFFFF) || (L >= s.st && L <= s.st + STACK) || (L >= s.sh && L <= s.sh + SHARED - 1); }
  rb(s, seg, off) { const L = this.lin(seg, off); if (!this.ok(s, L)) throw new Ex('mem', `${WHY.mem} (${hex(seg)}:${hex(off & 0xFFFF)})`); return this.M[L]; }
  wb(s, seg, off, v) { const L = this.lin(seg, off); if (!this.ok(s, L)) throw new Ex('mem', `${WHY.mem} (${hex(seg)}:${hex(off & 0xFFFF)})`); this.M[L] = v & 0xFF; if (L >= ARENA_LIN && L < ARENA_LIN + 0x10000) { this.owner[L - ARENA_LIN] = s.i; s.writes++; } }
  rw(s, seg, off) { const lo = this.rb(s, seg, off); return lo | (this.rb(s, seg, (off + 1) & 0xFFFF) << 8); }
  ww(s, seg, off, v) { this.wb(s, seg, off, v); this.wb(s, seg, (off + 1) & 0xFFFF, v >> 8); }
  fb(s) { const L = this.lin(s.SR[1], s.ip); s.ip = (s.ip + 1) & 0xFFFF; if (L < ARENA_LIN || L > ARENA_LIN + 0xFFFF) throw new Ex('mem', 'הרצה מחוץ לזירה'); return this.M[L]; }
  fw(s) { const a = this.fb(s); return a | (this.fb(s) << 8); }
  /* ---------- אוגרים ---------- */
  g8(s, i) { return i < 4 ? s.R[i] & 0xFF : s.R[i - 4] >> 8; }
  s8(s, i, v) { v &= 0xFF; if (i < 4) s.R[i] = (s.R[i] & 0xFF00) | v; else s.R[i - 4] = (s.R[i - 4] & 0xFF) | (v << 8); }
  /* ---------- ModR/M, לפי IndirectAddressingDecoder ---------- */
  modrm(s) {
    const b = this.fb(s), mod = b >> 6, reg = (b >> 3) & 7, rm = b & 7, R = s.R;
    if (mod === 3) return { reg, rm, mem: false };
    let seg = s.SR[3], off;
    const base = [R[3] + R[6], R[3] + R[7], R[5] + R[6], R[5] + R[7], R[6], R[7], R[5], R[3]][rm];
    if (rm === 2 || rm === 3) seg = s.SR[2];
    if (mod === 0) { if (rm === 6) off = this.fw(s); else off = base; }
    else { if (rm === 6) seg = s.SR[2]; off = base + (mod === 1 ? sx8(this.fb(s)) : this.fw(s)); }
    return { reg, rm, mem: true, seg, off: off & 0xFFFF };
  }
  gm8(s, e) { return e.mem ? this.rb(s, e.seg, e.off) : this.g8(s, e.rm); }
  sm8(s, e, v) { if (e.mem) this.wb(s, e.seg, e.off, v); else this.s8(s, e.rm, v); }
  gm16(s, e) { return e.mem ? this.rw(s, e.seg, e.off) : s.R[e.rm]; }
  sm16(s, e, v) { if (e.mem) this.ww(s, e.seg, e.off, v); else s.R[e.rm] = v & 0xFFFF; }
  /* ---------- דגלים, לפי Cpu.java: OF לא מתעדכן בפעולות חשבון ---------- */
  setF(s, m, on) { if (on) s.fl |= m; else s.fl &= ~m; s.fl &= 0xFFFF; }
  getF(s, m) { return (s.fl & m) !== 0; }
  nco8(s, v) { v &= 0xFF; this.setF(s, PF, PAR[v]); this.setF(s, SF, v & 0x80); this.setF(s, ZF, v === 0); }
  nco16(s, v) { v &= 0xFFFF; this.setF(s, PF, PAR[v & 0xFF]); this.setF(s, SF, v & 0x8000); this.setF(s, ZF, v === 0); }
  f8(s, r16) { this.setF(s, CF, (r16 & 0xFF00) !== 0); this.nco8(s, r16); return r16 & 0xFF; }
  f16(s, r32) { this.setF(s, CF, (r32 & 0xFFFF0000) !== 0); this.nco16(s, r32); return r32 & 0xFFFF; }
  /* Java: (short) של תוצאה 8 ביט שלילית נשאר עם ביטים עליונים דולקים, ולכן CF דולק */
  alu8(s, f, a, b) { a &= 0xFF; b &= 0xFF; let r; const c = this.getF(s, CF) ? 1 : 0;
    switch (f) { case 0: r = a + b; break; case 1: r = a | b; break; case 2: r = a + b + c; break; case 3: r = a - b - c; break; case 4: r = a & b; break; case 5: case 7: r = a - b; break; case 6: r = a ^ b; break; }
    return this.f8(s, ((r << 16) >> 16) & 0xFFFF | (r < 0 ? 0xFFFF0000 : 0)); }
  alu16(s, f, a, b) { a &= 0xFFFF; b &= 0xFFFF; let r; const c = this.getF(s, CF) ? 1 : 0;
    switch (f) { case 0: r = a + b; break; case 1: r = a | b; break; case 2: r = a + b + c; break; case 3: r = a - b - c; break; case 4: r = a & b; break; case 5: case 7: r = a - b; break; case 6: r = a ^ b; break; }
    return this.f16(s, r | 0); }
  inc8(s, v) { const c = s.fl & CF; const r = this.alu8(s, 0, v, 1); s.fl = (s.fl & ~CF) | c; return r; }
  dec8(s, v) { const c = s.fl & CF; const r = this.alu8(s, 5, v, 1); s.fl = (s.fl & ~CF) | c; return r; }
  inc16(s, v) { const c = s.fl & CF; const r = this.alu16(s, 0, v, 1); s.fl = (s.fl & ~CF) | c; return r; }
  dec16(s, v) { const c = s.fl & CF; const r = this.alu16(s, 5, v, 1); s.fl = (s.fl & ~CF) | c; return r; }
  push(s, v) { s.R[4] = (s.R[4] - 2) & 0xFFFF; this.ww(s, s.SR[2], s.R[4], v); }
  pop(s) { const v = this.rw(s, s.SR[2], s.R[4]); s.R[4] = (s.R[4] + 2) & 0xFFFF; return v; }
  /* ---------- פקודות מחרוזת ---------- */
  dlt(s, n) { return this.getF(s, DF) ? -n : n; }
  movs(s, w) { const R = s.R; if (w) this.ww(s, s.SR[0], R[7], this.rw(s, s.SR[3], R[6])); else this.wb(s, s.SR[0], R[7], this.rb(s, s.SR[3], R[6])); const d = this.dlt(s, w ? 2 : 1); R[6] = (R[6] + d) & 0xFFFF; R[7] = (R[7] + d) & 0xFFFF; }
  cmps(s, w) { const R = s.R; if (w) this.alu16(s, 5, this.rw(s, s.SR[3], R[6]), this.rw(s, s.SR[0], R[7])); else this.alu8(s, 5, this.rb(s, s.SR[3], R[6]), this.rb(s, s.SR[0], R[7])); const d = this.dlt(s, w ? 2 : 1); R[6] = (R[6] + d) & 0xFFFF; R[7] = (R[7] + d) & 0xFFFF; }
  stos(s, w) { const R = s.R; if (w) this.ww(s, s.SR[0], R[7], R[0]); else this.wb(s, s.SR[0], R[7], R[0]); R[7] = (R[7] + this.dlt(s, w ? 2 : 1)) & 0xFFFF; }
  lods(s, w) { const R = s.R; if (w) R[0] = this.rw(s, s.SR[3], R[6]); else this.s8(s, 0, this.rb(s, s.SR[3], R[6])); R[6] = (R[6] + this.dlt(s, w ? 2 : 1)) & 0xFFFF; }
  scas(s, w) { const R = s.R; if (w) this.alu16(s, 5, R[0], this.rw(s, s.SR[0], R[7])); else this.alu8(s, 5, R[0], this.rb(s, s.SR[0], R[7])); R[7] = (R[7] + this.dlt(s, w ? 2 : 1)) & 0xFFFF; }
  /* ---------- הזזות, כולל ההבדלים בעדכון דגלים בין הגרסאות ---------- */
  shift(s, e, w, kind, cnt) {
    cnt &= 0x1F;
    for (let i = 0; i < cnt; i++) {
      if (!w) {
        let v = this.gm8(s, e), c, r;
        switch (kind) {
          case 0: c = v >> 7; r = ((v << 1) | c) & 0xFF; this.sm8(s, e, r); this.setF(s, CF, c); this.setF(s, OF, c !== ((v >> 6) & 1)); break;
          case 1: c = v & 1; r = (v >> 1) | (c << 7); this.sm8(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 7) & 1) !== ((r >> 6) & 1)); break;
          case 2: c = v >> 7; r = ((v << 1) | (this.getF(s, CF) ? 1 : 0)) & 0xFF; this.sm8(s, e, r); this.setF(s, CF, c); this.setF(s, OF, c !== ((v >> 6) & 1)); break;
          case 3: c = v & 1; r = (v >> 1) | ((this.getF(s, CF) ? 1 : 0) << 7); this.sm8(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 7) & 1) !== ((r >> 6) & 1)); break;
          case 4: c = v >> 7; r = (v << 1) & 0xFF; this.sm8(s, e, r); this.setF(s, CF, c); this.setF(s, OF, c !== ((v >> 6) & 1)); this.nco8(s, r); break;
          case 5: c = v & 1; r = v >> 1; this.sm8(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 7) & 1) !== ((r >> 6) & 1)); this.nco8(s, r); break;
          case 7: c = v & 1; r = ((sx8(v) >> 1) & 0xFF); this.sm8(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 7) & 1) !== ((r >> 6) & 1)); this.nco8(s, r); break;
        }
      } else {
        let v = this.gm16(s, e), c, r;
        switch (kind) {
          case 0: c = v >> 15; r = ((v << 1) | c) & 0xFFFF; this.sm16(s, e, r); this.setF(s, CF, c); this.setF(s, OF, c !== ((v >> 14) & 1)); this.nco16(s, r); break;
          case 1: c = v & 1; r = (v >> 1) | (c << 15); this.sm16(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 15) & 1) !== ((r >> 14) & 1)); this.nco16(s, r); break;
          case 2: c = v >> 15; r = ((v << 1) | (this.getF(s, CF) ? 1 : 0)) & 0xFFFF; this.sm16(s, e, r); this.setF(s, CF, c); this.setF(s, OF, c !== ((v >> 14) & 1)); this.nco16(s, r); break;
          case 3: c = v & 1; r = (v >> 1) | ((this.getF(s, CF) ? 1 : 0) << 15); this.sm16(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 15) & 1) !== ((r >> 14) & 1)); break;
          case 4: c = v >> 15; r = (v << 1) & 0xFFFF; this.sm16(s, e, r); this.setF(s, CF, c); this.setF(s, OF, c !== ((v >> 14) & 1)); this.setF(s, ZF, r === 0); break;
          case 5: c = v & 1; r = v >> 1; this.sm16(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 15) & 1) !== ((r >> 14) & 1)); this.setF(s, ZF, r === 0); break;
          case 7: c = v & 1; r = (((v << 16) >> 16) >> 1) & 0xFFFF; this.sm16(s, e, r); this.setF(s, CF, c); this.setF(s, OF, ((r >> 15) & 1) !== ((r >> 14) & 1)); this.setF(s, ZF, r === 0); break;
        }
      }
    }
  }
  callNear(s, off) { this.push(s, s.ip); s.ip = off & 0xFFFF; }
  callFar(s, seg, off) { this.push(s, s.SR[1]); s.SR[1] = seg & 0xFFFF; this.callNear(s, off); }
  /* ---------- פקודה אחת, לפי Cpu.nextOpcode ---------- */
  op(s) {
    const R = s.R, SR = s.SR; const b = this.fb(s);
    if (b < 0x40 && (b & 7) < 6) {
      const f = b >> 3, d = b & 7;
      if (d < 4) { const e = this.modrm(s);
        if (d === 0) { const r = this.alu8(s, f, this.gm8(s, e), this.g8(s, e.reg)); if (f !== 7) this.sm8(s, e, r); }
        else if (d === 1) { const r = this.alu16(s, f, this.gm16(s, e), R[e.reg]); if (f !== 7) this.sm16(s, e, r); }
        else if (d === 2) { const r = this.alu8(s, f, this.g8(s, e.reg), this.gm8(s, e)); if (f !== 7) this.s8(s, e.reg, r); }
        else { const r = this.alu16(s, f, R[e.reg], this.gm16(s, e)); if (f !== 7) R[e.reg] = r; } }
      else if (d === 4) { const r = this.alu8(s, f, R[0], this.fb(s)); if (f !== 7) this.s8(s, 0, r); }
      else { const r = this.alu16(s, f, R[0], this.fw(s)); if (f !== 7) R[0] = r; }
      return;
    }
    switch (b) {
      case 0x06: this.push(s, SR[0]); return; case 0x07: SR[0] = this.pop(s); return;
      case 0x0E: this.push(s, SR[1]); return; case 0x0F: throw new Ex('inv', WHY.inv + ' (0Fh)');
      case 0x16: this.push(s, SR[2]); return; case 0x17: SR[2] = this.pop(s); return;
      case 0x1E: this.push(s, SR[3]); return; case 0x1F: SR[3] = this.pop(s); return;
      case 0x26: case 0x2E: case 0x36: case 0x3E: throw new Ex('unimp', 'קידומת סגמנט (' + hex(b, 2) + 'h): המנוע לא מממש אותה');
      case 0x27: case 0x2F: case 0x37: case 0x3F: throw new Ex('unimp', WHY.unimp + ' (' + hex(b, 2) + 'h)');
    }
    if (b >= 0x40 && b < 0x48) { R[b & 7] = this.inc16(s, R[b & 7]); return; }
    if (b >= 0x48 && b < 0x50) { R[b & 7] = this.dec16(s, R[b & 7]); return; }
    if (b >= 0x50 && b < 0x58) { this.push(s, R[b & 7]); return; }
    if (b >= 0x58 && b < 0x60) { R[b & 7] = this.pop(s); return; }
    if (b >= 0x60 && b < 0x70) throw new Ex('inv', WHY.inv + ' (' + hex(b, 2) + 'h)');
    if (b >= 0x70 && b < 0x80) {
      const f = s.fl, o = !!(f & OF), c = !!(f & CF), z = !!(f & ZF), sg = !!(f & SF), p = !!(f & PF); let t;
      switch (b) { case 0x70: t = o; break; case 0x71: t = !o; break; case 0x72: t = c; break; case 0x73: t = !c; break; case 0x74: t = z; break; case 0x75: t = !z; break; case 0x76: t = c || z; break; case 0x77: t = !c && !z; break;
        case 0x78: t = sg; break; case 0x79: t = !sg; break; case 0x7A: t = p; break; case 0x7B: t = !p; break; case 0x7C: t = sg !== o; break; case 0x7D: t = sg === o; break; case 0x7E: t = z || sg !== o; break; case 0x7F: t = !z && sg === o; break; }
      const d = sx8(this.fb(s)); if (t) s.ip = (s.ip + d) & 0xFFFF; return;
    }
    if (b >= 0x80 && b <= 0x83) { const e = this.modrm(s);
      if (b === 0x81) { const r = this.alu16(s, e.reg, this.gm16(s, e), this.fw(s)); if (e.reg !== 7) this.sm16(s, e, r); }
      else if (b === 0x83) { const r = this.alu16(s, e.reg, this.gm16(s, e), sx8(this.fb(s)) & 0xFFFF); if (e.reg !== 7) this.sm16(s, e, r); }
      else { const r = this.alu8(s, e.reg, this.gm8(s, e), this.fb(s)); if (e.reg !== 7) this.sm8(s, e, r); }
      return; }
    switch (b) {
      case 0x84: { const e = this.modrm(s); this.alu8(s, 4, this.g8(s, e.reg), this.gm8(s, e)); return; }
      case 0x85: { const e = this.modrm(s); this.alu16(s, 4, R[e.reg], this.gm16(s, e)); return; }
      case 0x86: { const e = this.modrm(s); const t = this.g8(s, e.reg); this.s8(s, e.reg, this.gm8(s, e)); this.sm8(s, e, t); return; }
      case 0x87: { const e = this.modrm(s); const t = R[e.reg]; R[e.reg] = this.gm16(s, e); this.sm16(s, e, t); return; }
      case 0x88: { const e = this.modrm(s); this.sm8(s, e, this.g8(s, e.reg)); return; }
      case 0x89: { const e = this.modrm(s); this.sm16(s, e, R[e.reg]); return; }
      case 0x8A: { const e = this.modrm(s); this.s8(s, e.reg, this.gm8(s, e)); return; }
      case 0x8B: { const e = this.modrm(s); R[e.reg] = this.gm16(s, e); return; }
      case 0x8C: { const e = this.modrm(s); this.sm16(s, e, SR[e.reg & 3]); return; }
      case 0x8D: { const e = this.modrm(s); if (!e.mem) throw new Ex('inv', WHY.inv + ' (lea בין אוגרים)'); R[e.reg] = e.off; return; }
      case 0x8E: { const e = this.modrm(s); SR[e.reg & 3] = this.gm16(s, e); return; }
      case 0x8F: { const e = this.modrm(s); this.sm16(s, e, this.pop(s)); return; }
      case 0x98: this.s8(s, 4, (R[0] & 0x80) ? 0xFF : 0); return;
      case 0x99: R[2] = (R[0] & 0x8000) ? 0xFFFF : 0; return;
      case 0x9A: { const ip = this.fw(s), cs = this.fw(s); this.callFar(s, cs, ip); return; }
      case 0x9B: { if (this.fb(s) !== 0x9B) throw new Ex('uns', 'WAIT בודד: NRG הוא שני בייטים 9B ברצף'); if (s.energy < 0xFFFF) s.energy++; return; }
      case 0x9C: this.push(s, s.fl); return;
      case 0x9D: s.fl = this.pop(s); return;
      case 0x9E: { const ah = R[0] >> 8; s.fl = ((s.fl & 0xFF00) | (ah & 0x80 ? 0xFF00 | ah : ah)) & 0xFFFF; return; }
      case 0x9F: this.s8(s, 4, s.fl & 0xFF); return;
      case 0xA0: this.s8(s, 0, this.rb(s, SR[3], this.fw(s))); return;
      case 0xA1: R[0] = this.rw(s, SR[3], this.fw(s)); return;
      case 0xA2: this.wb(s, SR[3], this.fw(s), R[0]); return;
      case 0xA3: this.ww(s, SR[3], this.fw(s), R[0]); return;
      case 0xA4: this.movs(s, 0); return; case 0xA5: this.movs(s, 1); return;
      case 0xA6: this.cmps(s, 0); return; case 0xA7: this.cmps(s, 1); return;
      case 0xA8: this.alu8(s, 4, R[0], this.fb(s)); return;
      case 0xA9: this.alu16(s, 4, R[0], this.fw(s)); return;
      case 0xAA: this.stos(s, 0); return; case 0xAB: this.stos(s, 1); return;
      case 0xAC: this.lods(s, 0); return; case 0xAD: this.lods(s, 1); return;
      case 0xAE: this.scas(s, 0); return; case 0xAF: this.scas(s, 1); return;
    }
    if (b >= 0x90 && b < 0x98) { const k = b & 7, t = R[k]; R[k] = R[0]; R[0] = t; return; }
    if (b >= 0xB0 && b < 0xB8) { this.s8(s, b & 7, this.fb(s)); return; }
    if (b >= 0xB8 && b < 0xC0) { R[b & 7] = this.fw(s); return; }
    switch (b) {
      case 0xC0: case 0xC1: case 0xC8: case 0xC9: case 0xD6: case 0xF1: throw new Ex('inv', WHY.inv + ' (' + hex(b, 2) + 'h)');
      case 0xC2: { const n = this.fw(s); s.ip = this.pop(s); R[4] = (R[4] + n) & 0xFFFF; return; }
      case 0xC3: s.ip = this.pop(s); return;
      case 0xC4: case 0xC5: { const e = this.modrm(s); if (!e.mem) throw new Ex('inv', WHY.inv); const v = this.rw(s, e.seg, e.off), sg = this.rw(s, e.seg, (e.off + 2) & 0xFFFF); R[e.reg] = v; SR[b === 0xC4 ? 0 : 3] = sg; return; }
      case 0xC6: { const e = this.modrm(s); this.sm8(s, e, this.fb(s)); return; }
      case 0xC7: { const e = this.modrm(s); this.sm16(s, e, this.fw(s)); return; }
      case 0xCA: { const n = this.fw(s); s.ip = this.pop(s); SR[1] = this.pop(s); R[4] = (R[4] + n) & 0xFFFF; return; }
      case 0xCB: s.ip = this.pop(s); SR[1] = this.pop(s); return;
      case 0xCC: throw new Ex('int', 'הריץ 0CCh (int3): זיכרון ריק או פגיעה');
      case 0xCD: { const n = this.fb(s); if (n === 0x86) return this.int86(s); if (n === 0x87) return this.int87(s); throw new Ex('int', `${WHY.int} (int ${hex(n, 2)}h)`); }
      case 0xCE: throw new Ex('int', WHY.int + ' (into)');
      case 0xCF: s.ip = this.pop(s); SR[1] = this.pop(s); s.fl = this.pop(s); return;
      case 0xD4: case 0xD5: throw new Ex('unimp', WHY.unimp + ' (' + hex(b, 2) + 'h)');
      case 0xD7: this.s8(s, 0, this.rb(s, SR[3], (R[3] + (R[0] & 0xFF)) & 0xFFFF)); return;
    }
    if (b >= 0xD0 && b <= 0xD3) { const e = this.modrm(s); if (e.reg === 6) throw new Ex('inv', WHY.inv); this.shift(s, e, b & 1, e.reg, b >= 0xD2 ? R[1] & 0xFF : 1); return; }
    if (b >= 0xD8 && b <= 0xDF) throw new Ex('uns', WHY.uns + ' (FPU)');
    switch (b) {
      case 0xE0: case 0xE1: case 0xE2: { const d = sx8(this.fb(s)); R[1] = (R[1] - 1) & 0xFFFF; const z = this.getF(s, ZF);
        if (R[1] !== 0 && (b === 0xE2 || (b === 0xE1 ? z : !z))) s.ip = (s.ip + d) & 0xFFFF; return; }
      case 0xE3: { const d = sx8(this.fb(s)); if (R[1] === 0) s.ip = (s.ip + d) & 0xFFFF; return; }
      case 0xE4: case 0xE5: case 0xE6: case 0xE7: case 0xEC: case 0xED: case 0xEE: case 0xEF: case 0xF0: case 0xF4: throw new Ex('uns', WHY.uns + ' (' + hex(b, 2) + 'h)');
      case 0xE8: { const d = this.fw(s); this.callNear(s, (s.ip + d) & 0xFFFF); return; }
      case 0xE9: { const d = this.fw(s); s.ip = (s.ip + d) & 0xFFFF; return; }
      case 0xEA: { const ip = this.fw(s), cs = this.fw(s); s.ip = ip; SR[1] = cs; return; }
      case 0xEB: { const d = sx8(this.fb(s)); s.ip = (s.ip + d) & 0xFFFF; return; }
      case 0xF2: case 0xF3: return this.rep(s, b);
      case 0xF5: s.fl ^= CF; return;
      case 0xF8: this.setF(s, CF, 0); return; case 0xF9: this.setF(s, CF, 1); return;
      case 0xFA: this.setF(s, IF_, 0); return; case 0xFB: this.setF(s, IF_, 1); return;
      case 0xFC: this.setF(s, DF, 0); return; case 0xFD: this.setF(s, DF, 1); return;
      case 0xF6: case 0xF7: return this.grp3(s, b & 1);
      case 0xFE: { const e = this.modrm(s); if (e.reg === 0) this.sm8(s, e, this.inc8(s, this.gm8(s, e))); else if (e.reg === 1) this.sm8(s, e, this.dec8(s, this.gm8(s, e))); else throw new Ex('inv', WHY.inv); return; }
      case 0xFF: { const e = this.modrm(s);
        switch (e.reg) {
          case 0: this.sm16(s, e, this.inc16(s, this.gm16(s, e))); return;
          case 1: this.sm16(s, e, this.dec16(s, this.gm16(s, e))); return;
          case 2: this.callNear(s, this.gm16(s, e)); return;
          case 3: { if (!e.mem) throw new Ex('inv', WHY.inv); const ip = this.rw(s, e.seg, e.off), cs = this.rw(s, e.seg, (e.off + 2) & 0xFFFF); this.callFar(s, cs, ip); return; }
          case 4: s.ip = this.gm16(s, e); return;
          case 5: { if (!e.mem) throw new Ex('inv', WHY.inv); const ip = this.rw(s, e.seg, e.off), cs = this.rw(s, e.seg, (e.off + 2) & 0xFFFF); SR[1] = cs; s.ip = ip; return; }
          case 6: this.push(s, this.gm16(s, e)); return;
          default: throw new Ex('inv', WHY.inv);
        } }
    }
    throw new Ex('inv', WHY.inv + ' (' + hex(b, 2) + 'h)');
  }
  grp3(s, w) {
    const e = this.modrm(s), R = s.R;
    switch (e.reg) {
      case 0: if (w) this.alu16(s, 4, this.gm16(s, e), this.fw(s)); else this.alu8(s, 4, this.gm8(s, e), this.fb(s)); return;
      case 1: throw new Ex('inv', WHY.inv);
      case 2: if (w) this.sm16(s, e, this.gm16(s, e) ^ 0xFFFF); else this.sm8(s, e, this.gm8(s, e) ^ 0xFF); return;
      case 3: if (w) this.sm16(s, e, this.alu16(s, 5, 0, this.gm16(s, e))); else this.sm8(s, e, this.alu8(s, 5, 0, this.gm8(s, e))); return;
      case 4: if (w) { const r = R[0] * this.gm16(s, e); R[2] = Math.floor(r / 65536) & 0xFFFF; R[0] = r & 0xFFFF; const on = R[2] !== 0; this.setF(s, OF, on); this.setF(s, CF, on); }
              else { const r = (R[0] & 0xFF) * this.gm8(s, e); R[0] = r & 0xFFFF; const on = (r >> 8) !== 0; this.setF(s, OF, on); this.setF(s, CF, on); } return;
      /* כמו ב-Java: ההמרה ל-short/int לפני הבדיקה מפספסת חלק מהגלישות */
      case 6: if (w) { const num = R[2] * 65536 + R[0], dv = this.gm16(s, e); if (!dv) throw new Ex('div', WHY.div); const q = Math.floor(num / dv); if ((q | 0) > 0xFFFF) throw new Ex('div', WHY.div); R[0] = q & 0xFFFF; R[2] = (num % dv) & 0xFFFF; }
              else { const num = R[0], dv = this.gm8(s, e); if (!dv) throw new Ex('div', WHY.div); const q = Math.floor(num / dv); if (((q << 16) >> 16) > 0xFF) throw new Ex('div', WHY.div); R[0] = (((num % dv) & 0xFF) << 8) | (q & 0xFF); } return;
      default: throw new Ex('unimp', WHY.unimp + ' (imul/idiv)');
    }
  }
  /* rep: איטרציה אחת בכל תור. IP חוזר 2 אחורה עד ש-CX נגמר (תור נוסף בסוף, כמו במנוע) */
  rep(s, pre) {
    const nx = this.fb(s), R = s.R; let done = true;
    if (R[1] !== 0) { R[1] = (R[1] - 1) & 0xFFFF; done = false; }
    const okF2 = [0xA6, 0xA7, 0xAE, 0xAF], okF3 = [0xA4, 0xA5, 0xA6, 0xA7, 0xAA, 0xAB, 0xAC, 0xAD, 0xAE, 0xAF];
    if (!(pre === 0xF2 ? okF2 : okF3).includes(nx)) throw new Ex('inv', WHY.inv + ' (rep לפני ' + hex(nx, 2) + 'h)');
    if (!done) {
      const w = nx & 1, base = nx & 0xFE;
      if (base === 0xA4) this.movs(s, w); else if (base === 0xAA) this.stos(s, w); else if (base === 0xAC) this.lods(s, w);
      else { if (base === 0xA6) this.cmps(s, w); else this.scas(s, w); const z = this.getF(s, ZF); done = pre === 0xF2 ? z : !z; }
    }
    if (!done) s.ip = (s.ip - 2) & 0xFFFF;
  }
  int86(s) {
    if (s.b1 === 0) return; s.b1--;
    const R = s.R;
    for (let i = 0; i < 64; i++) { this.ww(s, s.SR[0], R[7], R[0]); this.ww(s, s.SR[0], (R[7] + 2) & 0xFFFF, R[2]); R[7] = (R[7] + this.dlt(s, 4)) & 0xFFFF; }
  }
  int87(s) {
    if (s.b2 === 0) return; s.b2--;
    const R = s.R, es = s.SR[0], neg = this.getF(s, DF);
    for (let i = 0; i <= 0xFFFF; i++) {
      const o = (R[7] + (neg ? -i : i)) & 0xFFFF;
      if (this.rw(s, es, o) === R[0] && this.rw(s, es, (o + 2) & 0xFFFF) === R[2]) { this.ww(s, es, o, R[3]); this.ww(s, es, (o + 2) & 0xFFFF, R[1]); return; }
    }
  }
  /* ---------- סבב, לפי War.nextRound ---------- */
  exec(s) {
    try { this.op(s); s.ops++; }
    catch (e) { if (!(e instanceof Ex)) throw e; this.kill(s, e.why); return false; }
    return true;
  }
  kill(s, why) { if (!s.alive) return; s.alive = false; s.why = why; s.diedAt = this.round; this.alive--; if (!s.zombie) this.survAlive--; }
  aliveGroups() { return new Set(this.S.filter(s => s.alive && !s.zombie).map(s => s.team)).size; }
  over() { return this.round >= this.opts.rounds || this.alive <= 1 || this.survAlive === 1 || (this.survAlive === 2 && this.aliveGroups() === 1); }
  step() {
    if (this.over()) return false;
    const round = this.round;
    for (const s of this.S) {
      if (!s.alive) continue;
      if (!this.exec(s)) continue;
      if (s.zombie) { const more = this.opts.zombieSpeed * (s.zombieH ? 2 : 1) - 1; for (let j = 0; j < more && s.alive; j++) this.exec(s); }
      else {
        if (round % 5 === 0 && s.energy > 0) s.energy--;
        const sp = s.energy === 0 ? 0 : Math.min(16, 1 + Math.floor(Math.log2(s.energy)));
        if (this.rint(16) < sp) this.exec(s);
      }
    }
    this.round++;
    return true;
  }
  run(n) { let k = 0; while (k++ < n && this.step()); return this.over(); }
  /* ניקוד: כל שורד חי (לא זומבי) מקבל 1 חלקי מספר השורדים החיים. ניקוד צוות = סכום */
  finish() {
    const alive = this.S.filter(s => s.alive && !s.zombie);
    alive.forEach(s => { this.teams[s.team].score += 1 / this.survAlive; });
    return [...new Set(alive.map(s => s.team))];
  }
  /* לתאימות לממשק */
  get ARENA() { return ARENA_SEG; }
}

function tournament(players, games, rounds = MAX_ROUND, seed = 12345) {
  const score = {}, deaths = {}; let totalRounds = 0;
  for (let g = 0; g < games; g++) {
    const w = new War(players, { rounds, seed: seed + g * 7919 });
    w.run(rounds); w.finish(); totalRounds += w.round;
    w.teams.forEach(t => { if (!t.zombie) score[t.name] = (score[t.name] || 0) + t.score; });
    w.S.forEach(s => { if (!s.alive) { const d = deaths[s.name] = deaths[s.name] || {}; const k = s.why.replace(/ \(.*\)$/, ''); d[k] = (d[k] || 0) + 1; } });
  }
  return { score, deaths, avgRounds: Math.round(totalRounds / games) };
}

G.ENGINE = { War, tournament, ARENA_SEG, ARENA_LIN, hex, Ex, CF, PF, ZF, SF, DF, OF, IF: IF_ };
})(typeof window !== 'undefined' ? window : globalThis);
