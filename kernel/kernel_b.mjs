// kernel_b.mjs -- independent checker B.
//
// Computes every fact listed in specs/facts.json from data/jacobian.json and
// data/hadamard668.json and prints one JSON object {id: value} on stdout.
//
// Run from the repository root:   node kernel/kernel_b.mjs
// Optional:                       node kernel/kernel_b.mjs --verbose   (diagnostics on stderr)
//
// Node standard library only. No network. No file is written.
// Exact arithmetic (BigInt rationals) for everything in the jac.* and scale.* facts.
// Second edition (41 facts): the three jac.*_identity facts are decided symbolically
// as identities of Laurent polynomials over the rationals, never by sampling; the
// had.seq/paf/level/flips facts are integer arithmetic; only had.spectrum_ranges and
// had.flip_example use doubles, as definitions.spectrum prescribes.
// No expected value appears anywhere in this file: every output is computed.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERBOSE = process.argv.includes('--verbose');
const note = (...a) => { if (VERBOSE) process.stderr.write(a.join(' ') + '\n'); };
const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

function assert(cond, msg) {
  if (!cond) throw new Error('internal check failed: ' + msg);
}

const SPEC = readJSON('specs/facts.json');
const JAC = readJSON('data/jacobian.json');
const HAD = readJSON('data/hadamard668.json');
const statementOf = (id) => {
  const f = SPEC.facts.find((x) => x.id === id);
  assert(f, 'fact ' + id + ' not in specs/facts.json');
  return f.statement;
};

// ---------------------------------------------------------------------------
// Exact rationals: {n, d} BigInt, d > 0, lowest terms.
// ---------------------------------------------------------------------------

function bgcd(a, b) {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b !== 0n) { const t = a % b; a = b; b = t; }
  return a;
}
function Q(n, d = 1n) {
  if (d === 0n) throw new Error('division by zero');
  if (d < 0n) { n = -n; d = -d; }
  const g = bgcd(n, d);
  if (g > 1n) { n /= g; d /= g; }
  return { n, d };
}
const Q0 = Q(0n), Q1 = Q(1n);
const qadd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qsub = (a, b) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
const qmul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qneg = (a) => ({ n: -a.n, d: a.d });
const qeq = (a, b) => a.n === b.n && a.d === b.d;
const qzero = (a) => a.n === 0n;
function qpow(a, e) { let r = Q1; for (let i = 0; i < e; i++) r = qmul(r, a); return r; }
// fraction_format: 'p/q' in lowest terms with q>1, or 'p' for an integer; sign in front.
const qstr = (a) => (a.d === 1n ? a.n.toString() : a.n.toString() + '/' + a.d.toString());
function qparse(s) {
  const m = /^\s*(-?\d+)\s*(?:\/\s*(\d+))?\s*$/.exec(s);
  if (!m) throw new Error('not a fraction: ' + JSON.stringify(s));
  return Q(BigInt(m[1]), m[2] === undefined ? 1n : BigInt(m[2]));
}

// Round the exact rational num/den to `digits` decimals, half away from zero.
function roundRatStr(num, den, digits) {
  if (den < 0n) { num = -num; den = -den; }
  const neg = num < 0n;
  const a = neg ? -num : num;
  const scale = 10n ** BigInt(digits);
  const r = (2n * a * scale + den) / (2n * den); // floor(a*scale/den + 1/2): ties go up in magnitude
  let s = r.toString();
  if (digits > 0) {
    s = s.padStart(digits + 1, '0');
    s = s.slice(0, s.length - digits) + '.' + s.slice(s.length - digits);
  }
  return (neg && r !== 0n ? '-' : '') + s;
}
// The exact value of a finite double as a rational [num, den].
function doubleToRat(x) {
  if (!Number.isFinite(x)) throw new Error('non-finite double: ' + x);
  const dv = new DataView(new ArrayBuffer(8));
  dv.setFloat64(0, x);
  const bits = dv.getBigUint64(0);
  const sign = bits >> 63n;
  const e = Number((bits >> 52n) & 0x7ffn);
  const f = bits & ((1n << 52n) - 1n);
  const m = e === 0 ? f : f | (1n << 52n);
  const ex = e === 0 ? -1074 : e - 1075;
  const num = sign ? -m : m;
  return ex >= 0 ? [num << BigInt(ex), 1n] : [num, 1n << BigInt(-ex)];
}
function roundDoubleStr(x, digits) {
  const [num, den] = doubleToRat(x);
  const s = roundRatStr(num, den, digits);
  // Cross-check against the language's own exact decimal conversion (valid for x >= 0,
  // where toFixed's tie rule coincides with half-away-from-zero).
  if (x >= 0 && x < 1e21) assert(s === x.toFixed(digits), 'rounding of ' + x);
  return s;
}

// ---------------------------------------------------------------------------
// Polynomials in the listed variables over Q: Map "e0,e1,e2" -> {e:[...], c:Q}.
// ---------------------------------------------------------------------------

const VARS = JAC.variables;
const NV = VARS.length;

function pconst(c) {
  const p = new Map();
  if (!qzero(c)) { const e = new Array(NV).fill(0); p.set(e.join(','), { e, c }); }
  return p;
}
function pvar(i) {
  const e = new Array(NV).fill(0); e[i] = 1;
  return new Map([[e.join(','), { e, c: Q1 }]]);
}
function paddTerm(p, e, c) {
  const k = e.join(',');
  const cur = p.get(k);
  const s = cur ? qadd(cur.c, c) : c;
  if (qzero(s)) p.delete(k); else p.set(k, { e, c: s });
}
function padd(a, b) { const r = new Map(a); for (const t of b.values()) paddTerm(r, t.e, t.c); return r; }
function pneg(a) { const r = new Map(); for (const [k, t] of a) r.set(k, { e: t.e, c: qneg(t.c) }); return r; }
function psub(a, b) { return padd(a, pneg(b)); }
function pmul(a, b) {
  const r = new Map();
  for (const s of a.values()) for (const t of b.values()) {
    paddTerm(r, s.e.map((x, i) => x + t.e[i]), qmul(s.c, t.c));
  }
  return r;
}
function ppow(a, n) { let r = pconst(Q1); for (let i = 0; i < n; i++) r = pmul(r, a); return r; }
function pderiv(a, v) {
  const r = new Map();
  for (const t of a.values()) {
    if (t.e[v] === 0) continue;
    const e = t.e.slice(); e[v] -= 1;
    paddTerm(r, e, qmul(t.c, Q(BigInt(t.e[v]))));
  }
  return r;
}
function peval(a, pt) {
  let s = Q0;
  for (const t of a.values()) {
    let m = t.c;
    for (let i = 0; i < NV; i++) m = qmul(m, qpow(pt[i], t.e[i]));
    s = qadd(s, m);
  }
  return s;
}
function pdegree(a) {
  let d = null;
  for (const t of a.values()) { const td = t.e.reduce((x, y) => x + y, 0); if (d === null || td > d) d = td; }
  return d; // null for the zero polynomial
}
function pIsConstant(a) {
  for (const t of a.values()) if (t.e.some((x) => x !== 0)) return false;
  return true;
}
function peq(a, b) {
  if (a.size !== b.size) return false;
  for (const [k, t] of a) { const u = b.get(k); if (!u || !qeq(t.c, u.c)) return false; }
  return true;
}

// ---------------------------------------------------------------------------
// Parser for the grammar stated in data/jacobian.json:
//   integer literals, variables, binary + - *, unary minus, ^ with a non-negative
//   integer exponent, parentheses; ^ above * above + and -.
//
//   expr  := term (('+' | '-') term)*
//   term  := unary ('*' unary)*
//   unary := '-' unary | power          (so -x^2 means -(x^2))
//   power := atom ('^' INTEGER)?        (a chained a^b^c is rejected, not guessed)
//   atom  := INTEGER | VARIABLE | '(' expr ')'
// ---------------------------------------------------------------------------

function tokenize(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i++; continue; }
    if (ch >= '0' && ch <= '9') {
      let j = i; while (j < src.length && src[j] >= '0' && src[j] <= '9') j++;
      toks.push({ t: 'int', v: BigInt(src.slice(i, j)), pos: i }); i = j; continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i; while (j < src.length && /[A-Za-z_0-9]/.test(src[j])) j++;
      const name = src.slice(i, j);
      const idx = VARS.indexOf(name);
      if (idx < 0) throw new Error('unknown variable ' + JSON.stringify(name) + ' at ' + i + ' in ' + src);
      toks.push({ t: 'var', v: idx, pos: i }); i = j; continue;
    }
    if ('+-*^()'.includes(ch)) { toks.push({ t: ch, pos: i }); i++; continue; }
    throw new Error('unexpected character ' + JSON.stringify(ch) + ' at ' + i + ' in ' + src);
  }
  toks.push({ t: 'end', pos: src.length });
  return toks;
}
function parseFormula(src) {
  const toks = tokenize(src);
  let k = 0;
  const peek = () => toks[k].t;
  const fail = (what) => { throw new Error('parse error: expected ' + what + ' at ' + toks[k].pos + ' in ' + src); };
  function expr() {
    let l = term();
    while (peek() === '+' || peek() === '-') { const op = toks[k++].t; l = { op, l, r: term() }; }
    return l;
  }
  function term() {
    let l = unary();
    while (peek() === '*') { k++; l = { op: '*', l, r: unary() }; }
    return l;
  }
  function unary() {
    if (peek() === '-') { k++; return { op: 'neg', a: unary() }; }
    return power();
  }
  function power() {
    const base = atom();
    if (peek() !== '^') return base;
    k++;
    if (peek() !== 'int') fail('a non-negative integer exponent');
    const n = toks[k++].v;
    if (peek() === '^') fail('no chained ^ (not defined by the grammar)');
    if (n > 100000n) fail('a reasonable exponent');
    return { op: '^', a: base, n: Number(n) };
  }
  function atom() {
    const tk = toks[k];
    if (tk.t === 'int') { k++; return { op: 'int', v: tk.v }; }
    if (tk.t === 'var') { k++; return { op: 'var', v: tk.v }; }
    if (tk.t === '(') { k++; const e = expr(); if (peek() !== ')') fail("')'"); k++; return e; }
    return fail('a number, a variable or (');
  }
  const ast = expr();
  if (peek() !== 'end') fail('end of formula');
  return ast;
}
// Expand an AST to a polynomial.
function expand(a) {
  switch (a.op) {
    case 'int': return pconst(Q(a.v));
    case 'var': return pvar(a.v);
    case 'neg': return pneg(expand(a.a));
    case '+': return padd(expand(a.l), expand(a.r));
    case '-': return psub(expand(a.l), expand(a.r));
    case '*': return pmul(expand(a.l), expand(a.r));
    case '^': return ppow(expand(a.a), a.n);
    default: throw new Error('bad node');
  }
}
// Evaluate an AST directly at a rational point, together with its partial
// derivative in variable dv (forward-mode dual numbers). This path never touches
// the expanded polynomials and is used only to cross-check them.
function evalDual(a, pt, dv) {
  switch (a.op) {
    case 'int': return [Q(a.v), Q0];
    case 'var': return [pt[a.v], a.v === dv ? Q1 : Q0];
    case 'neg': { const [v, d] = evalDual(a.a, pt, dv); return [qneg(v), qneg(d)]; }
    case '+': { const [v, d] = evalDual(a.l, pt, dv), [w, e] = evalDual(a.r, pt, dv); return [qadd(v, w), qadd(d, e)]; }
    case '-': { const [v, d] = evalDual(a.l, pt, dv), [w, e] = evalDual(a.r, pt, dv); return [qsub(v, w), qsub(d, e)]; }
    case '*': { const [v, d] = evalDual(a.l, pt, dv), [w, e] = evalDual(a.r, pt, dv); return [qmul(v, w), qadd(qmul(d, w), qmul(v, e))]; }
    case '^': {
      const [v, d] = evalDual(a.a, pt, dv);
      if (a.n === 0) return [Q1, Q0];
      return [qpow(v, a.n), qmul(qmul(Q(BigInt(a.n)), qpow(v, a.n - 1)), d)];
    }
    default: throw new Error('bad node');
  }
}
function det3q(m) {
  const mm = (a, b) => qmul(a, b);
  return qadd(qsub(
    mm(m[0][0], qsub(mm(m[1][1], m[2][2]), mm(m[1][2], m[2][1]))),
    mm(m[0][1], qsub(mm(m[1][0], m[2][2]), mm(m[1][2], m[2][0])))),
    mm(m[0][2], qsub(mm(m[1][0], m[2][1]), mm(m[1][1], m[2][0]))));
}
function det3p(m) {
  return padd(psub(
    pmul(m[0][0], psub(pmul(m[1][1], m[2][2]), pmul(m[1][2], m[2][1]))),
    pmul(m[0][1], psub(pmul(m[1][0], m[2][2]), pmul(m[1][2], m[2][0])))),
    pmul(m[0][2], psub(pmul(m[1][0], m[2][1]), pmul(m[1][1], m[2][0]))));
}

function parserSelfTest() {
  assert(NV === 3, 'three variables expected');
  const P = (s) => expand(parseFormula(s));
  const [x, y, z] = [pvar(0), pvar(1), pvar(2)];
  const c = (n) => pconst(Q(BigInt(n)));
  // (x+1)^2 = x^2 + 2x + 1, built by hand
  assert(peq(P(VARS[0] + '^2 + 2*' + VARS[0] + ' + 1'), P('(' + VARS[0] + '+1)^2')), 'binomial square');
  assert(peq(P('(' + VARS[0] + '+1)^2'), padd(padd(pmul(x, x), pmul(c(2), x)), c(1))), 'binomial by hand');
  // precedence: ^ above * above + -
  assert(peq(P('2*' + VARS[0] + '^3'), pmul(c(2), pmul(x, pmul(x, x)))), '^ above *');
  assert(peq(P('1 + 2*3'), c(7)), '* above +');
  assert(peq(P('10 - 3 - 2'), c(5)), 'left-associative -');
  assert(peq(P('-' + VARS[0] + '^2'), pneg(pmul(x, x))), 'unary minus below ^');
  assert(peq(P('2*-3'), c(-6)), 'unary minus as a factor');
  assert(peq(P(VARS[1] + '^0'), c(1)), 'zero exponent');
  assert(peq(P('(' + VARS[0] + '-' + VARS[1] + ')*(' + VARS[0] + '+' + VARS[1] + ') - ' + VARS[0] + '^2 + ' + VARS[1] + '^2'), new Map()), 'difference of squares cancels');
  assert(peq(pderiv(P(VARS[0] + '^3*' + VARS[2] + ' + ' + VARS[1]), 0), pmul(c(3), pmul(pmul(x, x), z))), 'derivative');
  assert(pdegree(P(VARS[0] + '*' + VARS[1] + '*' + VARS[2] + ' + ' + VARS[0])) === 3, 'degree');
  assert(qstr(Q(6n, -4n)) === '-3/2' && qstr(Q(4n, 2n)) === '2' && qstr(Q(0n, 5n)) === '0', 'fraction format');
  assert(qstr(qparse('-3/2')) === '-3/2' && qstr(qparse('13/2')) === '13/2' && qstr(qparse('0')) === '0', 'fraction parse');
  let threw = false; try { parseFormula('2' + VARS[0]); } catch { threw = true; }
  assert(threw, 'implicit multiplication must be rejected');
  assert(roundRatStr(1n, 8n, 2) === '0.13' && roundRatStr(-1n, 8n, 2) === '-0.13' && roundRatStr(5n, 2n, 0) === '3'
    && roundRatStr(1n, 3n, 4) === '0.3333' && roundRatStr(2n, 3n, 4) === '0.6667' && roundRatStr(-1n, 1000n, 2) === '0.00', 'rounding');
  assert(roundDoubleStr(0.5, 0) === '1' && roundDoubleStr(1.25, 1) === '1.3' && roundDoubleStr(2.675, 2) === '2.67', 'double rounding');
}

function computeJacobian() {
  parserSelfTest();
  assert(JAC.map.length === 3 && JAC.points.length === 3, 'three formulas and three points expected');
  const asts = JAC.map.map(parseFormula);
  const polys = asts.map(expand);
  const points = JAC.points.map((p) => { assert(p.length === NV, 'point arity'); return p.map(qparse); });

  // Matrix of partial derivatives and its determinant, as polynomials.
  const J = polys.map((f) => VARS.map((_, v) => pderiv(f, v)));
  const det = det3p(J);

  // Cross-checks through the unexpanded formulas (dual-number evaluation) at the
  // given points and at a fixed grid of other rational points.
  const probes = points.slice();
  for (const a of [-2n, 1n, 3n]) for (const b of [-1n, 2n]) probes.push([Q(a, 3n), Q(b, 2n), Q(a + b, 5n)]);
  probes.push([Q(7n), Q(-5n), Q(11n)], [Q0, Q0, Q0]);
  for (const pt of probes) {
    const Jn = asts.map((a, i) => VARS.map((_, v) => {
      const [val, d] = evalDual(a, pt, v);
      assert(qeq(val, peval(polys[i], pt)), 'expanded f' + (i + 1) + ' agrees with the formula at a point');
      assert(qeq(d, peval(J[i][v], pt)), 'expanded derivative agrees with the formula derivative at a point');
      return d;
    }));
    assert(qeq(det3q(Jn), peval(det, pt)), 'determinant polynomial agrees with pointwise determinant');
  }

  const images = points.map((pt) => polys.map((f) => peval(f, pt)));
  let distinct = true;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    if (points[i].every((c, t) => qeq(c, points[j][t]))) distinct = false;
  }
  note('jac: term counts', polys.map((p) => p.size).join(','), '| det terms', det.size);
  return {
    'jac.det': pIsConstant(det) ? qstr(peval(det, [Q0, Q0, Q0])) : 'not constant',
    'jac.images': images.map((im) => im.map(qstr)),
    'jac.distinct': distinct,
    'jac.degrees': polys.map(pdegree),
  };
}

// ---------------------------------------------------------------------------
// The matrix H, built only from the construction text of data/hadamard668.json.
// ---------------------------------------------------------------------------

function buildH() {
  const n = HAD.n;
  const mod = (v) => ((v % n) + n) % n;
  const vec = (s) => {
    assert(s.length === n, 'vector length is n');
    return Array.from(s, (ch) => { if (ch === '+') return 1; if (ch === '-') return -1; throw new Error('bad sign character ' + JSON.stringify(ch)); });
  };
  const a = vec(HAD.a), b = vec(HAD.b), c = vec(HAD.c), d = vec(HAD.d);
  // rotl(x,i)[j] = x[(j+i) mod n];  rotr(x,i)[j] = x[(j-i) mod n]
  const rotl = (x, i) => x.map((_, j) => x[mod(j + i)]);
  const rotr = (x, i) => x.map((_, j) => x[mod(j - i)]);
  // L(x): row i is rotl(x,i).  R(x): row i is rotr(x,i).
  const L = (x) => x.map((_, i) => rotl(x, i));
  const R = (x) => x.map((_, i) => rotr(x, i));
  // T(x)[j] = x[(n-2-j) mod n];  neg(x)[j] = -x[j]
  const T = (x) => x.map((_, j) => x[mod(n - 2 - j)]);
  const neg = (x) => x.map((v) => -v);
  const blocks = [
    [R(a), L(b), L(c), L(d)],
    [L(neg(b)), R(a), L(T(d)), L(neg(T(c)))],
    [L(neg(c)), L(neg(T(d))), R(a), L(T(b))],
    [L(neg(d)), L(T(c)), L(neg(T(b))), R(a)],
  ];
  // core: 4n-by-4n, assembled from the 4-by-4 arrangement of n-by-n blocks.
  const core = [];
  for (let I = 0; I < 4; I++) for (let i = 0; i < n; i++) {
    let row = [];
    for (let Jb = 0; Jb < 4; Jb++) row = row.concat(blocks[I][Jb][i]);
    core.push(row);
  }
  // h0 rows 0..3: k[i], then tb[i][0] n times, ..., tb[i][3] n times.
  const h0 = [];
  for (let i = 0; i < 4; i++) {
    let row = HAD.k[i].slice();
    for (let t = 0; t < 4; t++) row = row.concat(new Array(n).fill(HAD.tb[i][t]));
    h0.push(row);
  }
  // h0 row 4+I*n+i: lb[I] followed by row I*n+i of core.
  for (let I = 0; I < 4; I++) for (let i = 0; i < n; i++) {
    assert(h0.length === 4 + I * n + i, 'h0 row position');
    h0.push(HAD.lb[I].concat(core[I * n + i]));
  }
  // p: for i in 0..3, the index i followed by 4+i*n, ..., 4+i*n+n-1.
  const p = [];
  for (let i = 0; i < 4; i++) { p.push(i); for (let t = 0; t < n; t++) p.push(4 + i * n + t); }
  // H[r][c] = h0[p[r]][p[c]]
  const H = p.map((pr) => p.map((pc) => h0[pr][pc]));
  note('had: p is a permutation of 0..' + (h0.length - 1) + ':',
    String(new Set(p).size === p.length && p.length === h0.length && p.every((v) => v >= 0 && v < h0.length)),
    '| declared order', HAD.order, '| rows built', H.length);
  return H;
}

function computeHadamard() {
  const H = buildH();
  const N = H.length;
  const square = H.every((row) => row.length === N);
  const entriesOk = square && H.every((row) => row.every((v) => v === 1 || v === -1));
  assert(entriesOk, 'H must be square with entries 1/-1 for the remaining facts to be defined');

  const M = new Int8Array(N * N);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) M[r * N + c] = H[r][c];
  const dot = (A, i, j) => { let s = 0; const x = i * N, y = j * N; for (let t = 0; t < N; t++) s += A[x + t] * A[y + t]; return s; };
  // All unordered pairs of distinct rows with non-zero dot product.
  const badPairs = (A) => {
    const out = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (dot(A, i, j) !== 0) out.push([i, j]);
    return out;
  };

  let pairs = 0;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) pairs++;
  const bad = badPairs(M).length;

  let text = '';
  for (let r = 0; r < N; r++) {
    let line = '';
    for (let c = 0; c < N; c++) line += M[r * N + c] === 1 ? '+' : '-';
    text += line + '\n';
  }
  const sha = crypto.createHash('sha256').update(text, 'latin1').digest('hex');

  // The 2N vectors: rows and their negations. Smallest Hamming distance between
  // two different vectors (a pair of identical vectors is not "two different vectors").
  const V = new Int8Array(2 * N * N);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { V[r * N + c] = M[r * N + c]; V[(N + r) * N + c] = -M[r * N + c]; }
  let minDist = null, identical = 0;
  for (let u = 0; u < 2 * N; u++) for (let v = u + 1; v < 2 * N; v++) {
    let dist = 0; const x = u * N, y = v * N;
    for (let t = 0; t < N; t++) if (V[x + t] !== V[y + t]) dist++;
    if (dist === 0) { identical++; continue; }
    if (minDist === null || dist < minDist) minDist = dist;
  }
  note('had: identical vector pairs among the', 2 * N, 'vectors:', identical);

  // Flip tests. The coordinates are read from the statement in specs/facts.json.
  const stmt = statementOf('had.flip_tests');
  const lm = /in (\[\[[\d,\s\[\]]*\]\])/.exec(stmt);
  assert(lm, 'flip list found in statement');
  const flips = JSON.parse(lm[1]);
  const flipTests = flips.map(([r, c]) => {
    assert(Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < N && c >= 0 && c < N, 'flip coordinates in range');
    const A = Int8Array.from(M);
    A[r * N + c] = -A[r * N + c];
    const bp = badPairs(A);
    // Row indices that occur in every bad pair.
    const common = [];
    if (bp.length > 0) for (const cand of bp[0]) if (bp.every(([i, j]) => i === cand || j === cand)) common.push(cand);
    if (common.length !== 1) {
      note('had.flip_tests: no unique common row for flip', r, c, '-> candidates', JSON.stringify(common));
      return [bp.length, null, null];
    }
    const row = common[0];
    // Every bad pair contains `row`, and flipping an entry of `row` changes only
    // the dot products that involve `row`. So the changed-again matrix has no bad
    // pair exactly when `row` is orthogonal to every other row.
    const fixes = [];
    for (let c2 = 0; c2 < N; c2++) {
      A[row * N + c2] = -A[row * N + c2];
      let ok = true;
      for (let j = 0; j < N && ok; j++) if (j !== row && dot(A, row, j) !== 0) ok = false;
      if (ok) {
        assert(badPairs(A).length === 0, 'full recount after the repairing flip'); // complete recount, no shortcut
        fixes.push(c2);
      }
      A[row * N + c2] = -A[row * N + c2];
    }
    if (fixes.length !== 1) {
      note('had.flip_tests: repairing column not unique for flip', r, c, '-> candidates', JSON.stringify(fixes));
      return [bp.length, row, null];
    }
    return [bp.length, row, fixes[0]];
  });

  return {
    'had.order': N,
    'had.entries_ok': entriesOk,
    'had.pairs': pairs,
    'had.bad_pairs': bad,
    'had.sha256': sha,
    'had.code_min_distance': minDist,
    'had.flip_tests': flipTests,
  };
}

// ---------------------------------------------------------------------------
// Robin ratio and psi (double precision, as the definitions prescribe).
// ---------------------------------------------------------------------------

const LIMIT = 1000000;

function gammaFromSpec() {
  const m = /^\s*(\d+\.\d+)/.exec(SPEC.definitions.gamma);
  assert(m, 'gamma literal found in definitions');
  return Number(m[1]);
}

function computeRobin() {
  const gamma = gammaFromSpec();
  // sigma by a divisor sieve; values stay far below 2^53 so doubles hold them exactly.
  const sigma = new Float64Array(LIMIT + 1);
  for (let d = 1; d <= LIMIT; d++) for (let m = d; m <= LIMIT; m += d) sigma[m] += d;
  // cross-check the sieve against trial division on a prefix and a few large n
  const sigmaTrial = (n) => { let s = 0; for (let d = 1; d * d <= n; d++) if (n % d === 0) { s += d; if (d * d !== n) s += n / d; } return s; };
  for (let n = 1; n <= 3000; n++) assert(sigma[n] === sigmaTrial(n), 'sigma sieve at ' + n);
  for (const n of [5040, 55440, 720720, 999983, 999999, 1000000]) assert(sigma[n] === sigmaTrial(n), 'sigma sieve at ' + n);

  // ratio(n) = sigma(n) / (exp(gamma) * n * ln(ln(n)))
  const ratio = (n) => sigma[n] / (Math.exp(gamma) * n * Math.log(Math.log(n)));

  const exceptions = [];
  let countAbove = 0, maxN = null, maxR = -Infinity, ties = 0, marginOk = true, minGap = Infinity, minGapN = null;
  for (let n = 3; n <= LIMIT; n++) {
    const r = ratio(n);
    const gap = Math.abs(r - 1);
    if (!(gap > 0.000001)) marginOk = false;
    if (gap < minGap) { minGap = gap; minGapN = n; }
    if (n <= 5040) { if (r >= 1) exceptions.push(n); }
    else {
      if (r >= 1) countAbove++;
      if (r > maxR) { maxR = r; maxN = n; ties = 0; } else if (r === maxR) ties++;
    }
  }
  note('robin: smallest |ratio-1| =', minGap, 'at n =', minGapN, '| ties for max above 5040:', ties, '| max ratio above:', maxR);
  return {
    'robin.exceptions': exceptions,
    'robin.ratio_5040': roundDoubleStr(ratio(5040), 5),
    'robin.count_above': countAbove,
    'robin.max_above': [maxN, roundDoubleStr(maxR, 5)],
    'robin.margin_ok': marginOk,
  };
}

function computePsi() {
  // base[m] = p if m = p^k (k >= 1) for a prime p, else 0.
  const composite = new Uint8Array(LIMIT + 1);
  const base = new Int32Array(LIMIT + 1);
  for (let p = 2; p <= LIMIT; p++) {
    if (composite[p]) continue;
    for (let m = 2 * p; m <= LIMIT; m += p) composite[m] = 1;
    for (let q = p; q <= LIMIT; q *= p) base[q] = p;
  }
  // cross-check prime-power detection by direct factoring on a prefix
  for (let m = 2; m <= 5000; m++) {
    let p = 2; while (m % p !== 0) p++;
    let t = m; while (t % p === 0) t /= p;
    assert(base[m] === (t === 1 ? p : 0), 'prime power table at ' + m);
  }
  let psi = 0, holds = true, maxX = null, maxR = -Infinity, ties = 0;
  for (let x = 2; x <= LIMIT; x++) {
    if (base[x] !== 0) psi += Math.log(base[x]); // summed in increasing order of p^k
    if (x < 74) continue;
    const lx = Math.log(x);
    const B = Math.sqrt(x) * (lx * lx) / (8 * Math.PI);
    const r = Math.max(Math.abs(psi - x), Math.abs(psi - (x + 1))) / B;
    if (!(r < 1)) holds = false;
    if (r > maxR) { maxR = r; maxX = x; ties = 0; } else if (r === maxR) ties++;
  }
  note('psi: psi(' + LIMIT + ') =', psi, '| max r =', maxR, 'at x =', maxX, '| ties:', ties);
  return {
    'psi.holds': holds,
    'psi.max': [maxX, roundDoubleStr(maxR, 4)],
  };
}

// ---------------------------------------------------------------------------
// miller(n)
// ---------------------------------------------------------------------------

// Fixed-point natural logarithm of a positive BigInt: returns about ln(n) * 2^P.
const LNP = 256n;
function atanhFixed(num, den) { // atanh(num/den) * 2^P, for 0 <= num/den <= 1/3
  const x = (num << LNP) / den;
  const x2 = (x * x) >> LNP;
  let term = x, sum = 0n, k = 1n;
  while (term !== 0n) { sum += term / k; term = (term * x2) >> LNP; k += 2n; }
  return sum;
}
const LN2_FIXED = 2n * atanhFixed(1n, 3n);
function lnFixed(n) {
  assert(n >= 1n, 'ln of a positive integer');
  const k = BigInt(n.toString(2).length - 1); // 2^k <= n < 2^(k+1)
  const pw = 1n << k;
  return k * LN2_FIXED + 2n * atanhFixed(n - pw, n + pw); // ln n = k ln 2 + 2 atanh((m-1)/(m+1)), m = n/2^k
}
// floor(2 * (ln n)^2), exact: the fixed-point value must be clear of an integer boundary.
function boundExact(n) {
  const Lf = lnFixed(n);
  const v = 2n * Lf * Lf; // scaled by 2^(2P)
  const sh = 2n * LNP;
  const fl = v >> sh;
  const frac = v - (fl << sh);
  const eps = 1n << (sh - 100n);
  assert(frac > eps && frac < (1n << sh) - eps, 'floor(2 ln^2 n) is numerically decidable for n = ' + n);
  return fl;
}
function boundFor(n) { // n: BigInt
  if (n < (1n << 53n)) {
    const l = Math.log(Number(n));
    const v = 2 * (l * l);
    if (Math.abs(v - Math.round(v)) > 1e-6) return BigInt(Math.floor(v));
  }
  return boundExact(n);
}
function powmodBig(a, e, m) {
  let r = 1n; a %= m;
  while (e > 0n) { if (e & 1n) r = (r * a) % m; a = (a * a) % m; e >>= 1n; }
  return r;
}
// BigInt implementation, any odd n >= 3.
function millerBig(n) {
  assert(n >= 3n && (n & 1n) === 1n, 'miller is defined for odd n >= 3');
  let d = n - 1n, s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  const lim0 = boundFor(n);
  const lim = lim0 < n - 2n ? lim0 : n - 2n;
  for (let a = 2n; a <= lim; a++) {
    let x = powmodBig(a, d, n);
    let pass = x === 1n || x === n - 1n;
    for (let r = 1; r < s && !pass; r++) { x = (x * x) % n; if (x === n - 1n) pass = true; }
    if (!pass) return 'composite';
  }
  return 'prime';
}
// Plain-number implementation for n < 2^26 (all products stay below 2^53).
function millerSmall(n) {
  assert(Number.isInteger(n) && n >= 3 && n % 2 === 1 && n < 67108864, 'small miller range');
  let d = n - 1, s = 0;
  while (d % 2 === 0) { d /= 2; s++; }
  const lim = Math.min(n - 2, Number(boundFor(BigInt(n))));
  for (let a = 2; a <= lim; a++) {
    let x = 1, b = a % n, e = d;
    while (e > 0) { if (e % 2 === 1) x = (x * b) % n; b = (b * b) % n; e = Math.floor(e / 2); }
    let pass = x === 1 || x === n - 1;
    for (let r = 1; r < s && !pass; r++) { x = (x * x) % n; if (x === n - 1) pass = true; }
    if (!pass) return 'composite';
  }
  return 'prime';
}

function computeMiller() {
  const TOP = 200001;
  // internal checks of the logarithm and of the two implementations
  for (const n of [2n, 3n, 10n, 561n, 200001n, (1n << 61n) - 1n, (1n << 127n) - 1n]) {
    const approx = Number(lnFixed(n) >> (LNP - 60n)) / 2 ** 60;
    const ref = Math.log(Number(n));
    assert(Math.abs(approx - ref) <= 1e-13 * Math.max(1, ref), 'fixed-point ln at ' + n);
  }
  for (let n = 3; n <= 4001; n += 2) {
    const l = Math.log(n);
    assert(boundExact(BigInt(n)) === BigInt(Math.floor(2 * (l * l))), 'exact and double base bound agree at ' + n);
  }

  // primality by a sieve of Eratosthenes, cross-checked by trial division
  const comp = new Uint8Array(TOP + 1); comp[0] = comp[1] = 1;
  for (let p = 2; p * p <= TOP; p++) if (!comp[p]) for (let m = p * p; m <= TOP; m += p) comp[m] = 1;
  const trialPrime = (n) => { if (n < 2) return false; for (let q = 2; q * q <= n; q++) if (n % q === 0) return false; return true; };

  let mismatches = 0, primeCount = 0;
  const firstMismatches = [];
  for (let n = 3; n <= TOP; n += 2) {
    const isPrime = !comp[n];
    assert(isPrime === trialPrime(n), 'sieve and trial division agree at ' + n);
    if (isPrime) primeCount++;
    const verdict = millerSmall(n);
    if ((verdict === 'prime') !== isPrime) { mismatches++; if (firstMismatches.length < 10) firstMismatches.push(n); }
    // the BigInt implementation must give the same verdict (every n up to 20001, then every 37th odd n)
    if (n <= 20001 || ((n - 3) / 2) % 37 === 0) assert(millerBig(BigInt(n)) === verdict, 'two miller implementations agree at ' + n);
  }
  if (mismatches) note('miller: first mismatches', JSON.stringify(firstMismatches));

  // the sample list is read from the statement in specs/facts.json
  const stmt = statementOf('miller.samples');
  const lm = /in order:\s*([\d,\s]+)\./.exec(stmt);
  assert(lm, 'sample list found in statement');
  const samples = lm[1].split(',').map((s) => s.trim()).filter((s) => s.length > 0).map((s) => BigInt(s));
  const sampleVerdicts = samples.map((n) => {
    const v = millerBig(n);
    note('miller: n =', n.toString(), '| bases 2..' + (boundFor(n) < n - 2n ? boundFor(n) : n - 2n).toString(), '|', v);
    return v;
  });

  return {
    'miller.mismatches': mismatches,
    'miller.prime_count': primeCount,
    'miller.samples': sampleVerdicts,
  };
}

// ---------------------------------------------------------------------------
// Scale and ages (exact integer / rational arithmetic).
// ---------------------------------------------------------------------------

function computeScale() {
  const lines = 17374215n, secondsPerLine = 5n;
  const readSeconds = lines * secondsPerLine;
  const year = 31557600n;
  assert(year === 36525n * 864n, 'a year of 365.25 days in seconds'); // 365.25 * 86400
  const run = 1662n;
  assert(run === 27n * 60n + 42n, '27 minutes 42 seconds');
  const asInt = (b) => { const v = Number(b); assert(Number.isSafeInteger(v), 'safe integer'); return v; };
  return {
    'scale.read_seconds': asInt(readSeconds),
    'scale.read_years': roundRatStr(readSeconds, year, 2),
    'scale.speedup': asInt(readSeconds / run), // BigInt division of positives is floor
    'age.jacobian': 2026 - 1939,
    'age.riemann': 2026 - 1859,
  };
}

// ---------------------------------------------------------------------------
// Second edition: curves through F (jac.strand_*, jac.axis_*, jac.wall_*).
//
// The polynomial maps above add exponent vectors on multiplication and never
// require an exponent to be non-negative, so the same padd/pmul/ppow work for
// Laurent polynomials (integer exponents of either sign). A Laurent polynomial
// is zero as a rational function exactly when it has no terms, so comparing
// term maps decides an identity for all x; nothing here samples.
// ---------------------------------------------------------------------------

function qinv(a) {
  if (qzero(a)) throw new Error('division by zero');
  return Q(a.d, a.n);
}
function qpowInt(a, e) { return e >= 0 ? qpow(a, e) : qpow(qinv(a), -e); }
// Evaluate a Laurent polynomial at a rational point (negative exponents allowed).
function lpeval(a, pt) {
  let s = Q0;
  for (const t of a.values()) {
    let m = t.c;
    for (let i = 0; i < NV; i++) if (t.e[i] !== 0) m = qmul(m, qpowInt(pt[i], t.e[i]));
    s = qadd(s, m);
  }
  return s;
}
// c * (variable v)^e as a (Laurent) polynomial.
function pmono(c, v, e) {
  const p = new Map();
  if (!qzero(c)) { const ex = new Array(NV).fill(0); ex[v] = e; p.set(ex.join(','), { e: ex, c }); }
  return p;
}
// Route 1: substitute Laurent polynomials subs[i] for variable i in an expanded polynomial.
function psubst(a, subs) {
  let r = new Map();
  for (const t of a.values()) {
    let m = pconst(t.c);
    for (let i = 0; i < NV; i++) {
      assert(t.e[i] >= 0, 'substitution source has non-negative exponents');
      if (t.e[i] > 0) m = pmul(m, ppow(subs[i], t.e[i]));
    }
    r = padd(r, m);
  }
  return r;
}
// Route 2: evaluate the unexpanded formula in the Laurent ring, variable i -> subs[i].
function expandWith(a, subs) {
  switch (a.op) {
    case 'int': return pconst(Q(a.v));
    case 'var': return subs[a.v];
    case 'neg': return pneg(expandWith(a.a, subs));
    case '+': return padd(expandWith(a.l, subs), expandWith(a.r, subs));
    case '-': return psub(expandWith(a.l, subs), expandWith(a.r, subs));
    case '*': return pmul(expandWith(a.l, subs), expandWith(a.r, subs));
    case '^': return ppow(expandWith(a.a, subs), a.n);
    default: throw new Error('bad node');
  }
}
// Evaluate the unexpanded formula at a rational point (no derivative).
function evalAst(a, pt) { return evalDual(a, pt, -1)[0]; }

// A monomial in one variable as the definitions and statements write it:
//   '0', '13', '-3/2'            constants
//   'x', '-x', 'x^2'             powers
//   '-3/(2x)', '13/(2x^2)'       p/(q x^k)
//   '-1/x', '1/x^2'              p/x^k
// Returns {c: rational, e: integer exponent of the variable}.
function parseMono(src, name) {
  const s = src.trim();
  let m;
  if ((m = /^(-?\d+)(?:\/(\d+))?$/.exec(s))) return { c: Q(BigInt(m[1]), m[2] === undefined ? 1n : BigInt(m[2])), e: 0 };
  if ((m = new RegExp('^(-?)' + name + '(?:\\^(\\d+))?$').exec(s))) return { c: Q(m[1] ? -1n : 1n), e: m[2] === undefined ? 1 : Number(m[2]) };
  if ((m = new RegExp('^(-?\\d+)/\\((\\d*)' + name + '(?:\\^(\\d+))?\\)$').exec(s))) {
    return { c: Q(BigInt(m[1]), m[2] === '' ? 1n : BigInt(m[2])), e: -(m[3] === undefined ? 1 : Number(m[3])) };
  }
  if ((m = new RegExp('^(-?\\d+)/' + name + '(?:\\^(\\d+))?$').exec(s))) return { c: Q(BigInt(m[1])), e: -(m[2] === undefined ? 1 : Number(m[2])) };
  throw new Error('not a monomial in ' + name + ': ' + JSON.stringify(src));
}
const monoEq = (a, b) => qeq(a.c, b.c) && (qzero(a.c) || a.e === b.e);
const monoAt = (m, x) => qmul(m.c, qpowInt(x, m.e));

function computeCurves() {
  const X = VARS.indexOf('x'), Y = VARS.indexOf('y'), Z = VARS.indexOf('z');
  assert(NV === 3 && X >= 0 && Y >= 0 && Z >= 0, 'variables x, y, z');
  const asts = JAC.map.map(parseFormula);
  const polys = asts.map(expand);
  assert(polys.length === 3, 'three formulas');
  const monoPoly = (m) => pmono(m.c, X, m.e);
  const selfSubs = VARS.map((_, i) => pvar(i));

  // Internal checks of the new machinery.
  assert(monoEq(parseMono('-7/(5t)', 't'), { c: Q(-7n, 5n), e: -1 }) && monoEq(parseMono('11/(6t^4)', 't'), { c: Q(11n, 6n), e: -4 })
    && monoEq(parseMono('9/(t^3)', 't'), { c: Q(9n), e: -3 }) && monoEq(parseMono('-2/t', 't'), { c: Q(-2n), e: -1 })
    && monoEq(parseMono('8/t^2', 't'), { c: Q(8n), e: -2 }) && monoEq(parseMono(' t ', 't'), { c: Q1, e: 1 })
    && monoEq(parseMono('-t^5', 't'), { c: Q(-1n), e: 5 }) && monoEq(parseMono('0', 't'), { c: Q0, e: 0 })
    && monoEq(parseMono('-10/4', 't'), { c: Q(-5n, 2n), e: 0 }), 'monomial parser');
  { let threw = false; try { parseMono('1/(2t+1)', 't'); } catch { threw = true; } assert(threw, 'non-monomials are rejected'); }
  assert(qeq(monoAt(parseMono('11/(6t^4)', 't'), Q(-1n, 2n)), Q(88n, 3n)), 'monomial evaluation');
  assert(pmul(pmono(Q(2n), X, -3), pmono(Q(1n, 2n), X, 3)).size === 1 && peq(pmul(pmono(Q(2n), X, -3), pmono(Q(1n, 2n), X, 3)), pconst(Q1)), 'Laurent product cancels');
  assert(qeq(lpeval(pmono(Q(3n), X, -2), [Q(2n), Q0, Q0]), Q(3n, 4n)), 'Laurent evaluation');
  for (let i = 0; i < 3; i++) {
    assert(peq(psubst(polys[i], selfSubs), polys[i]) && peq(expandWith(asts[i], selfSubs), polys[i]), 'identity substitution returns f' + (i + 1));
  }
  // Substitute by both routes and require the same Laurent polynomial.
  const substitute = (i, subs) => {
    const r1 = psubst(polys[i], subs), r2 = expandWith(asts[i], subs);
    assert(peq(r1, r2), 'two substitution routes agree for f' + (i + 1));
    return r1;
  };
  // F at a rational point, through the expanded polynomials, checked against the unexpanded formulas.
  const Fat = (pt) => polys.map((f, i) => {
    const v = peval(f, pt);
    assert(qeq(v, evalAst(asts[i], pt)), 'expanded f' + (i + 1) + ' agrees with the formula at a point');
    return v;
  });

  // definitions.strand: the points S(x) and A(x).
  const dm = /S\(x\) is the point \((.+?)\) and A\(x\) is the point \((.+?)\)\.\s*$/.exec(SPEC.definitions.strand);
  assert(dm, 'S(x) and A(x) found in definitions.strand');
  const Sdef = dm[1].split(',').map((s) => parseMono(s, 'x'));
  const Adef = dm[2].split(',').map((s) => parseMono(s, 'x'));
  assert(Sdef.length === 3 && Adef.length === 3, 'S(x) and A(x) have three coordinates');
  const xList = (id) => {
    const m = /for x = (.+?), in that order/.exec(statementOf(id));
    assert(m, 'x values found in statement of ' + id);
    const xs = m[1].split(',').map(qparse);
    assert(xs.every((x) => !qzero(x)), 'x values are nonzero');
    return xs;
  };

  // jac.strand_samples, jac.axis_samples
  const strandXs = xList('jac.strand_samples'), axisXs = xList('jac.axis_samples');
  const strandSamples = strandXs.map((x) => Fat(Sdef.map((m) => monoAt(m, x))));
  const axisSamples = axisXs.map((x) => Fat(Adef.map((m) => monoAt(m, x))));

  // jac.strand_identity: the substitution and the three targets are read from the statement.
  const st = statementOf('jac.strand_identity');
  const sm = /Substitute y = (\S+) and z = (\S+) into f1, f2, f3\./.exec(st);
  const tm = /f1 equals (\S+), f2 equals (\S+) and f3 equals (\S+?)\.(?:\s|$)/.exec(st);
  assert(sm && tm, 'substitution and targets found in statement of jac.strand_identity');
  const ySub = parseMono(sm[1], 'x'), zSub = parseMono(sm[2], 'x');
  const strandTargets = [tm[1], tm[2], tm[3]].map((s) => parseMono(s, 'x'));
  const strandSubs = []; strandSubs[X] = pvar(X); strandSubs[Y] = monoPoly(ySub); strandSubs[Z] = monoPoly(zSub);
  const strandImg = [0, 1, 2].map((i) => substitute(i, strandSubs));
  const strandIdentity = strandImg.every((r, i) => peq(r, monoPoly(strandTargets[i])));
  // The statement's curve is the definition's S(x); if so, the symbolic image must reproduce every sample.
  const sameCurve = monoEq(Sdef[X], { c: Q1, e: 1 }) && monoEq(Sdef[Y], ySub) && monoEq(Sdef[Z], zSub);
  note('jac: statement of strand_identity uses the curve S(x) of definitions.strand:', String(sameCurve),
    '| its f1 target equals the z-coordinate of A(x):', String(monoEq(strandTargets[0], Adef[Z])));
  if (sameCurve) {
    strandXs.forEach((x, k) => strandImg.forEach((r, i) => {
      assert(qeq(lpeval(r, [x, x, x]), strandSamples[k][i]), 'symbolic image of S agrees with sample ' + k + ' of f' + (i + 1));
    }));
  }
  note('jac: f_i along the strand, as Laurent polynomials in x:', strandImg.map((r) => '{' + [...r.values()].map((t) => qstr(t.c) + '*x^' + t.e[X]).join(' + ') + '}').join(' '));

  // jac.axis_identity: arguments and targets are read from the statement; both sides are in the formula grammar.
  const am = [...statementOf('jac.axis_identity').matchAll(/f([123])\(([^()]*)\) = ([^\s,.]+)/g)];
  assert(am.length === 3 && am.map((m) => m[1]).join('') === '123', 'three equations found in statement of jac.axis_identity');
  const axisImg = [];
  const axisIdentity = am.every((m, i) => {
    const args = m[2].split(',');
    assert(args.length === NV, 'three arguments');
    const subs = args.map((s) => expand(parseFormula(s)));
    const r = substitute(i, subs);
    axisImg.push(r);
    return peq(r, expand(parseFormula(m[3])));
  });
  // A(x) lies on that axis (first two coordinates zero), so f_i(0,0,z) at z = A(x)_z must reproduce every axis sample.
  if (axisImg.length === 3 && qzero(Adef[X].c) && qzero(Adef[Y].c)) {
    axisXs.forEach((x, k) => axisImg.forEach((r, i) => {
      const zv = monoAt(Adef[Z], x);
      if (am.every((m) => m[2].replace(/\s/g, '') === '0,0,z')) assert(qeq(lpeval(r, [zv, zv, zv]), axisSamples[k][i]), 'symbolic image of the axis agrees with sample ' + k + ' of f' + (i + 1));
    }));
  }

  // jac.wall_identity: the substitution is read from the statement.
  const wm = /Substitute y = (\S+) into f1\./.exec(statementOf('jac.wall_identity'));
  assert(wm, 'substitution found in statement of jac.wall_identity');
  const wallY = parseMono(wm[1], 'x');
  const wallSubs = []; wallSubs[X] = pvar(X); wallSubs[Y] = monoPoly(wallY); wallSubs[Z] = pvar(Z);
  const wallImg = substitute(0, wallSubs);
  const wallIdentity = wallImg.size === 0;
  note('jac: terms left in f1 after y =', wm[1] + ':', wallImg.size);

  // jac.wall_samples: the points are read from the statement.
  const wpts = [...statementOf('jac.wall_samples').matchAll(/\(([^()]+)\)/g)].map((m) => m[1].split(',').map(qparse));
  assert(wpts.length === 2 && wpts.every((p) => p.length === NV), 'two points with three coordinates in statement of jac.wall_samples');
  const wallSamples = wpts.map((pt) => {
    const v = Fat(pt)[0];
    // where the point lies on the surface y = (wall substitution)(x), the symbolic result must agree
    if (!qzero(pt[X]) && qeq(pt[Y], monoAt(wallY, pt[X]))) assert(qeq(lpeval(wallImg, pt), v), 'symbolic wall image agrees with a sample');
    return v;
  });

  return {
    'jac.strand_samples': strandSamples.map((im) => im.map(qstr)),
    'jac.axis_samples': axisSamples.map((im) => im.map(qstr)),
    'jac.strand_identity': strandIdentity,
    'jac.axis_identity': axisIdentity,
    'jac.wall_identity': wallIdentity,
    'jac.wall_samples': wallSamples.map(qstr),
  };
}

// ---------------------------------------------------------------------------
// Second edition: the four sequences (had.seq_sums, had.paf_*, had.level*,
// had.flips_keeping_level, had.spectrum_ranges, had.flip_example).
// Integer arithmetic for everything except the two spectrum facts, which are
// double precision exactly as definitions.spectrum writes them.
// ---------------------------------------------------------------------------

function computeSequences() {
  const n = HAD.n;
  const NAMES = ['a', 'b', 'c', 'd'];
  const seqs = NAMES.map((k) => {
    const s = HAD[k];
    assert(typeof s === 'string' && s.length === n, 'sequence ' + k + ' has length n');
    return Int32Array.from(s, (ch) => { if (ch === '+') return 1; if (ch === '-') return -1; throw new Error('bad sign character ' + JSON.stringify(ch)); });
  });
  assert(SPEC.definitions.seqs.includes('n = ' + n), 'definitions.seqs states the same n as the data');
  for (const id of ['had.paf_totals', 'had.flips_keeping_level', 'had.spectrum_ranges', 'had.flip_example']) {
    assert(statementOf(id).includes('1..' + (n - 1)), 'statement of ' + id + ' ranges over 1..n-1');
  }
  assert(statementOf('had.level').includes('4*' + n + ' - c') && statementOf('had.level_zero').includes('4*' + n + ' + ' + (n - 1) + '*c')
    && statementOf('had.flips_keeping_level').includes('4*' + n + ' of them'), 'statements use 4*n with the n of the data');

  const mod = (v) => ((v % n) + n) % n;
  // paf(v,s) = sum over j = 0..n-1 of v[j]*v[(j+s) mod n]
  const paf = (v, s) => { let t = 0; for (let j = 0; j < n; j++) t += v[j] * v[mod(j + s)]; return t; };
  // T(s) for s = 1..n-1 (index s-1)
  const totals = (S) => { const T = []; for (let s = 1; s <= n - 1; s++) T.push(paf(S[0], s) + paf(S[1], s) + paf(S[2], s) + paf(S[3], s)); return T; };
  const distinctSorted = (T) => [...new Set(T)].sort((x, y) => x - y);
  const sameList = (u, v) => u.length === v.length && u.every((x, i) => x === v[i]);

  const sums = seqs.map((v) => { let t = 0; for (let j = 0; j < n; j++) t += v[j]; return t; });
  for (const v of seqs) assert(paf(v, 0) === n && paf(v, n) === n, 'paf at shift 0 is n');
  const T0 = totals(seqs);
  const pafTotals = distinctSorted(T0);
  const single = pafTotals.length === 1;
  const level = single ? 4 * n - pafTotals[0] : null;
  const levelZero = single ? 4 * n + (n - 1) * pafTotals[0] : null;
  // sum over s = 0..n-1 of paf(v,s) is (sum of v)^2, so 4n + sum of T(s) is the sum of the four squared sums
  assert(4 * n + T0.reduce((x, y) => x + y, 0) === sums.reduce((x, y) => x + y * y, 0), 'totals agree with the squared sums');

  // had.flips_keeping_level: for every (sequence, position), flip, recompute every T(s) in full, compare, restore.
  let keeping = 0;
  const changedCounts = new Map(); // how many shifts change T(s), tallied over the 4n flips (diagnostic)
  for (let q = 0; q < 4; q++) for (let p = 0; p < n; p++) {
    const v = seqs[q];
    // prediction from the unflipped sequence: only products containing v[p] change sign
    const predicted = T0.map((t, i) => { const s = i + 1; return t - 2 * v[p] * (v[mod(p + s)] + v[mod(p - s)]); });
    v[p] = -v[p];
    const T1 = totals(seqs);
    v[p] = -v[p];
    assert(sameList(T1, predicted), 'full recount after a flip agrees with the predicted change');
    if (sameList(distinctSorted(T1), pafTotals)) keeping++;
    const ch = T1.reduce((cnt, t, i) => cnt + (t !== T0[i] ? 1 : 0), 0);
    changedCounts.set(ch, (changedCounts.get(ch) || 0) + 1);
  }
  assert(sameList(totals(seqs), T0), 'sequences restored after the flips');
  note('had: T(s) distinct values', JSON.stringify(pafTotals), '| flips by number of shifts whose T(s) changes:',
    JSON.stringify([...changedCounts.entries()].sort((x, y) => x[0] - y[0])));

  // Spectrum, double precision, written as in definitions.spectrum:
  //   P(v,w) = (sum_j v[j]*cos(2*pi*j*w/n))^2 + (sum_j v[j]*sin(2*pi*j*w/n))^2, j increasing from 0
  //   Q(w)   = P(a,w) + P(b,w) + P(c,w) + P(d,w), added in that order
  const P = (v, w) => {
    let sc = 0, ss = 0;
    for (let j = 0; j < n; j++) {
      const ang = 2 * Math.PI * j * w / n;
      sc += v[j] * Math.cos(ang);
      ss += v[j] * Math.sin(ang);
    }
    return sc * sc + ss * ss;
  };
  const Qw = (S, w) => P(S[0], w) + P(S[1], w) + P(S[2], w) + P(S[3], w);
  // Independent route for cross-checking only: P(v,w) = sum over s of paf(v,s)*cos(2*pi*s*w/n), paf in integers,
  // angle reduced in integers first.
  const Palt = (v, w) => { let t = 0; for (let s = 0; s < n; s++) t += paf(v, s) * Math.cos(2 * Math.PI * ((s * w) % n) / n); return t; };
  const TOL = 1e-6;
  // distance of x from the nearest point where rounding to 1 digit changes
  const margin = (x) => { const y = x * 10; return Math.abs(y - Math.floor(y) - 0.5) / 10; };
  let worstAlt = 0, minMargin = Infinity;
  const minmax = (f) => {
    let lo = Infinity, hi = -Infinity;
    for (let w = 1; w <= n - 1; w++) { const x = f(w); assert(Number.isFinite(x), 'finite spectrum value'); if (x < lo) lo = x; if (x > hi) hi = x; }
    minMargin = Math.min(minMargin, margin(lo), margin(hi));
    return [lo, hi];
  };
  seqs.forEach((v, q) => {
    assert(Math.abs(P(v, 0) - sums[q] * sums[q]) < TOL, 'P(v,0) is the squared sum');
    let tot = 0;
    for (let w = 0; w < n; w++) { const x = P(v, w); tot += x; worstAlt = Math.max(worstAlt, Math.abs(x - Palt(v, w))); }
    assert(Math.abs(tot - n * n) < TOL * n, 'sum of P(v,w) over all w is n^2');
  });
  assert(worstAlt < TOL, 'spectrum agrees with the cosine sum of integer pafs');
  if (single) {
    let dev = 0;
    for (let w = 1; w <= n - 1; w++) dev = Math.max(dev, Math.abs(Qw(seqs, w) - level));
    note('had: largest |Q(w) - level| over w = 1..' + (n - 1) + ':', dev, '| |Q(0) - level_zero|:', Math.abs(Qw(seqs, 0) - levelZero));
    assert(dev < TOL && Math.abs(Qw(seqs, 0) - levelZero) < TOL, 'Q(w) equals the level computed in integers');
  }
  const ranges = seqs.map((v) => minmax((w) => P(v, w)));

  // had.flip_example: the sequence and position are read from the statement.
  const fm = /Multiply ([a-d])\[(\d+)\] by -1/.exec(statementOf('had.flip_example'));
  assert(fm, 'flip found in statement of had.flip_example');
  const fq = NAMES.indexOf(fm[1]), fp = Number(fm[2]);
  assert(fq >= 0 && fp >= 0 && fp < n, 'flip position in range');
  const flipped = seqs.map((v) => Int32Array.from(v));
  flipped[fq][fp] = -flipped[fq][fp];
  const flipRange = minmax((w) => Qw(flipped, w));
  {
    // cross-check through integers: Q(w) = 4n + sum over s = 1..n-1 of T(s)*cos(2*pi*s*w/n)
    const T1 = totals(flipped);
    let dev = 0;
    for (let w = 1; w <= n - 1; w++) {
      let t = 4 * n;
      for (let s = 1; s <= n - 1; s++) t += T1[s - 1] * Math.cos(2 * Math.PI * ((s * w) % n) / n);
      dev = Math.max(dev, Math.abs(t - Qw(flipped, w)));
    }
    assert(dev < TOL, 'flipped spectrum agrees with the cosine sum of integer totals');
  }
  note('had: spectrum cross-check worst difference', worstAlt, '| smallest distance of a reported value from a 1-digit rounding boundary:', minMargin,
    '| unrounded ranges', JSON.stringify(ranges), '| unrounded flip range', JSON.stringify(flipRange));

  return {
    'had.seq_sums': sums,
    'had.paf_shift1': seqs.map((v) => paf(v, 1)),
    'had.paf_totals': pafTotals,
    'had.level': level,
    'had.level_zero': levelZero,
    'had.flips_keeping_level': keeping,
    'had.spectrum_ranges': ranges.map(([lo, hi]) => [roundDoubleStr(lo, 1), roundDoubleStr(hi, 1)]),
    'had.flip_example': [roundDoubleStr(flipRange[0], 1), roundDoubleStr(flipRange[1], 1)],
  };
}

// ---------------------------------------------------------------------------
// Second edition: scale.lines_factors.
// ---------------------------------------------------------------------------

function computeLines() {
  const m = /^\s*L = (\d+)\.\s*$/.exec(SPEC.definitions.lines);
  assert(m, 'L found in definitions.lines');
  const L = BigInt(m[1]);
  assert(L >= 2n, 'L has a prime factorisation');
  // trial division in BigInt, smallest divisor first, so every divisor found is prime
  const factors = [];
  let r = L;
  for (let p = 2n; p * p <= r; p += (p === 2n ? 1n : 2n)) {
    while (r % p === 0n) { factors.push(p); r /= p; }
  }
  if (r > 1n) factors.push(r);
  // checks: product is L, order is non-decreasing, each factor is prime by a separate plain-number test
  assert(factors.reduce((x, y) => x * y, 1n) === L, 'factors multiply to L');
  const isPrime = (v) => { if (v < 2) return false; for (let q = 2; q * q <= v; q++) if (v % q === 0) return false; return true; };
  const out = factors.map((f) => { const v = Number(f); assert(Number.isSafeInteger(v), 'safe integer'); return v; });
  assert(out.every((v, i) => isPrime(v) && (i === 0 || out[i - 1] <= v)), 'factors are primes in increasing order');
  return { 'scale.lines_factors': out };
}

// ---------------------------------------------------------------------------

function main() {
  const t0 = Date.now();
  const computed = {};
  for (const part of [computeJacobian, computeCurves, computeHadamard, computeSequences, computeRobin, computePsi, computeMiller, computeScale, computeLines]) {
    const t = Date.now();
    Object.assign(computed, part());
    note(part.name, 'took', ((Date.now() - t) / 1000).toFixed(2), 's');
  }
  // Output exactly the ids of specs/facts.json, in that file's order.
  const ids = SPEC.facts.map((f) => f.id);
  assert(new Set(ids).size === ids.length, 'fact ids are unique');
  const out = {};
  for (const id of ids) {
    if (!(id in computed)) throw new Error('no computation for fact ' + id);
    out[id] = computed[id];
  }
  for (const id of Object.keys(computed)) if (!ids.includes(id)) throw new Error('computed a fact that is not in specs/facts.json: ' + id);
  note('total', ((Date.now() - t0) / 1000).toFixed(2), 's');
  process.stdout.write(JSON.stringify(out, null, 1) + '\n');
}

main();
