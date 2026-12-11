// Runs the page's own checking code outside a browser (criterion A5).
// It extracts the <script id="core"> and <script id="data"> blocks from site/index.html, executes the core
// in an empty sandbox, and tests it on the true data and on a fixed set of tampered inputs.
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
const sandbox = { BigInt, Math, Map, Set, Number, String, Array, Uint32Array, Float64Array, Int32Array, Error, Object };
vm.createContext(sandbox);
vm.runInContext(coreText, sandbox);
const Core = vm.runInContext('Core', sandbox);

const tests = [];
function test(name, fn) {
  try { const detail = fn(); tests.push({ name, ok: detail !== false, detail: detail === true || detail === undefined ? '' : String(detail) }); }
  catch (e) { tests.push({ name, ok: false, detail: 'threw: ' + e.message }); }
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- embedded data is the data in data/ ----------
const jacFile = JSON.parse(fs.readFileSync(path.join(root, 'data/jacobian.json'), 'utf8'));
const hadFile = JSON.parse(fs.readFileSync(path.join(root, 'data/hadamard668.json'), 'utf8'));
test('data: embedded recipe and points equal data/jacobian.json', () => eq(DATA.jacobian.map, jacFile.map) && eq(DATA.jacobian.points, jacFile.points));
test('data: embedded grid data equals data/hadamard668.json', () => ['order', 'n', 'a', 'b', 'c', 'd', 'k', 'tb', 'lb'].every(k => eq(DATA.hadamard[k], hadFile[k])));

// ---------- rung 1 ----------
const F = DATA.jacobian.map, PTS = DATA.jacobian.points;
test('jacobian: true data passes both halves', () => {
  const r = Core.jacobianCheck(F, PTS);
  return r.pass && r.same && r.distinct && r.detOk && r.det === K['jac.det'] && eq(r.images, K['jac.images']) && eq(r.degrees, K['jac.degrees']);
});
const jacMutations = [
  ['a coefficient of the first output changed (4 to 5)', [F[0].replace('(4+3*x*y)', '(5+3*x*y)'), F[1], F[2]], PTS, r => !r.pass],
  ['input B changed (13/2 to 6)', F, [PTS[0], ['1', '-3/2', '6'], PTS[2]], r => !r.pass && !r.same],
  ['inputs A and B made equal', F, [PTS[0], PTS[0], PTS[2]], r => !r.pass && !r.distinct],
  ['inputs B and C made equal', F, [PTS[0], PTS[1], PTS[1]], r => !r.pass && !r.distinct],
  ['inputs A and C made equal', F, [PTS[0], PTS[1], PTS[0]], r => !r.pass && !r.distinct],
  ['input A changed (-1/4 to -1/3)', F, [['0', '0', '-1/3'], PTS[1], PTS[2]], r => !r.pass && !r.same],
  ['input C changed (13/2 to 7)', F, [PTS[0], PTS[1], ['-1', '3/2', '7']], r => !r.pass && !r.same],
  ['input C changed (3/2 to 1/2)', F, [PTS[0], PTS[1], ['-1', '1/2', '13/2']], r => !r.pass && !r.same],
  ['a term added to the third output', [F[0], F[1], F[2] + ' + z^2'], PTS, r => !r.pass && r.det === 'not constant'],
  ['third output replaced by a copy of the second', [F[0], F[1], F[1]], PTS, r => !r.pass && r.det === '0'],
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
test('jacobian: unreadable recipe is refused with a message', () => { try { Core.jacobianCheck(['3xy', F[1], F[2]], PTS); return false; } catch (e) { return e.message.length > 10; } });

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
test('robin: out-of-range input is refused', () => [2, 0, 1e15 + 2, 5040.5].every(n => { try { Core.robin(n); return false; } catch (e) { return true; } }));
test('primes fence: holds for 74 to 1000000 with the maximum the checkers found', () => { const r = Core.psiCheck(1000000); return r.holds === K['psi.holds'] && r.holds === true && r.max[0] === K['psi.max'][0] && r.max[1].toFixed(4) === K['psi.max'][1]; });
const samples = ['561', '3215031751', '2305843009213693951', '4951760154835678088235319297', '3825123056546413051', '318665857834031151167461', '3317044064679887385961981', '618970019642690137449562111', '170141183460469231731687303715884105727'];
test('prime test: the nine reference numbers get the verdicts the checkers found', () => eq(samples.map(s => Core.miller(BigInt(s)).verdict), K['miller.samples']));
test('prime test: agrees with trial division for every number from 2 to 30000', () => {
  for (let n = 2; n <= 30000; n++) { let prime = n > 1; for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; } if ((Core.miller(BigInt(n)).verdict === 'prime') !== prime) return 'disagrees at ' + n; }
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

const ok = tests.every(t => t.ok);
process.stdout.write(JSON.stringify({ ok, count: tests.length, tests }, null, 1) + '\n');
process.exit(ok ? 0 : 1);
