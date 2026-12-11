// Runs the page's own checking code outside a browser (criterion A5).
// It extracts the <script id="core"> and <script id="data"> blocks from site/index.html, executes the core
// in an empty sandbox, and tests it on the true data and on a fixed set of tampered inputs.
//
// Every check must be seen to fail as well as to pass. Where the true data can never make a check fail
// (no number above 5040 reaches Robin's limit; the prime count never leaves its fence), the test moves
// the limit instead: the core's robin, robinScan and psiCheck take a second argument between 0 and 1
// that tightens the limit, and the test's own separate sums say what must then fail.
// Usage: node tools/page_core_test.mjs <kernel-results.json>     Prints JSON {ok, tests:[...]}.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const K = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

function block(id) {
  const m = new RegExp('<script id="' + id + '"[^>]*>([\\s\\S]*?)</script>').exec(html);
  if (!m) throw new Error('no script block ' + id);
  return m[1];
}
const coreText = block('core');
const DATA = JSON.parse(block('data'));

// The core must not touch the page or the network: run it with none of those objects defined.
const sandbox = { BigInt, Math, Map, Set, Number, String, Array, Uint32Array, Float64Array, Int32Array, Uint8Array, Error, Object };
vm.createContext(sandbox);
vm.runInContext(coreText, sandbox);
const Core = vm.runInContext('Core', sandbox);

const tests = [];
function test(name, fn) {
  // a test passes only by returning true; anything else it returns is the reason it failed
  try { const detail = fn(); tests.push({ name, ok: detail === true, detail: detail === true ? '' : String(detail) }); }
  catch (e) { tests.push({ name, ok: false, detail: 'threw: ' + e.message }); }
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- embedded data is the data in data/ ----------
const jacFile = JSON.parse(fs.readFileSync(path.join(root, 'data/jacobian.json'), 'utf8'));
const hadFile = JSON.parse(fs.readFileSync(path.join(root, 'data/hadamard668.json'), 'utf8'));
test('data: embedded recipe and points equal data/jacobian.json', () => eq(DATA.jacobian.map, jacFile.map) && eq(DATA.jacobian.points, jacFile.points));
test('data: embedded grid data equals data/hadamard668.json', () => ['order', 'n', 'a', 'b', 'c', 'd', 'k', 'tb', 'lb'].every(k => eq(DATA.hadamard[k], hadFile[k])));
const picFile = JSON.parse(fs.readFileSync(path.join(root, 'data/pictures.json'), 'utf8'));
test('data: embedded drawing programs equal data/pictures.json', () => eq(DATA.pictures.shaders, picFile.shaders) && DATA.pictures.still === picFile.still && Object.keys(DATA.pictures).length === 2);
test('data: the page holds nothing but the two data files, the drawing programs and its table of printed lines', () => eq(Object.keys(DATA).sort(), ['hadamard', 'jacobian', 'pictures', 'strings']));

// ---------- rung 1 ----------
const F = DATA.jacobian.map, PTS = DATA.jacobian.points;
test('jacobian: true data passes both halves', () => {
  const r = Core.jacobianCheck(F, PTS);
  return r.pass && r.same && r.distinct && r.detOk && r.det === K['jac.det'] && eq(r.images, K['jac.images']) && eq(r.degrees, K['jac.degrees']);
});
const jacMutations = [
  ['a coefficient of the first output changed (4 to 5)', [F[0].replace('(4+3*x*y)', '(5+3*x*y)'), F[1], F[2]], PTS, r => !r.pass && !r.detOk && !r.constant],
  ['input B changed (13/2 to 6)', F, [PTS[0], ['1', '-3/2', '6'], PTS[2]], r => !r.pass && !r.same],
  ['inputs A and B made equal', F, [PTS[0], PTS[0], PTS[2]], r => !r.pass && !r.distinct],
  ['inputs B and C made equal', F, [PTS[0], PTS[1], PTS[1]], r => !r.pass && !r.distinct],
  ['inputs A and C made equal', F, [PTS[0], PTS[1], PTS[0]], r => !r.pass && !r.distinct],
  ['input A changed (-1/4 to -1/3)', F, [['0', '0', '-1/3'], PTS[1], PTS[2]], r => !r.pass && !r.same],
  ['input C changed (13/2 to 7)', F, [PTS[0], PTS[1], ['-1', '3/2', '7']], r => !r.pass && !r.same],
  ['input C changed (3/2 to 1/2)', F, [PTS[0], PTS[1], ['-1', '1/2', '13/2']], r => !r.pass && !r.same],
  ['a term added to the third output', [F[0], F[1], F[2] + ' + z^2'], PTS, r => !r.pass && !r.detOk && r.constant === false && r.det === '' && r.detTerms > 1],
  ['third output replaced by a copy of the second', [F[0], F[1], F[1]], PTS, r => !r.pass && !r.detOk && r.constant === true && r.det === '0'],
  ['an exponent in the second output changed (2 to 3)', [F[0], F[1].replace('(1+x*y)^2', '(1+x*y)^3'), F[2]], PTS, r => !r.pass],
  ['a sign in the third output changed', [F[0], F[1], '2*x + 3*x^2*y - x^3*z'], PTS, r => !r.pass],
];
for (const [name, f, p, expect] of jacMutations) test('jacobian mutation rejected: ' + name, () => expect(Core.jacobianCheck(f, p)));
test('jacobian: changing any one number in the recipe to any other digit makes a check fail', () => {
  let tried = 0;
  for (let k = 0; k < 3; k++) for (const m of F[k].matchAll(/\d+/g)) for (let d = 0; d <= 9; d++) {
    if (String(d) === m[0]) continue;
    const f = F.slice(); f[k] = F[k].slice(0, m.index) + d + F[k].slice(m.index + m[0].length);
    tried++;
    let pass; try { pass = Core.jacobianCheck(f, PTS).pass; } catch (e) { pass = false; }
    if (pass) return 'still passes with ' + f[k];
  }
  return tried > 150 ? true : 'only ' + tried + ' changes tried';
});
test('jacobian: changing any one input number makes a check fail', () => {
  const alternatives = ['0', '1', '-1', '2', '-2', '1/2', '-1/2', '3/2', '-3/2', '13/2', '-1/4', '1/4', '5', '7/3'];
  let tried = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (const v of alternatives) {
    if (v === PTS[i][j]) continue;
    const p = PTS.map(q => q.slice()); p[i][j] = v; tried++;
    if (Core.jacobianCheck(F, p).pass) return 'still passes with input ' + 'ABC'[i] + ' = ' + p[i].join(', ');
  }
  return tried > 100 ? true : 'only ' + tried;
});
function refusal(fn) { try { fn(); return 'accepted'; } catch (e) { return e.code; } }
test('jacobian: each kind of unreadable recipe or input is refused, and the refusal says which kind', () => {
  const recipes = { '3xy': 'extra', '3#x': 'bad-char', '3*': 'out-of-place', 'x^13': 'big-power', '(x': 'ends-early', '': 'out-of-place', 'x/2': 'bad-char' };
  const inputs = { '1/0': 'zero-division', 'abc': 'bad-number', '': 'bad-number', '1e3': 'bad-number', '1/2/3': 'bad-number' };
  for (const [s, code] of Object.entries(recipes)) { const got = refusal(() => Core.jacobianCheck([s, F[1], F[2]], PTS)); if (got !== code) return 'recipe ' + JSON.stringify(s) + ': ' + got; }
  for (const [s, code] of Object.entries(inputs)) { const got = refusal(() => Core.jacobianCheck(F, [[s, '0', '0'], PTS[1], PTS[2]])); if (got !== code) return 'input ' + JSON.stringify(s) + ': ' + got; }
  return true;
});
test('jacobian: the result reports the inputs it read, the outputs, and a determinant only when there is one', () => {
  const r = Core.jacobianCheck(F, PTS);
  return eq(r.points, PTS) && r.constant === true && r.detOk === true && r.detTerms === 1 && eq(Object.keys(r).sort(), ['constant', 'degrees', 'det', 'detOk', 'detTerms', 'distinct', 'images', 'pass', 'points', 'same']) ? true : JSON.stringify(Object.keys(r));
});

// ---------- rung 2 ----------
const H = Core.buildH(DATA.hadamard);
test('grid: SHA-256 equals both checkers', () => {
  const text = H.map(r => r.map(v => (v === 1 ? '+' : '-')).join('') + '\n').join('');
  return crypto.createHash('sha256').update(text, 'ascii').digest('hex') === K['had.sha256'];
});
test('grid: entries are all 1 or -1 and it is square', () => Core.entriesOk(H) && H.length === K['had.order']);
test('grid: every pair checked, none fails', () => { const r = Core.checkPairs(Core.pack(H)); return r.pairs === K['had.pairs'] && r.bad === K['had.bad_pairs'] && r.pairs === 222778 && r.bad === 0; });
test('grid: the four reference flips are caught and located as the checkers found', () => {
  const cells = [[0, 0], [1, 5], [333, 444], [667, 667]];
  return cells.every(([r, c], i) => { const P = Core.pack(H); Core.flipCell(P, r, c); const res = Core.checkPairs(P), loc = Core.locateFlip(P, res); return eq([res.bad, loc && loc.row, loc && loc.col], K['had.flip_tests'][i]); });
});
test('grid: 40 more single flips are each caught and located', () => {
  const rand = rng(668);
  for (let t = 0; t < 40; t++) {
    const r = Math.floor(rand() * 668), c = Math.floor(rand() * 668), P = Core.pack(H);
    Core.flipCell(P, r, c);
    const res = Core.checkPairs(P), loc = Core.locateFlip(P, res);
    if (res.bad !== 667 || !loc || loc.row !== r || loc.col !== c) return false;
  }
  return true;
});
test('grid: two flips are caught and not mistaken for one', () => { const P = Core.pack(H); Core.flipCell(P, 10, 20); Core.flipCell(P, 300, 400); const res = Core.checkPairs(P); return res.bad > 0 && Core.locateFlip(P, res) === null; });
test('grid: a whole row replaced by a copy of another is caught', () => { const bad = H.map(r => r.slice()); bad[7] = bad[8].slice(); return Core.checkPairs(Core.pack(bad)).bad > 0; });
test('grid: an entry that is neither 1 nor -1 is caught', () => { const bad = H.map(r => r.slice()); bad[3][3] = 0; return !Core.entriesOk(bad); });
const P0 = Core.pack(H);
test('code: any two words differ in at least 334 cells', () => Core.minDistance(P0) === K['had.code_min_distance'] && K['had.code_min_distance'] === 334);
test('code: 166 random damaged cells are always recovered (120 trials)', () => {
  const rand = rng(166);
  for (const index of [0, 1, 333, 412, 667, 668, 673, 1335]) for (let t = 0; t < 15; t++) {
    const cells = [...Array(668).keys()]; for (let i = 667; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    const got = Core.decode(P0, Core.damage(Core.codeword(P0, index), cells.slice(0, 166)));
    if (got.index !== index || got.tie) return false;
  }
  return true;
});
function towards(i, j, count) { // damage word i only in cells where it differs from word j: the worst case
  const a = Core.codeword(P0, i), b = Core.codeword(P0, j), cells = [];
  for (let c = 0; c < 668 && cells.length < count; c++) if (((a[c >>> 5] ^ b[c >>> 5]) >>> (c & 31)) & 1) cells.push(c);
  return Core.decode(P0, Core.damage(a, cells));
}
test('code: 166 damaged cells chosen in the worst way are still recovered', () => [[0, 1], [412, 5], [667, 900], [1000, 3]].every(([i, j]) => { const g = towards(i, j, 166); return g.index === i && !g.tie; }));
test('code: at 167 worst-case damaged cells the guarantee is gone, and the page says so (a tie)', () => [[0, 1], [412, 5]].every(([i, j]) => { const g = towards(i, j, 167); return g.tie; }));
test('code: with 300 worst-case damaged cells the wrong message is recovered, and the result says which', () => [[0, 1], [412, 5], [667, 900], [1000, 3]].every(([i, j]) => { const g = towards(i, j, 300); return g.index === j && g.distance === 34 && !g.tie; }));
test('code: the cells to damage are all different, in range, as many as asked, and follow the dice', () => {
  for (const [n, count, seed] of [[668, 166, 1], [668, 300, 2], [668, 0, 3], [668, 668, 4], [10, 4, 5]]) {
    const cells = Core.pickCells(n, count, rng(seed));
    if (cells.length !== count || new Set(cells).size !== count || cells.some(c => !Number.isInteger(c) || c < 0 || c >= n)) return 'bad pick for ' + [n, count];
  }
  const a = Core.pickCells(668, 166, rng(7)), b = Core.pickCells(668, 166, rng(7)), c = Core.pickCells(668, 166, rng(8));
  const spread = new Set(); for (let s = 0; s < 40; s++) Core.pickCells(668, 20, rng(100 + s)).forEach(x => spread.add(x));
  return eq(a, b) && !eq(a, c) && spread.size > 400 ? true : 'the pick does not follow the dice, or does not cover the row (' + spread.size + ' cells reached)';
});

// ---------- rung 3 ----------
test('robin: the exceptions up to 5040 are exactly the known 26, none above up to one million', () => { const s = Core.robinScan(1000000); return eq(s.exceptions, K['robin.exceptions']) && s.exceptions.length === 26 && s.countAbove === 0 && s.countAbove === K['robin.count_above'] && s.maxAbove[0] === K['robin.max_above'][0] && s.maxAbove[1].toFixed(5) === K['robin.max_above'][1]; });
test('robin: 5040 breaks the limit, with the ratio the checkers found', () => { const r = Core.robin(5040); return r.breaks && r.ratio.toFixed(5) === K['robin.ratio_5040'] && r.sigma === '19344'; });
test('robin: 10080 falls short, with the ratio the checkers found', () => { const r = Core.robin(10080); return !r.breaks && r.ratio.toFixed(5) === K['robin.max_above'][1]; });
test('robin: single-number test agrees with the sieve on 3 to 20000', () => {
  const s = Core.robinScan(20000), set = new Set(s.exceptions);
  for (let n = 3; n <= 20000; n++) if (Core.robin(n).breaks !== set.has(n)) return false;
  return true;
});
// reference values computed separately in Python by trial division
test('robin: divisor sums of large numbers are exact', () => Core.robin(999999999999989).sigma === '999999999999990' && Core.robin(1000000000000000).sigma === '2499961853010960' && Core.robin(720720).sigma === '3249792');
test('robin: out-of-range input is refused', () => [2, 0, 1e15 + 2, 5040.5].every(n => refusal(() => Core.robin(n)) === 'range'));

// ---- the checks of rung 3 must be able to fail. The test's own sums, written here, say what must fail. ----
const GAMMA = 0.5772156649015329;
const ownLimit = n => Math.exp(GAMMA) * n * Math.log(Math.log(n));
const TOP = 1000000;
const ownSigma = new Float64Array(TOP + 1);
for (let d = 1; d <= TOP; d++) for (let m = d; m <= TOP; m += d) ownSigma[m] += d;
function ownScan(scale) {
  const small = [], above = []; let best = [0, 0];
  for (let n = 3; n <= TOP; n++) { const r = ownSigma[n] / (ownLimit(n) * scale); if (r >= 1) (n <= 5040 ? small : above).push(n); if (n > 5040 && r > best[1]) best = [n, r]; }
  return { small, above, best };
}
test('robin, able to fail: with the limit tightened, the million-number test counts exactly the numbers above 5040 that then reach it', () => {
  for (const scale of [0.98, 0.95, 0.9]) {
    const own = ownScan(scale), s = Core.robinScan(TOP, scale);
    if (own.above.length === 0) return 'the test is too weak: nothing fails at ' + scale;
    if (s.countAbove !== own.above.length || !eq(s.exceptions, own.small) || s.maxAbove[0] !== own.best[0] || Math.abs(s.maxAbove[1] - own.best[1]) > 1e-9) return 'at ' + scale + ': the page counts ' + s.countAbove + ' above 5040, the test counts ' + own.above.length;
  }
  return true;
});
test('robin, able to fail: with the limit tightened, the single-number test reports each number above 5040 that then reaches it', () => {
  for (const scale of [0.98, 0.9]) {
    const own = ownScan(scale), set = new Set(own.above);
    for (const n of own.above.slice(0, 300)) if (Core.robin(n, scale).breaks !== true) return 'no break reported for ' + n + ' at ' + scale;
    for (let n = 5041; n <= 30000; n++) if (Core.robin(n, scale).breaks !== set.has(n)) return 'wrong at ' + n + ' with the limit at ' + scale;
    const top = own.above[own.above.length - 1]; if (Core.robin(top, scale).breaks !== true) return 'no break reported for ' + top;
  }
  const r = Core.robin(10080, 0.98);
  return r.breaks === true && Math.abs(r.ratio - ownSigma[10080] / (ownLimit(10080) * 0.98)) < 1e-12 && Math.abs(r.limit - ownLimit(10080) * 0.98) < 1e-6 ? true : 'the tightened limit is not the one reported';
});
test('robin: the limit can only be tightened, never loosened', () => [1.01, 2, 0, -1, NaN, Infinity].every(s => refusal(() => Core.robin(10080, s)) === 'unknown' && refusal(() => Core.robinScan(100, s)) === 'unknown' && refusal(() => Core.psiCheck(100, s)) === 'unknown')
  && Core.robin(10080, 1).breaks === false && Core.robinScan(20000, 1).countAbove === 0);
test('primes fence: holds for 74 to 1000000 with the maximum the checkers found', () => { const r = Core.psiCheck(1000000); return r.holds === K['psi.holds'] && r.holds === true && r.max[0] === K['psi.max'][0] && r.max[1].toFixed(4) === K['psi.max'][1]; });
// the weighted prime count, summed here separately: add log p at every power of every prime p
const ownPsi = (() => {
  const add = new Float64Array(TOP + 1), sieve = new Uint8Array(TOP + 1);
  for (let p = 2; p <= TOP; p++) { if (sieve[p]) continue; for (let m = p * 2; m <= TOP; m += p) sieve[m] = 1; for (let q = p; q <= TOP; q *= p) add[q] = Math.log(p); }
  const psi = new Float64Array(TOP + 1); for (let x = 1; x <= TOP; x++) psi[x] = psi[x - 1] + add[x];
  return psi;
})();
function ownFence(N, scale) {
  let fails = 0, firstFail = 0, best = [0, 0];
  for (let x = 74; x <= N; x++) { const l = Math.log(x), r = Math.max(Math.abs(ownPsi[x] - x), Math.abs(ownPsi[x] - (x + 1))) / (Math.sqrt(x) * l * l / (8 * Math.PI) * scale); if (!(r < 1)) { fails++; if (!firstFail) firstFail = x; } if (r > best[1]) best = [x, r]; }
  return { fails, firstFail, best };
}
test('primes fence, able to fail: with the limit tightened below the closest approach, the check fails; just above it, it holds', () => {
  for (const [N, scale] of [[1000000, 0.9], [100000, 0.9], [1000000, 0.5], [1000000, 0.93], [100000, 0.95], [1000000, 0.92], [5000, 0.6]]) {
    const own = ownFence(N, scale), r = Core.psiCheck(N, scale);
    if (r.holds !== (own.fails === 0) || r.max[0] !== own.best[0] || Math.abs(r.max[1] - own.best[1]) > 1e-9) return 'at ' + scale + ' up to ' + N + ': the page says ' + (r.holds ? 'holds' : 'fails') + ', the test counts ' + own.fails + ' failures';
  }
  return ownFence(1000000, 0.9).fails > 0 && ownFence(1000000, 0.93).fails === 0 ? true : 'the test is too weak';
});
test('primes fence: the page\'s table of counts is the test\'s own, entry for entry', () => {
  const table = Core.psiTable(TOP);
  for (let x = 1; x <= TOP; x++) if (Math.abs(table[x] - ownPsi[x]) > 1e-6) return 'the count differs from the test\'s own at ' + x;
  return true;
});
test('primes fence, able to fail: one wrong count anywhere in the range, above or below the fence, makes the check fail and is named', () => {
  // The true counts never leave the fence, so the test hands the check a table with a single entry pushed just outside it.
  const table = Core.psiTable(TOP), limit = x => { const l = Math.log(x); return Math.sqrt(x) * l * l / (8 * Math.PI); };
  if (Core.fenceCheck(table, TOP, 1).holds !== true) return 'the true table does not pass';
  for (const x of [74, 75, 96, 97, 500, 999, 1000, 1001, 5000, 65536, 123456, 500000, 999999, 1000000]) for (const side of [1, -1]) {
    const bad = Float64Array.from(table); bad[x] = x + side * 1.02 * limit(x) + (side < 0 ? 1 : 0);
    const r = Core.fenceCheck(bad, TOP, 1);
    if (r.holds !== false || r.max[0] !== x) return 'a count ' + (side > 0 ? 'above' : 'below') + ' the fence at ' + x + ' was not reported';
    const near = Float64Array.from(table); near[x] = x + side * 0.9999 * limit(x) + (side < 0 ? 1 : 0);
    if (Core.fenceCheck(near, TOP, 1).holds !== true) return 'a count just inside the fence at ' + x + ' was reported as outside';
  }
  return true;
});
const samples = ['561', '3215031751', '2305843009213693951', '4951760154835678088235319297', '3825123056546413051', '318665857834031151167461', '3317044064679887385961981', '618970019642690137449562111', '170141183460469231731687303715884105727'];
test('prime test: the nine reference numbers get the verdicts the checkers found', () => eq(samples.map(s => Core.miller(BigInt(s)).verdict), K['miller.samples']));
test('prime test: agrees with trial division for every number from 2 to 30000', () => {
  for (let n = 2; n <= 30000; n++) { let prime = n > 1; for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; } if ((Core.miller(BigInt(n)).verdict === 'prime') !== prime) return 'disagrees at ' + n; }
  return true;
});
// Large composites. The factors were found by a separate program (trial bases in Python); this test multiplies them
// itself, so each number is composite whatever the factors are.
const FACTORS = [['3000000151', '7000000261'], ['30000000169', '70000000243'], ['300000000211', '700000000277'], ['3000000000187', '7000000000297'],
  ['30000000000253', '70000000000313'], ['300000000000241', '700000000000333'], ['3000000000000239', '7000000000000367'], ['30000000000000281', '70000000000000387'],
  ['300000000000000299', '700000000000000429'], ['3000000000000000323', '7000000000000000453'], ['30000000000000000437', '70000000000000000493'],
  ['31415926535897932429', '27182818284590452387'], ['99999999999999999023', '10000000000000000051'],
  ['50000000021', '50000000021'], ['500000000000057', '500000000000057'], ['50000000000000000059', '50000000000000000059'],
  // Carmichael numbers of Chernick's form (6k+1)(12k+1)(18k+1): they fool the simpler Fermat test for every base
  ['60661', '121321', '181981'], ['60000877', '120001753', '180002629'], ['6000003067', '12000006133', '18000009199'],
  ['600000000571', '1200000001141', '1800000001711'], ['18000000004117', '36000000008233', '54000000012349']];
function strongFails(n, a) {   // true if a is a witness that n is composite, worked out here separately
  let d = n - 1n, s = 0; while (d % 2n === 0n) { d /= 2n; s++; }
  let x = 1n, b = a % n, e = d; while (e > 0n) { if (e & 1n) x = x * b % n; b = b * b % n; e >>= 1n; }
  if (x === 1n || x === n - 1n) return false;
  for (let i = 1; i < s; i++) { x = x * x % n; if (x === n - 1n) return false; }
  return true;
}
test('prime test, able to fail: products of large primes, squares of primes and Carmichael numbers of 16 to 41 digits are all reported composite, each with a witness that really fails', () => {
  const lengths = new Set();
  for (const fs of FACTORS) {
    const n = fs.map(BigInt).reduce((a, b) => a * b, 1n), r = Core.miller(n);
    if (fs.some(f => BigInt(f) < 2n) || n % BigInt(fs[0]) !== 0n) return 'bad test data';
    if (r.verdict !== 'composite' || r.even) return n + ' (' + String(n).length + ' digits) is reported ' + r.verdict;
    if (!strongFails(n, BigInt(r.witness))) return 'the witness ' + r.witness + ' does not fail for ' + n;
    lengths.add(String(n).length);
  }
  return lengths.size >= 12 && Math.max(...lengths) >= 40 ? true : 'too few sizes tested';
});
test('prime test, able to fail: every even number, of any size, is reported composite', () => ['4', '1000', '170141183460469231731687303715884105726', '9'.repeat(39) + '8'].every(s => { const r = Core.miller(BigInt(s)); return r.verdict === 'composite' && r.even === true; }));
test('prime test: numbers below 2 are refused', () => [0n, 1n, -7n].every(n => refusal(() => Core.miller(n)) === 'small'));
test('prime test: a prime is tested with every starting number up to twice the square of its logarithm', () => {
  for (const s of ['97', '2305843009213693951', '618970019642690137449562111']) { const r = Core.miller(BigInt(s)), ln = Math.log(Number(s)); if (r.verdict !== 'prime' || r.top < Math.min(Number(s) - 2, Math.floor(2 * ln * ln))) return 'too few starting numbers for ' + s + ': ' + r.top; }
  return true;
});
test('prime test: 2 and 3 are prime without the test', () => Core.miller(2n).verdict === 'prime' && Core.miller(2n).small === true && Core.miller(3n).small === true);
test('prime test: a composite verdict names a base that really fails', () => {
  const n = 3215031751n, r = Core.miller(n), a = BigInt(r.witness);
  let d = n - 1n, s = 0; while (d % 2n === 0n) { d /= 2n; s++; }
  let x = 1n, b = a % n, e = d; while (e > 0n) { if (e & 1n) x = x * b % n; b = b * b % n; e >>= 1n; }
  if (x === 1n || x === n - 1n) return false;
  for (let i = 1; i < s; i++) { x = x * x % n; if (x === n - 1n) return false; }
  return r.verdict === 'composite';
});
// ---------- the pictures: the numbers they are drawn from ----------
const fracNum = s => { const [a, b] = String(s).split('/'); return Number(a) / Number(b || 1); };
const drawFn = line => new Function('p', 'return ' + Core.drawingCode(line) + ';');
test('pictures: the drawing code for the recipe agrees with the exact check at 40 points with fractions in them', () => {
  const f = F.map(drawFn), r = rng(11); let worst = 0;
  const pick = () => { const a = Math.floor(r() * 9) - 4, b = 1 + Math.floor(r() * 4); return [a + '/' + b, a / b]; };
  for (let i = 0; i < 40; i++) {
    const pts = [0, 1, 2].map(() => [pick(), pick(), pick()]);
    const exact = Core.jacobianCheck(F, pts.map(p => p.map(c => c[0]))).images;
    for (let j = 0; j < 3; j++) { const p = { x: pts[j][0][1], y: pts[j][1][1], z: pts[j][2][1] }; for (let k = 0; k < 3; k++) { const want = fracNum(exact[j][k]); worst = Math.max(worst, Math.abs(f[k](p) - want) / (1 + Math.abs(want))); } }
  }
  return worst < 1e-9 ? true : 'worst gap ' + worst;
});
test('pictures: the drawing code is made only of numbers, x, y, z, brackets and + - *', () => F.every(line => /^[0-9.pxyz()+*\- ]+$/.test(Core.drawingCode(line))));
test('pictures: text that is not a recipe is refused, not turned into drawing code', () =>
  ['x; discard', 'x + q', 'gl_FragColor', '(x', 'x^', '1/x', 'x^y', 'x^(2)', '', 'x y'].every(bad => { try { Core.drawingCode(bad); return false; } catch (e) { return true; } }));
const seqText = ['a', 'b', 'c', 'd'].map(k => DATA.hadamard[k]);
const seqs = () => seqText.map(Core.beads);
test('pictures: the strings of beads are the data, + as 1 and - as -1', () => seqs().every((s, i) => s.length === DATA.hadamard.n && s.every((v, j) => v === (seqText[i][j] === '+' ? 1 : -1))) && eq(seqs().map(s => s.reduce((a, b) => a + b, 0)), K['had.seq_sums']));
test('pictures: in whole numbers, the four strings\' overlaps add to the same total at every shift, and the level is the checkers\'', () => {
  const r = Core.levelCheck(seqs());
  return r.level === K['had.level'] && r.totals.length === DATA.hadamard.n - 1 && eq([...new Set(r.totals)], K['had.paf_totals']) ? true : 'level ' + r.level;
});
test('pictures: the rhythm strengths the towers are drawn from add to the level at every tower but the still one, and each string alone is as ragged as the checkers found', () => {
  const P = seqs().map(Core.rhythms), n = DATA.hadamard.n; let worst = 0;
  for (let w = 1; w < n; w++) worst = Math.max(worst, Math.abs(P[0][w] + P[1][w] + P[2][w] + P[3][w] - K['had.level']));
  const still = P[0][0] + P[1][0] + P[2][0] + P[3][0];
  const ranges = P.map(p => { const rest = Array.from(p).slice(1); return [Math.min(...rest).toFixed(1), Math.max(...rest).toFixed(1)]; });
  return worst < 1e-6 && Math.abs(still - K['had.level_zero']) < 1e-6 && eq(ranges, K['had.spectrum_ranges']) ? true : 'worst gap ' + worst + '; still tower ' + still + '; ranges ' + JSON.stringify(ranges);
});
test('pictures, able to fail: flipping any one of the 664 beads breaks the level, as the checkers found', () => {
  const base = seqs(); let kept = 0;
  for (let k = 0; k < 4; k++) for (let j = 0; j < base[k].length; j++) { base[k][j] = -base[k][j]; if (Core.levelCheck(base).level !== null) kept++; base[k][j] = -base[k][j]; }
  return kept === K['had.flips_keeping_level'] && Core.levelCheck(base).level === K['had.level'] ? true : kept + ' flips kept the level';
});
test('pictures: The Ceiling\'s field has the checkers\' numbers at the rings and none past 5040', () => {
  const f = Core.robinField(1000000); let past = 0;
  for (let m = 5041; m <= 1000000; m++) if (f.ratio[m] >= 1) past++;
  return f.over === K['robin.exceptions'].length && f.last === K['robin.exceptions'][K['robin.exceptions'].length - 1] && past === K['robin.count_above']
    && f.ratio[5040].toFixed(5) === K['robin.ratio_5040'] && f.ratio[K['robin.max_above'][0]].toFixed(5) === K['robin.max_above'][1] && K['robin.exceptions'].every(m => f.ratio[m] >= 1)
    ? true : 'over ' + f.over + ', last ' + f.last + ', past 5040: ' + past;
});
test('pictures, able to fail: with the limit tightened, The Ceiling\'s field reports numbers past 5040 at the rings', () => { const f = Core.robinField(200000, 0.98); return f.last > 5040 && f.over > K['robin.exceptions'].length; });

// ---------- the picture sent through noise ----------
const Pg = Core.pack(Core.buildH(DATA.hadamard));
const small = Core.testPicture(16, 10);
test('noise: the test picture is the same every time, fits five cells a dot, and uses most of its shades', () => {
  const big = Core.testPicture(64, 40);
  return big.length === 2560 && eq(Array.from(big), Array.from(Core.testPicture(64, 40))) && big.every(v => v >= 0 && v <= 31) && new Set(big).size >= 20 ? true : new Set(big).size + ' shades';
});
test('noise: with no noise both copies arrive whole, and the cells sent are counted', () => {
  const r = Core.sendPicture(Pg, small, 0, rng(3));
  return eq(Array.from(r.plain), Array.from(small)) && eq(Array.from(r.coded), Array.from(small)) && r.wrongPlain === 0 && r.wrongCoded === 0 && r.flips === 0 && r.worst === 0
    && r.cells === small.length / 2 * Pg.n && r.plainCells === small.length * 5;
});
test('noise: at 30 in every hundred, what arrives is what the test\'s own sender, noise and receiver give, dot for dot', () => {
  const share = 0.3, r = Core.sendPicture(Pg, small, share, rng(5));
  const H = Core.buildH(DATA.hadamard), n = H.length, random = rng(5);
  const plain = [], coded = []; let flips = 0, worst = 0;
  for (const v of small) { let out = v; for (let b = 0; b < 5; b++) if (random() < share) out ^= (1 << b); plain.push(out); }
  for (let i = 0; i < small.length; i += 2) {
    const index = small[i] * 32 + small[i + 1], sign = index >= n ? -1 : 1, row = H[index % n].map(v => v * sign);
    let hit = 0; for (let k = 0; k < n; k++) if (random() < share) { row[k] = -row[k]; hit++; }
    flips += hit; worst = Math.max(worst, hit);
    let best = -1, bestDot = -Infinity;
    for (let c = 0; c < 2 * n; c++) { const s = c >= n ? -1 : 1, cand = H[c % n]; let dot = 0; for (let k = 0; k < n; k++) dot += row[k] * cand[k]; dot *= s; if (dot > bestDot) { bestDot = dot; best = c; } }
    coded.push((best >>> 5) & 31, best & 31);
  }
  const wrong = (a) => a.filter((v, i) => v !== small[i]).length;
  return eq(Array.from(r.plain), plain) && eq(Array.from(r.coded), coded) && r.flips === flips && r.worst === worst && r.wrongPlain === wrong(plain) && r.wrongCoded === wrong(coded) && worst > 166 && wrong(coded) === 0 && wrong(plain) > small.length / 2
    ? true : 'plain wrong ' + r.wrongPlain + '/' + wrong(plain) + ', grid wrong ' + r.wrongCoded + '/' + wrong(coded) + ', worst row ' + r.worst + '/' + worst;
});
test('noise: 166 flipped cells in every row, the most the guarantee covers, are always put right', () => {
  let call = 0; const plainCalls = small.length * 5;
  const r = Core.sendPicture(Pg, small, 0.5, () => { const i = call++; return i < plainCalls ? 1 : ((i - plainCalls) % Pg.n < 166 ? 0 : 1); });
  return r.wrongCoded === 0 && r.worst === 166 && r.flips === 166 * small.length / 2 && r.wrongPlain === 0;
});
test('noise, able to fail: when every cell is flipped, every dot of both copies arrives wrong', () => { const r = Core.sendPicture(Pg, small, 0.01, () => 0); return r.wrongCoded === small.length && r.wrongPlain === small.length && r.worst === Pg.n; });
test('noise, able to fail: with half the cells flipped at random the grid cannot save the picture', () => Core.sendPicture(Pg, small, 0.5, rng(9)).wrongCoded > small.length / 2);
test('noise: a picture with an odd number of dots is refused', () => refusal(() => Core.sendPicture(Pg, small.slice(1), 0.1, rng(1))) === 'unknown');

test('refusals carry a code, not a sentence: the words a visitor reads live in the page\'s table of printed lines', () => {
  const e = Core.problem('range');
  const said = [refusal(() => Core.robin(1)), refusal(() => Core.miller(1n)), refusal(() => Core.jacobianCheck(['3xy', F[1], F[2]], PTS))];
  return e.code === 'range' && !/\s/.test(e.message) && eq(said, ['range', 'small', 'extra']) ? true : 'a refusal carries words: ' + said.join(', ');
});

const ok = tests.every(t => t.ok);
process.stdout.write(JSON.stringify({ ok, count: tests.length, tests }, null, 1) + '\n');
process.exitCode = ok ? 0 : 1;   // not process.exit: that can cut the report short when it is piped
