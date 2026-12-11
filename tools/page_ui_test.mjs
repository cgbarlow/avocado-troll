// Drives the page's real buttons and inputs outside a browser (criteria A5 and A7).
// The page's own three script blocks are run, unchanged, against a small stand-in for the browser's
// document. The test then presses the buttons, types into the inputs, and reads the printed results,
// on the true data and on tampered inputs. It needs only Node.
// Usage: node tools/page_ui_test.mjs <kernel-results.json>     Prints JSON {ok, tests:[...]}.
import fs from 'node:fs';
import vm from 'node:vm';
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

// ---------- a stand-in document, built from the page's own markup ----------
const listened = [];   // every element the page attaches a handler to
class El {
  constructor(tag, attrs) {
    this.tagName = tag.toUpperCase(); this.attrs = attrs; this.id = attrs.id || '';
    this.value = attrs.value !== undefined ? attrs.value : ''; this._html = ''; this.textContent = '';
    this.handlers = {}; this.width = Number(attrs.width || 0); this.height = Number(attrs.height || 0);
  }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); }
  get text() { return this._html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
  getAttribute(n) { return this.attrs[n] === undefined ? null : this.attrs[n]; }
  setAttribute(n, v) { this.attrs[n] = String(v); }
  addEventListener(type, fn) { listened.push({ tag: this.tagName.toLowerCase(), id: this.id, type }); (this.handlers[type] = this.handlers[type] || []).push(fn); }
  click(ev) { (this.handlers.click || []).forEach(fn => fn(Object.assign({ detail: 1, clientX: 0, clientY: 0, preventDefault() {} }, ev || {}))); }
  focus() {} select() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 668, height: 668 }; }
  getContext() {
    const noop = () => {};
    return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData: noop, strokeRect: noop, fillRect: noop,
             beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop, setLineDash: noop, fillText: noop };
  }
}
const elements = [], byId = {};
for (const m of html.replace(/<script[\s\S]*?<\/script>/g, s => s.startsWith('<script id="data"') ? s : '').matchAll(/<([a-z0-9]+)((?:\s+[a-zA-Z:-]+(?:="[^"]*")?)*)\s*>/g)) {
  const attrs = {};
  for (const a of m[2].matchAll(/([a-zA-Z:-]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] === undefined ? '' : a[2];
  const el = new El(m[1], attrs);
  elements.push(el);
  if (attrs.id) byId[attrs.id] = el;
}
byId.data.textContent = block('data');
const checkedRadios = {};
const document = {
  documentElement: new El('html', {}),
  getElementById(id) { if (!byId[id]) throw new Error('the page code asked for #' + id + ', which is not in the markup'); return byId[id]; },
  querySelectorAll(sel) {
    if (sel === '.scale') return elements.filter(e => (e.attrs.class || '').split(' ').includes('scale'));
    if (sel === '[data-robin]') return elements.filter(e => 'data-robin' in e.attrs);
    throw new Error('unexpected selector ' + sel);
  },
  querySelector(sel) { const m = /^input\[name="([^"]+)"\]:checked$/.exec(sel); if (!m) throw new Error('unexpected selector ' + sel); return checkedRadios[m[1]] ? { value: checkedRadios[m[1]] } : null; },
};
let clock = 0;
const sandbox = { document, performance: { now: () => (clock += 3) }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
                  navigator: {}, JSON, Math, BigInt, Number, String, Array, Object, Set, Map, Error, Uint32Array, Float64Array, Int32Array, Uint8ClampedArray, Promise };
vm.createContext(sandbox);

const tests = [];
function test(name, fn, criterion) {
  try { const detail = fn(); tests.push({ name, criterion: criterion || 'A5', ok: detail === true || detail === undefined, detail: detail === true || detail === undefined ? '' : String(detail) }); }
  catch (e) { tests.push({ name, criterion: criterion || 'A5', ok: false, detail: 'threw: ' + e.message }); }
}
const $ = id => document.getElementById(id);
const out = id => $(id).text;
const has = (id, ...words) => { const t = out(id); const miss = words.filter(w => !t.includes(w)); return miss.length ? 'missing "' + miss.join('", "') + '" in: ' + t.replace(/\s+/g, ' ').slice(0, 160) : true; };
const lacks = (id, ...words) => { const t = out(id); const hit = words.filter(w => t.includes(w)); return hit.length ? 'unexpected "' + hit.join('", "') + '"' : true; };
const both = (...r) => r.find(x => x !== true) || true;
const VERDICT = /PASS|FAIL|NOT PRIME|PRIME|REACHES THE LIMIT|BELOW THE LIMIT|Could not run/;

let started = true;
try { vm.runInContext(block('core'), sandbox); vm.runInContext(block('ui'), sandbox); } catch (e) { started = false; tests.push({ name: 'the page code starts', criterion: 'A5', ok: false, detail: e.stack.split('\n').slice(0, 3).join(' ') }); }

if (started) {
  const DATA = JSON.parse(block('data'));
  const coreText = block('core'), uiText = block('ui');

  // ---------- structure ----------
  test('every checking function in the page is used by the page, not only by the tests', () => {
    const exported = [...coreText.slice(coreText.lastIndexOf('return {')).matchAll(/(\w+):\s*\w+/g)].map(m => m[1]);
    const used = new Set([...uiText.matchAll(/Core\.(\w+)/g)].map(m => m[1]));
    const body = coreText.slice(0, coreText.lastIndexOf('return {'));
    const internal = n => (body.match(new RegExp('\\b' + n + '\\b', 'g')) || []).length >= 2;   // its definition, and at least one use
    const dead = exported.filter(n => !used.has(n) && !internal(n));
    return exported.length > 10 && dead.length === 0 ? true : 'unused: ' + dead.join(', ');
  });
  test('handlers are attached only to native buttons', () => {
    const bad = listened.filter(l => l.tag !== 'button' || l.type !== 'click');
    return listened.length >= 15 && bad.length === 0 ? true : bad.map(b => b.tag + '#' + b.id + ':' + b.type).join(', ');
  }, 'A7');
  test('every native button in the page does something', () => {
    const buttons = elements.filter(e => e.tagName === 'BUTTON');
    const idle = buttons.filter(b => !(b.handlers.click || []).length).map(b => b.id || b.attrs['data-robin']);
    return idle.length ? 'no handler: ' + idle.join(', ') : true;
  }, 'A7');
  test('each group of answer buttons is named by its question', () => {
    const scales = document.querySelectorAll('.scale');
    const bad = scales.filter(s => s.attrs.role !== 'radiogroup' || !byId[s.attrs['aria-labelledby']]).map(s => s.attrs['data-scale']);
    return scales.length === 9 && !bad.length ? true : 'unnamed: ' + bad.join(', ');
  }, 'A7');

  // ---------- rung 1 ----------
  test('recipe: the page fills in the published recipe and inputs', () => DATA.jacobian.map.every((f, i) => $('jac-f' + (i + 1)).value === f) && $('jac-b-y').value === '-3/2');
  test('recipe: true data prints PASS for both checks', () => { $('jac-run').click(); return both(has('jac-out', 'CHECK 1  PASS', 'CHECK 2  PASS', 'the determinant is -2 everywhere', 'PASS  Both checks pass', '(-1/4, 0, 0)'), lacks('jac-out', 'FAIL')); });
  test('recipe: the "change one number" button prints FAIL', () => { $('jac-break').click(); return both(has('jac-out', 'FAIL  A check failed'), lacks('jac-out', 'Both checks pass')); });
  test('recipe: "put the recipe back" restores PASS', () => { $('jac-reset').click(); return has('jac-out', 'PASS  Both checks pass'); });
  for (const [id, v] of [['jac-a-z', '-1/3'], ['jac-b-x', '2'], ['jac-c-z', '7'], ['jac-c-y', '1/2']]) {
    test('recipe: changing ' + id + ' to ' + v + ' prints FAIL for check 1', () => { $('jac-reset').click(); $(id).value = v; $('jac-run').click(); return both(has('jac-out', 'CHECK 1  FAIL', 'FAIL  A check failed'), lacks('jac-out', 'Both checks pass')); });
  }
  test('recipe: two equal inputs print FAIL in words', () => { $('jac-reset').click(); ['x', 'y', 'z'].forEach(a => { $('jac-c-' + a).value = $('jac-b-' + a).value; }); $('jac-run').click(); return has('jac-out', 'CHECK 1  FAIL', 'two of the inputs are the same'); });
  test('recipe: a changed third formula prints FAIL for check 2', () => { $('jac-reset').click(); $('jac-f3').value = '2*x - 3*x^2*y - x^3*z + z^2'; $('jac-run').click(); return has('jac-out', 'CHECK 2  FAIL', 'FAIL  A check failed'); });
  test('recipe: an unreadable formula says so in words', () => { $('jac-reset').click(); $('jac-f1').value = '3xy'; $('jac-run').click(); const r = has('jac-out', 'Could not run'); $('jac-reset').click(); return r; });

  // ---------- rung 2 ----------
  test('grid: the check prints the pair count and PASS', () => { $('had-run').click(); return both(has('had-out', '222,778', 'PASS', 'every pair of rows matches'), lacks('had-out', 'FAIL')); });
  test('grid: a chosen cell, flipped, prints FAIL and names the row and column', () => {
    $('flip-row').value = '123'; $('flip-col').value = '456'; $('had-flip-at').click();
    const a = has('had-out', 'row 123, column 456'); $('had-run').click();
    return both(a, has('had-out', 'FAIL', '667', 'every failing pair involves row 123', 'column 456'), lacks('had-out', 'PASS'));
  });
  test('grid: "put the grid back" restores PASS', () => { $('had-reset').click(); $('had-run').click(); return has('had-out', 'PASS', '   0'); });
  test('grid: a click on the picture flips the cell under the pointer', () => {
    $('had-grid-btn').click({ detail: 1, clientX: 200.5, clientY: 400.5 }); const a = has('had-out', 'row 400, column 200'); $('had-run').click();
    return both(a, has('had-out', 'FAIL', 'every failing pair involves row 400', 'column 200'));
  });
  test('grid: a key press on the picture flips the cell named in the boxes', () => {
    $('had-reset').click(); $('flip-row').value = '5'; $('flip-col').value = '9'; $('had-grid-btn').click({ detail: 0 }); $('had-run').click();
    return has('had-out', 'FAIL', 'row 5', 'column 9');
  });
  test('grid: the random flip is caught', () => { $('had-reset').click(); $('had-flip').click(); $('had-run').click(); return has('had-out', 'FAIL', '667'); });
  test('grid: two flips are reported as more than one change', () => { $('had-reset').click(); $('flip-row').value = '1'; $('flip-col').value = '2'; $('had-flip-at').click(); $('flip-row').value = '300'; $('flip-col').value = '9'; $('had-flip-at').click(); $('had-run').click(); return has('had-out', 'FAIL', 'more than one cell'); });
  test('grid: an empty or out-of-range cell is refused in words', () => { $('had-reset').click(); $('flip-row').value = ''; $('had-flip-at').click(); const a = has('had-out', 'Could not run'); $('flip-row').value = '668'; $('had-flip-at').click(); const b = has('had-out', 'Could not run'); $('had-run').click(); return both(a, b, has('had-out', 'PASS')); });
  test('code: 166 damaged cells are recovered, ten times running', () => {
    for (let i = 0; i < 10; i++) { $('code-row').value = String(i * 67); $('code-dmg').value = '166'; $('code-run').click(); const r = has('code-out', 'PASS', 'recovered the row that was sent', 'at least ' + K['had.code_min_distance'] + ' cells', 'sent row ' + i * 67 + ';', 'recovery is guaranteed'); if (r !== true) return r; }
    return true;
  });
  test('code: with 300 damaged cells the page gives a worded verdict and no guarantee', () => { $('code-dmg').value = '300'; $('code-run').click(); return both(has('code-out', 'no guarantee'), VERDICT.test(out('code-out')) || 'no verdict word'); });
  test('code: empty or out-of-range fields are refused in words', () => { $('code-row').value = ''; $('code-dmg').value = '10'; $('code-run').click(); const a = has('code-out', 'Could not run'); $('code-row').value = '5'; $('code-dmg').value = '301'; $('code-run').click(); return both(a, has('code-out', 'Could not run')); });

  // ---------- rung 3 ----------
  const robin = v => { $('robin-n').value = v; $('robin-run').click(); };
  test('robin: 5040 is reported as reaching the limit', () => { robin('5040'); return both(has('robin-out', 'REACHES THE LIMIT', '19,344', '100.56%'), lacks('robin-out', 'PASS')); });
  test('robin: 10080 is reported as below the limit', () => { robin('10080'); return both(has('robin-out', 'PASS', '98.58%'), lacks('robin-out', 'REACHES', 'FAIL')); });
  test('robin: every known exception is reported as reaching the limit', () => { for (const n of K['robin.exceptions']) { robin(String(n)); if (!out('robin-out').includes('REACHES THE LIMIT')) return 'not reported for ' + n; } return true; });
  test('robin: 2000 numbers above 5040 are each reported below the limit', () => { for (let n = 5041; n < 7041; n++) { robin(String(n)); const t = out('robin-out'); if (!t.includes('PASS') || t.includes('REACHES') || t.includes('FAIL')) return 'wrong at ' + n; } return true; });
  test('robin: the suggested-number buttons run the test', () => { document.querySelectorAll('[data-robin]').find(b => b.attrs['data-robin'] === '720720').click(); const a = has('robin-out', '720,720', 'PASS'); document.querySelectorAll('[data-robin]').find(b => b.attrs['data-robin'] === 'random').click(); return both(a, has('robin-out', 'PASS')); });
  test('robin: text that is not a number, and numbers out of range, are refused in words', () => { for (const v of ['abc', '', '2', '1000000000000001', '12.5']) { robin(v); if (!out('robin-out').includes('Could not run')) return 'accepted ' + JSON.stringify(v); } return true; });
  test('robin: the page itself tests every number to one million and lists exactly the known exceptions', () => {
    $('robin-scan').click();
    return both(has('scan-out', 'from 3 to 1,000,000', 'reach the limit: ' + K['robin.exceptions'].length, K['robin.exceptions'].join(', '), 'numbers above 5040 that reach the limit: ' + K['robin.count_above'],
                    'closest above 5040: 10,080, at 98.58%', 'PASS'), lacks('scan-out', 'FAIL'), K['robin.count_above'] === 0 || 'checkers found exceptions');
  });
  test('primes fence: the page prints the closest approach the checkers found, and PASS', () => both(has('psi-out', 'from 74 to 100,000', (100 * Number(K['psi.max'][1])).toFixed(1) + '%', 'just below ' + (K['psi.max'][0] + 1), 'PASS'), lacks('psi-out', 'FAIL')));
  const samples = ['561', '3215031751', '2305843009213693951', '4951760154835678088235319297', '3825123056546413051', '318665857834031151167461', '3317044064679887385961981', '618970019642690137449562111', '170141183460469231731687303715884105727'];
  test('prime test: the nine reference numbers print the verdicts the checkers found', () => {
    for (let i = 0; i < samples.length; i++) { $('prime-n').value = samples[i]; $('prime-run').click(); const t = out('prime-out'), prime = K['miller.samples'][i] === 'prime';
      if (prime !== (t.includes('PRIME, for certain') && !t.includes('NOT PRIME'))) return 'wrong for ' + samples[i]; }
    return true;
  });
  test('prime test: small numbers print sensible sentences', () => { const want = { 2: 'PRIME.', 3: 'PRIME.', 4: 'NOT PRIME', 9: 'NOT PRIME', 97: 'PRIME, for certain', 91: 'NOT PRIME' };
    for (const n of Object.keys(want)) { $('prime-n').value = n; $('prime-run').click(); const t = out('prime-out'); if (!t.includes(want[n]) || /from 2 to 0\b/.test(t) || (want[n].startsWith('PRIME') && t.includes('NOT PRIME'))) return 'wrong for ' + n + ': ' + t.slice(0, 80); } return true; });
  test('prime test: bad input is refused in words', () => { for (const v of ['', 'x', '1', '0', '1'.repeat(41)]) { $('prime-n').value = v; $('prime-run').click(); if (!out('prime-out').includes('Could not run')) return 'accepted ' + JSON.stringify(v); } return true; });

  // ---------- results in words; answers ----------
  test('every printed result carries its verdict as a word', () => { const bad = ['jac-out', 'had-out', 'code-out', 'robin-out', 'scan-out', 'psi-out', 'prime-out'].filter(id => !VERDICT.test(out(id))); return bad.length ? 'no verdict word in ' + bad.join(', ') : true; }, 'A7');
  test('every coloured result in the page code starts with a word', () => { const spans = [...uiText.matchAll(/class="(?:pass|fail)">([^<']*)/g)].map(m => m[1]); const bad = spans.filter(s => !/^[A-Z]/.test(s.trim())); return spans.length >= 8 && !bad.length ? true : 'coloured span without words: ' + JSON.stringify(bad); }, 'A7');
  test('answers: the copied text records the answers and which checks passed', () => {
    checkedRadios['pre-worry'] = '4'; checkedRadios['post-surprise'] = '5'; $('q-group').value = 'reader'; $('post-sentence').value = ' I checked the grid. ';
    $('answers-copy').click(); const a = JSON.parse($('answers-text').value);
    return a.group === 'reader' && a.pre_worry === 4 && a.post_surprise === 5 && a.post_hope === null && a.sentence === 'I checked the grid.' && a.checks_completed.rung1 === true && a.checks_completed.rung2 === true && a.checks_completed.rung3 === true ? true : JSON.stringify(a);
  });
}

const ok = tests.every(t => t.ok);
process.stdout.write(JSON.stringify({ ok, count: tests.length, tests }, null, 1) + '\n');
process.exit(ok ? 0 : 1);
