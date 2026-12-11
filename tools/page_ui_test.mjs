// Drives the page's real buttons and inputs outside a browser (criteria A5 and A7).
//
// The page's own three script blocks are run, unchanged, against a stand-in for the browser's document.
// The test presses the buttons, types into the inputs, and compares what is printed, line for line,
// with what the ledger's recorded lines and the two checkers' results say it must be.
//
// What the stand-in enforces while the page's code runs:
//   - the code may write only: the value of an input, the size of a canvas, a few state attributes,
//     and innerHTML of an element that carries a data-claim. Any other write (onclick, hidden, style,
//     textContent, title ...) is recorded as a violation and fails the run;
//   - every line written must be a line of the page's table for a leaf the element carries, filled
//     only with figures, in the tone (pass, fail, plain) that this file's MEANING table gives it;
//   - listeners may be attached only to buttons, inputs, selects and summaries, and to a canvas marked
//     data-piece that has a slider (input type=range, aria-controls) doing the same job.
//
// Every check is made to fail as well as pass. Where true data cannot make one fail, the page is
// started again with its checking code handed a tightened limit, a worst-case damage pattern or a
// broken grid, and the FAIL receipt is required in full. Each start is a fresh sandbox.
//
// It needs only Node. It is not a browser: it does not lay out or paint anything.
// Usage: node tools/page_ui_test.mjs <kernel-results.json>     Prints JSON {ok, tests:[...]}.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const K = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const ledger = JSON.parse(fs.readFileSync(path.join(root, 'proof/ledger.json'), 'utf8'));

function block(id) {
  const m = new RegExp('<script id="' + id + '"[^>]*>([\\s\\S]*?)</script>').exec(html);
  if (!m) throw new Error('no script block ' + id);
  return m[1];
}
const coreText = block('core'), uiText = block('ui');
const DATA = JSON.parse(block('data'));
const TABLE = DATA.strings || {};                       // what the page prints from
const PRINTS = {};                                      // what the ledger records
for (const leaf of ledger.leaves) if (leaf.prints) PRINTS[leaf.id] = leaf.prints;

// What each printed line means: the tone it must always be printed in, and words it must contain.
// A line added to the page's table needs a row here and a test below that prints it.
const MEANING = {
  'out.jac': {
    'line.a': ['', /^input A .*\{point\}.*gives.*\{image\}/], 'line.b': ['', /^input B .*\{point\}.*gives.*\{image\}/], 'line.c': ['', /^input C .*\{point\}.*gives.*\{image\}/],
    'first.pass': ['pass', /^FIRST CHECK  PASS  .*different inputs, one output/], 'first.same': ['fail', /^FIRST CHECK  FAIL  .*the same/], 'first.differ': ['fail', /^FIRST CHECK  FAIL  .*not all the same/],
    'second.pass': ['pass', /^SECOND CHECK  PASS  .*\{det\} everywhere/], 'second.varies': ['fail', /^SECOND CHECK  FAIL  .*changes.*\{terms\}/], 'second.zero': ['fail', /^SECOND CHECK  FAIL  .*zero/],
    'pass': ['pass', /^PASS  Both checks pass/], 'fail': ['fail', /^FAIL  A check failed.*do not break/], 'time': ['', /\{ms\} ms/], 'fast': ['', /less than a millisecond/],
  },
  'text.rung1': {
    'err.zero-division': ['fail', /^Could not run\.  .*zero/], 'err.bad-number': ['fail', /^Could not run\.  .*not a number/], 'err.bad-char': ['fail', /^Could not run\.  .*character/],
    'err.ends-early': ['fail', /^Could not run\.  .*too soon/], 'err.out-of-place': ['fail', /^Could not run\.  .*out of place/], 'err.big-power': ['fail', /^Could not run\.  .*too big/],
    'err.extra': ['fail', /^Could not run\.  .*extra/], 'err.unknown': ['fail', /^Could not run\.  /],
  },
  'out.grid': {
    'shape.yes': ['', /square grid.* yes$/], 'shape.no': ['', /square grid.* no$/], 'pairs': ['', /pairs of rows compared.*\{pairs\}/], 'bad': ['', /do not match.*\{bad\}/],
    'pass': ['pass', /^PASS  every pair of rows matches/], 'fail': ['fail', /^FAIL  .*not a grid of the special kind/],
    'located': ['', /row \{row\};.*column \{col\}$/], 'located.you': ['', /row \{row\};.*column \{col\} \(you flipped row \{yrow\}, column \{ycol\}\)/], 'many': ['', /more than one cell/],
    'time': ['', /\{ms\} ms/], 'fast': ['', /less than a millisecond/],
  },
  'text.rung2': {
    'flipped': ['', /^You flipped the cell in row \{row\}, column \{col\}/], 'back': ['', /back as published/],
    'err.cell': ['fail', /^Could not run\.  .*\{max\}/], 'err.code': ['fail', /^Could not run\.  .*\{max\}/],
  },
  'out.code': {
    'gap': ['', /differ in at least \{gap\} cells/], 'sent': ['', /^sent row \{row\}; damaged \{count\} of \{cells\} cells/],
    'nearest': ['', /^nearest message to what arrived: row \{row\}, \{away\} cells away$/], 'nearest.tie': ['', /^nearest message to what arrived: row \{row\}, \{away\} cells away \(tied/],
    'opposite': ['', /^nearest message to what arrived: the opposite of row \{row\}, \{away\} cells away$/], 'opposite.tie': ['', /^nearest message to what arrived: the opposite of row \{row\}, \{away\} cells away \(tied/],
    'pass': ['pass', /^PASS  recovered the row that was sent/], 'fail': ['fail', /^FAIL  did not recover/],
    'safe': ['', /\{safe\} or fewer.*guaranteed/], 'unsafe': ['', /Above \{safe\}.*no guarantee/],
  },
  'out.robin': {
    'number': ['', /^number .*\{n\}.*\{factors\}/], 'sigma': ['', /^sum of its divisors .*\{sigma\}/], 'limit': ['', /^the limit .*\{limit\}/], 'pct': ['', /\{pct\}% of the limit/],
    'above.fail': ['fail', /^FAIL  This number reaches the limit/], 'above.pass': ['pass', /^PASS  below the limit/],
    'small.reaches': ['fail', /^REACHES THE LIMIT  /], 'small.below': ['', /^BELOW THE LIMIT  /], 'time': ['', /\{ms\} ms/], 'fast': ['', /less than a millisecond/],
  },
  'out.scan': {
    'tested': ['', /every whole number up to \{top\}/], 'small': ['', /at or below 5040 that reach the limit: \{count\}/], 'list': ['', /^\{list\}$/], 'above': ['', /above 5040 that reach the limit: \{count\}/],
    'closest': ['', /closest above 5040: \{n\}, at \{pct\}%/], 'pass': ['pass', /^PASS  no number above 5040 reaches/], 'fail': ['fail', /^FAIL  a number above 5040 reaches/],
    'time': ['', /\{ms\} ms/], 'fast': ['', /less than a millisecond/],
  },
  'out.psi': {
    'range': ['', /every number from 74 to \{top\}/], 'closest': ['', /closest the gap comes: \{pct\}%.*just below \{x\}/], 'pass': ['pass', /^PASS  the gap stays inside/], 'fail': ['fail', /^FAIL  the gap reached/],
    'chart.limit': ['', /^limit$/], 'chart.range': ['', /from 74 to \{top\}/],
  },
  'out.prime': {
    'number': ['', /^number  \{n\}/], 'small': ['pass', /^PRIME\.  /], 'prime': ['pass', /^PRIME, for certain\.  .*\{top\}/], 'even': ['fail', /^NOT PRIME\.  .*even/],
    'composite': ['fail', /^NOT PRIME, for certain\.  .*\{witness\}/], 'time': ['', /\{ms\} ms/], 'fast': ['', /less than a millisecond/],
  },
  'text.rung3': { 'err.range': ['fail', /^Could not run\.  /], 'err.digits': ['fail', /^Could not run\.  .*40 digits/], 'err.small': ['fail', /^Could not run\.  .*from 2/], 'err.unknown': ['fail', /^Could not run\.  /] },
  'text.study': { 'copied': ['', /^Copied\. Nothing was sent/], 'select': ['', /Select the text and copy it/] },
};
const FIGURE = '[0-9 ,./^()x%+-]*';                     // the only characters the page's print block lets into a gap
const quote = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const lineRe = template => new RegExp('^' + template.split(/\{[a-z]+\}/).map(quote).join(FIGURE) + '$');
const unescape = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function parseLines(text) {                             // what say() wrote, as [{tone, text}], or null if it is anything else
  const out = [];
  for (const line of String(text).split('\n')) {
    const m = /^<span class="(pass|fail)">([^<>]*)<\/span>$/.exec(line);
    if (!m && /[<>]/.test(line)) return null;
    out.push(m ? { tone: m[1], text: unescape(m[2]) } : { tone: '', text: unescape(line) });
  }
  return out;
}

// ---------- the page's markup, as a flat list of elements ----------
const markup = [];
for (const m of html.replace(/<script[\s\S]*?<\/script>/g, s => (s.startsWith('<script id="data"') ? '<script id="data">' : '')).replace(/<style[\s\S]*?<\/style>/g, '')
  .matchAll(/<([a-z][a-z0-9]*)((?:\s+[a-zA-Z0-9:_-]+(?:="[^"]*")?)*)\s*>/g)) {
  const attrs = {};
  for (const a of m[2].matchAll(/([a-zA-Z0-9:_-]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] === undefined ? '' : a[2];
  markup.push({ tag: m[1], attrs });
}
const SETTABLE_ATTRS = new Set(['aria-pressed', 'aria-busy', 'aria-valuenow', 'data-state']);
const POINTER = new Set(['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel']);

function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- one start of the page in a fresh sandbox ----------
function boot(opts = {}) {
  const violations = [], listened = [], drawn = {};
  const raws = [], byId = {};
  class El {
    constructor(tag, attrs) {
      this.tagName = tag.toUpperCase(); this.tag = tag; this.attrs = Object.assign({}, attrs); this.id = attrs.id || '';
      this.value = attrs.value !== undefined ? attrs.value : ''; this._html = ''; this.textContent = ''; this.checked = false;
      this.handlers = {}; this.width = Number(attrs.width || 0); this.height = Number(attrs.height || 0);
    }
    get innerHTML() { return this._html; }
    getAttribute(n) { return this.attrs[n] === undefined ? null : this.attrs[n]; }
    setAttribute(n, v) { if (!SETTABLE_ATTRS.has(n)) violations.push('setAttribute(' + n + ') on ' + this.tag + '#' + this.id); else this.attrs[n] = String(v); }
    addEventListener(type, fn) {
      const t = this.tag;
      const slider = t === 'canvas' && 'data-piece' in this.attrs && this.id && raws.some(e => e.tag === 'input' && e.attrs.type === 'range' && e.attrs['aria-controls'] === this.id);
      const ok = (t === 'button' && type === 'click') || (t === 'summary' && type === 'click') || (['input', 'select', 'textarea'].includes(t) && (type === 'input' || type === 'change')) || (slider && POINTER.has(type));
      if (!ok || typeof fn !== 'function') violations.push('a "' + type + '" listener on ' + t + '#' + this.id);
      listened.push({ tag: t, id: this.id, type });
      (this.handlers[type] = this.handlers[type] || []).push(fn);
    }
    focus() {} select() {}
    getBoundingClientRect() { return { left: 0, top: 0, width: 668, height: 668 }; }
    getContext(kind) {
      if (this.tag !== 'canvas') { violations.push('getContext on ' + this.tag + '#' + this.id); return null; }
      const noop = () => {};
      const texts = (drawn[this.id] = drawn[this.id] || []);
      if (kind === '2d') {
        return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData: noop, strokeRect: noop, fillRect: noop, clearRect: noop,
                 beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop, fill: noop, arc: noop, closePath: noop, setLineDash: noop, save: noop, restore: noop, scale: noop, translate: noop,
                 fillText: text => {
                   texts.push(String(text));
                   const known = Object.keys(TABLE).some(leaf => Object.keys(TABLE[leaf]).some(k => MEANING[leaf] && MEANING[leaf][k] && lineRe(TABLE[leaf][k]).test(String(text))));
                   if (!known) violations.push('text drawn on canvas#' + this.id + ' that is not a line of the table: ' + String(text).slice(0, 40));
                 } };
      }
      if (kind === 'webgl2') {   // every call does nothing; a later version of the page draws with it
        return new Proxy({}, { get: (t, p) => (typeof p !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(p) ? 1 : p === 'canvas' ? this
          : /^get(Shader|Program)Parameter$/.test(p) ? () => true : /InfoLog$/.test(p) ? () => '' : /^(create|getUniformLocation|getAttribLocation)/.test(p) ? () => ({}) : p === 'getExtension' ? () => null : noop) });
      }
      return null;
    }
  }
  // What the page code may put in a box: figures, the recipe's own characters, and, in the answers box,
  // the answers and nothing else. Words of the script's own are not among them.
  const ANSWER_KEYS = ['page', 'version', 'group', 'checks_completed', 'pre_worry', 'pre_hope', 'pre_overall', 'post_surprise', 'post_worry', 'post_hope', 'post_overall', 'post_agree', 'post_share', 'sentence'];
  function boxValueOk(t, v) {
    if (t.id !== 'answers-text') return /^[0-9xyz+\-*^()\/., ]*$/.test(v);
    try {
      const a = JSON.parse(v), groups = raws.filter(e => e.tag === 'option').map(e => e.attrs.value).filter(Boolean);
      const scale = x => x === null || [1, 2, 3, 4, 5].includes(x);
      return Object.keys(a).join() === ANSWER_KEYS.join() && a.page === 'check-it-yourself' && Number.isInteger(a.version) && (a.group === null || groups.includes(a.group))
        && Object.keys(a.checks_completed).join() === 'rung1,rung2,rung3' && Object.values(a.checks_completed).every(x => typeof x === 'boolean')
        && ANSWER_KEYS.slice(4, 13).every(k => scale(a[k])) && (a.sentence === null || a.sentence === byId['post-sentence'].value.trim());
    } catch (e) { return false; }
  }
  const guard = {
    get(t, p, receiver) {   // a method the stand-in does not have: calling it is recorded, not silently an error the page code could swallow
      if (typeof p !== 'string' || p in t || p === 'then') return Reflect.get(t, p, receiver);
      return function () { violations.push('the page code called .' + p + '() on ' + (t.tag || 'document') + (t.id ? '#' + t.id : '')); };
    },
    set(t, p, v) {
      const tag = t.tag || 'document';
      if (p === 'value' && ['input', 'textarea', 'select'].includes(tag)) {
        if (!boxValueOk(t, String(v))) violations.push('the page code put words of its own into #' + t.id + ': ' + String(v).slice(0, 50));
        t.value = String(v); return true;
      }
      if ((p === 'width' || p === 'height') && tag === 'canvas') { t[p] = Number(v); return true; }
      if (p === 'innerHTML' && t.attrs && t.attrs['data-claim']) {
        const claims = t.attrs['data-claim'].split(' '), lines = parseLines(v);
        if (!lines) violations.push('markup written into #' + t.id + ' that the print block does not write: ' + String(v).slice(0, 60));
        for (const line of lines || []) {
          if (line.text === '' && line.tone === '') continue;
          const hit = claims.some(leaf => Object.keys(TABLE[leaf] || {}).some(k => MEANING[leaf] && MEANING[leaf][k] && MEANING[leaf][k][0] === line.tone && lineRe(TABLE[leaf][k]).test(line.text)));
          if (!hit) violations.push('#' + t.id + ' printed a line that is not in the table for ' + claims.join(' ') + (line.tone ? ', or not in the ' + line.tone + ' tone' : '') + ': ' + line.text.slice(0, 60));
        }
        t._html = String(v);
        return true;
      }
      violations.push('the page code wrote .' + String(p) + ' on ' + tag + (t.id ? '#' + t.id : ''));   // WIRING reads this wording
      return true;
    },
    defineProperty(t, p) { violations.push('the page code defined .' + String(p) + ' on ' + (t.tag || 'document')); return true; },
    deleteProperty(t, p) { violations.push('the page code deleted .' + String(p) + ' on ' + (t.tag || 'document')); return true; },
    setPrototypeOf() { violations.push('the page code changed a prototype'); return true; },
  };
  const proxyOf = new Map();
  for (const { tag, attrs } of markup) {
    const el = new El(tag, attrs);
    raws.push(el); proxyOf.set(el, new Proxy(el, guard));
    if (attrs.id) byId[attrs.id] = el;
  }
  byId.data.textContent = block('data');
  const match = (el, sel) => {
    const m = /^([a-z]*)((?:[.#][A-Za-z0-9_-]+|\[[a-z-]+(?:="[^"]*")?\])*)(:checked)?$/.exec(sel);
    if (!m) throw new Error('the stand-in document cannot read the selector ' + sel);
    if (m[1] && el.tag !== m[1]) return false;
    for (const part of m[2].matchAll(/([.#])([A-Za-z0-9_-]+)|\[([a-z-]+)(?:="([^"]*)")?\]/g)) {
      if (part[1] === '.' && !(el.attrs.class || '').split(' ').includes(part[2])) return false;
      if (part[1] === '#' && el.id !== part[2]) return false;
      if (part[3] && (!(part[3] in el.attrs) || (part[4] !== undefined && el.attrs[part[3]] !== part[4]))) return false;
    }
    return !m[3] || el.checked === true;
  };
  const rootEl = new El('html', {});
  // Things a page that keeps its promise never touches. Each is present, so a guard such as
  // "if (typeof fetch === 'function')" does not hide a use; each use is recorded.
  const reached = [];
  const tripwire = name => new Proxy(function () {}, {
    apply() { reached.push(name + '()'); return tripwire(name); }, construct() { reached.push('new ' + name); return tripwire(name); },
    get(t, p) { if (typeof p !== 'string' || p === 'then') return undefined; reached.push(name + '.' + p); return tripwire(name + '.' + p); },
    set(t, p) { reached.push(name + '.' + String(p) + ' = ...'); return true; },
  });
  const FORBIDDEN = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'RTCPeerConnection', 'webkitRTCPeerConnection', 'mozRTCPeerConnection', 'RTCDataChannel', 'Image', 'Audio', 'Option', 'open', 'close', 'Worker', 'SharedWorker',
                     'importScripts', 'location', 'history', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'postMessage', 'alert', 'confirm', 'prompt', 'print', 'setTimeout', 'setInterval',
                     'Notification', 'speechSynthesis', 'BroadcastChannel', 'MessageChannel', 'Blob', 'URL', 'FormData', 'Request', 'DOMParser', 'MutationObserver', 'CSSStyleSheet', 'top', 'parent', 'frames', 'opener'];
  const docGuard = Object.assign({}, guard, { get(t, p) { if (typeof p === 'string' && !(p in t)) { reached.push('document.' + p); return undefined; } return t[p]; } });
  const document = new Proxy({
    documentElement: new Proxy(rootEl, guard),
    getElementById(id) { if (!byId[id]) throw new Error('the page code asked for #' + id + ', which is not in the markup'); return proxyOf.get(byId[id]); },
    querySelectorAll(sel) { return raws.filter(e => match(e, sel)).map(e => proxyOf.get(e)); },
    querySelector(sel) { const e = raws.find(x => match(x, sel)); return e ? proxyOf.get(e) : null; },
    createElement(tag) { if (tag !== 'canvas') violations.push('createElement(' + tag + ')'); const e = new El(tag, {}); e.id = 'made-' + raws.length; raws.push(e); const p = new Proxy(e, guard); proxyOf.set(e, p); return p; },
  }, docGuard);
  let clock = 0;
  const step = opts.clock === undefined ? 3 : opts.clock;
  const copied = [];
  const clipboard = opts.clipboard === 'none' ? undefined
    : { writeText(text) { copied.push(text); return { then(ok, bad) { (opts.clipboard === 'reject' ? bad : ok)(); } }; } };
  const math = {}; for (const k of Object.getOwnPropertyNames(Math)) math[k] = Math[k];
  math.random = rng(opts.seed || 20260);
  const frames = [];
  const nav = new Proxy({ clipboard }, { get(t, p) { if (typeof p === 'string' && p !== 'clipboard') reached.push('navigator.' + p); return t[p]; }, set(t, p) { reached.push('navigator.' + String(p) + ' = ...'); return true; } });
  const sandbox = { document, performance: { now: () => (clock += step) }, getComputedStyle: () => ({ getPropertyValue: () => '' }), navigator: nav,
                    requestAnimationFrame: fn => frames.push(fn), cancelAnimationFrame: () => {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), devicePixelRatio: 1,
                    JSON, Math: math, BigInt, Number, String, Boolean, Array, Object, Set, Map, Error, Uint32Array, Float64Array, Float32Array, Int32Array, Uint8Array, Uint8ClampedArray, Promise, isFinite, parseInt, parseFloat };
  for (const name of FORBIDDEN) sandbox[name] = tripwire(name);
  const before = new Set(Object.keys(sandbox));
  vm.createContext(sandbox);
  vm.runInContext(coreText, sandbox);
  const Core = sandbox.Core;
  if (opts.patch) opts.patch(Core);
  vm.runInContext(uiText, sandbox);
  for (const k of Object.keys(sandbox)) if (!before.has(k) && k !== 'Core') violations.push('the page code left a global behind: ' + k);
  const raw = id => { if (!byId[id]) throw new Error('no #' + id + ' in the markup'); return byId[id]; };
  return {
    Core, raw, raws, violations, listened, drawn, copied, sandbox, reached, frames, ran: new Set(),
    press(id, ev) { const el = typeof id === 'string' ? raw(id) : id; (el.handlers.click || []).forEach(fn => { this.ran.add(fn); fn(Object.assign({ detail: 1, clientX: 0, clientY: 0, preventDefault() {} }, ev || {})); }); },
    type(id, v) { raw(id).value = String(v); },
    lines(id) { return parseLines(raw(id)._html) || [{ tone: '?', text: raw(id)._html }]; },
    answers() { this.press('answers-copy'); return JSON.parse(raw('answers-text').value); },
  };
}

// ---------- expectations ----------
const tests = [];
function test(name, fn, criterion) {
  // a test passes only by returning true; anything else it returns is the reason it failed
  try { const detail = fn(); tests.push({ name, criterion: criterion || 'A5', ok: detail === true, detail: detail === true ? '' : String(detail) }); }
  catch (e) { tests.push({ name, criterion: criterion || 'A5', ok: false, detail: 'threw: ' + e.message }); }
}
const covered = new Set();
function L(tone, leaf, key, args) {
  if (!PRINTS[leaf] || typeof PRINTS[leaf][key] !== 'string') throw new Error('the ledger records no printed line ' + leaf + '/' + key);
  const text = PRINTS[leaf][key].replace(/\{([a-z]+)\}/g, (w, n) => { if (!args || args[n] === undefined) throw new Error('test: no value for {' + n + '} in ' + leaf + '/' + key); return String(args[n]); });
  return { tone, text, leaf, key };
}
const BLANK = { tone: '', text: '' };
const show = l => (l ? (l.tone ? '[' + l.tone + '] ' : '') + l.text : '(nothing)');
function whole(page, id, expected) {         // the receipt is exactly these lines, in this order, in these tones
  const got = page.lines(id);
  for (let i = 0; i < Math.max(got.length, expected.length); i++) {
    const g = got[i], e = expected[i];
    if (!g || !e || g.tone !== e.tone || g.text !== e.text) return '#' + id + ' line ' + (i + 1) + ': expected “' + show(e) + '”, got “' + show(g) + '”';
  }
  expected.forEach(e => e.key && covered.add(e.leaf + '/' + e.key));
  return true;
}
function has(page, id, ...expected) {        // these exact lines are in the receipt
  const got = page.lines(id);
  for (const e of expected) {
    if (!got.some(g => g.tone === e.tone && g.text === e.text)) return '#' + id + ' lacks “' + show(e) + '”; it has: ' + got.map(show).join(' / ').slice(0, 300);
    covered.add(e.leaf + '/' + e.key);
  }
  return true;
}
function hasKey(page, id, tone, leaf, key) { // some line of the receipt is this line of the table, whatever fills its gaps
  const re = lineRe(PRINTS[leaf][key]);
  if (!page.lines(id).some(g => g.tone === tone && re.test(g.text))) return '#' + id + ' lacks a “' + (tone ? '[' + tone + '] ' : '') + PRINTS[leaf][key] + '” line; it has: ' + page.lines(id).map(show).join(' / ').slice(0, 300);
  covered.add(leaf + '/' + key);
  return true;
}
function lacksKey(page, id, leaf, ...keys) { // no line of the receipt is one of these lines of the table
  for (const key of keys) { const re = lineRe(PRINTS[leaf][key]); const hit = page.lines(id).find(g => re.test(g.text)); if (hit) return '#' + id + ' should not say “' + hit.text + '”'; }
  return true;
}
const noTone = (page, id, tone) => (page.lines(id).some(g => g.tone === tone) ? '#' + id + ' has a line in the ' + tone + ' tone: ' + page.lines(id).map(show).join(' / ').slice(0, 300) : true);
const both = (...r) => { const bad = r.find(x => x !== true); return bad === undefined ? true : bad; };
const commas = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const T3 = leaf => L('', leaf, 'time', { ms: '3' });   // the stand-in clock moves three milliseconds a reading

// ---------- the test's own sums, written separately from the page's ----------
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
function ownFactors(n) { const f = []; for (let p = 2; p * p <= n; p++) { let e = 0; while (n % p === 0) { n /= p; e++; } if (e) f.push(p + (e > 1 ? '^' + e : '')); } if (n > 1) f.push(String(n)); return f.join(' x '); }
function robinReceipt(n, scale, verdict, timing) {
  const limit = ownLimit(n) * scale, sigma = ownSigma[n];
  return [L('', 'out.robin', 'number', { n: commas(n), factors: ownFactors(n) }), L('', 'out.robin', 'sigma', { sigma: commas(sigma) }),
          L('', 'out.robin', 'limit', { limit: commas(limit.toFixed(limit < 1e6 ? 1 : 0)) }), L('', 'out.robin', 'pct', { pct: (100 * sigma / limit).toFixed(2) }), BLANK, verdict, timing || T3('out.robin')];
}
function scanReceipt(scale, timing) {
  const own = ownScan(scale);
  return [L('', 'out.scan', 'tested', { top: commas(TOP) }), L('', 'out.scan', 'small', { count: own.small.length }), L('', 'out.scan', 'list', { list: own.small.join(', ') }),
          L('', 'out.scan', 'above', { count: own.above.length }), L('', 'out.scan', 'closest', { n: commas(own.best[0]), pct: (100 * own.best[1]).toFixed(2) }), BLANK,
          own.above.length === 0 ? L('pass', 'out.scan', 'pass') : L('fail', 'out.scan', 'fail'), timing || T3('out.scan')];
}
const F = DATA.jacobian.map, PTS = DATA.jacobian.points;
function jacReceipt(timing) {
  return [...['a', 'b', 'c'].map((id, i) => L('', 'out.jac', 'line.' + id, { point: PTS[i].join(', '), image: K['jac.images'][i].join(', ') })), BLANK,
          L('pass', 'out.jac', 'first.pass'), L('pass', 'out.jac', 'second.pass', { det: K['jac.det'] }), BLANK, L('pass', 'out.jac', 'pass'), timing || T3('out.jac')];
}
function gridReceipt(bad, tail, timing) {
  return [L('', 'out.grid', 'shape.yes'), L('', 'out.grid', 'pairs', { pairs: commas(K['had.pairs']) }), L('', 'out.grid', 'bad', { bad: commas(bad) }), BLANK,
          ...(bad === 0 ? [L('pass', 'out.grid', 'pass')] : [L('fail', 'out.grid', 'fail'), ...tail]), timing || T3('out.grid')];
}
const GAP = K['had.code_min_distance'], SAFE = Math.floor((GAP - 1) / 2), N = K['had.order'];
const ONE_FLIP = K['had.flip_tests'][0][0];             // failing pairs after one flipped cell, as the checkers found

// Large composites. The factors were found by a separate program; the test multiplies them itself.
const FACTORS = [['3000000151', '7000000261'], ['300000000211', '700000000277'], ['300000000000241', '700000000000333'], ['30000000000000281', '70000000000000387'],
  ['3000000000000000323', '7000000000000000453'], ['30000000000000000437', '70000000000000000493'], ['31415926535897932429', '27182818284590452387'],
  ['99999999999999999023', '10000000000000000051'], ['50000000000000000059', '50000000000000000059'], ['500000000000057', '500000000000057'],
  ['60000877', '120001753', '180002629'], ['6000003067', '12000006133', '18000009199'], ['600000000571', '1200000001141', '1800000001711']];
const SAMPLES = ['561', '3215031751', '2305843009213693951', '4951760154835678088235319297', '3825123056546413051', '318665857834031151167461', '3317044064679887385961981', '618970019642690137449562111', '170141183460469231731687303715884105727'];

const pages = [];
function start(name, opts) {
  try { const p = boot(opts); p.name = name; pages.push(p); return p; }
  catch (e) { tests.push({ name: 'the page code starts (' + name + ')', criterion: 'A5', ok: false, detail: String(e.stack).split('\n').slice(0, 3).join(' ') }); return null; }
}

// =====================================================================================================
// A. the page as published
// =====================================================================================================
const A = start('as published');
if (A) {
  // ---------- structure ----------
  test('every checking function in the page is used by the page, not only by the tests', () => {
    const exported = [...coreText.slice(coreText.lastIndexOf('return {')).matchAll(/(\w+):\s*\w+/g)].map(m => m[1]);
    const used = new Set([...uiText.matchAll(/Core\.(\w+)/g)].map(m => m[1]));
    const body = coreText.slice(0, coreText.lastIndexOf('return {'));
    const internal = n => (body.match(new RegExp('\\b' + n + '\\b', 'g')) || []).length >= 2;   // its definition, and at least one use
    const dead = exported.filter(n => !used.has(n) && !internal(n));
    return exported.length > 10 && dead.length === 0 ? true : 'unused: ' + dead.join(', ');
  });
  test('every native button in the page does something', () => {
    const idle = A.raws.filter(e => e.tag === 'button' && !(e.handlers.click || []).length).map(b => b.id || b.attrs['data-robin']);
    return A.listened.length >= 15 && !idle.length ? true : 'no handler: ' + idle.join(', ');
  }, 'A7');
  test('each group of answer buttons is named by its question and offers five answers', () => {
    const scales = A.raws.filter(e => (e.attrs.class || '').split(' ').includes('scale'));
    const bad = [];
    for (const s of scales) {
      const q = s.attrs['aria-labelledby'] || '', name = q.replace(/-q$/, '');
      const radios = A.raws.filter(e => e.tag === 'input' && e.attrs.type === 'radio' && e.attrs.name === name);
      if (s.attrs.role !== 'radiogroup' || !A.raws.some(e => e.id === q) || radios.map(r => r.attrs.value).join('') !== '12345' || radios.some(r => r.id !== name + '-' + r.attrs.value)) bad.push(q || '?');
    }
    const loose = A.raws.filter(e => e.tag === 'input' && e.attrs.type === 'radio' && !scales.some(s => s.attrs['aria-labelledby'] === e.attrs.name + '-q')).length;
    return scales.length === 9 && !bad.length && !loose ? true : 'wrong: ' + bad.join(', ') + (loose ? '; ' + loose + ' answer buttons outside a group' : '');
  }, 'A7');
  test('the page\'s table of printed lines and this test\'s table of what each line means cover the same lines', () => {
    const missing = [], extra = [];
    for (const leaf of Object.keys(TABLE)) for (const k of Object.keys(TABLE[leaf])) if (!MEANING[leaf] || !MEANING[leaf][k]) missing.push(leaf + '/' + k);
    for (const leaf of Object.keys(MEANING)) for (const k of Object.keys(MEANING[leaf])) if (!TABLE[leaf] || TABLE[leaf][k] === undefined) extra.push(leaf + '/' + k);
    return !missing.length && !extra.length && Object.keys(TABLE).length > 0 ? true : 'no meaning given for: ' + missing.join(', ') + '; not in the page: ' + extra.join(', ');
  });
  test('every printed line says what its place in the code means: the line printed when a check fails says FAIL, and each line names its figures', () => {
    const bad = [];
    for (const leaf of Object.keys(MEANING)) for (const [k, [, re]] of Object.entries(MEANING[leaf])) {
      const text = (TABLE[leaf] || {})[k];
      if (typeof text === 'string' && !re.test(text)) bad.push(leaf + '/' + k + ': “' + text.slice(0, 40) + '”');
    }
    return bad.length ? bad.join('; ') : true;
  });
  test('every coloured line starts with its verdict as a word, and no plain line carries one', () => {
    const bad = [];
    for (const leaf of Object.keys(MEANING)) for (const [k, [tone]] of Object.entries(MEANING[leaf])) {
      const text = (TABLE[leaf] || {})[k];
      if (typeof text !== 'string') continue;
      if (tone === 'pass' && !/^(?:[A-Z]+ +)*(PASS|PRIME)\b/.test(text)) bad.push(leaf + '/' + k + ' (a pass line must start with its verdict word)');
      if (tone === 'fail' && !/^(?:(?:[A-Z]+ +)*(FAIL|NOT PRIME)\b|REACHES THE LIMIT\b|Could not run\.)/.test(text)) bad.push(leaf + '/' + k + ' (a fail line must start with its verdict word)');
      if (tone === '' && /\b(PASS|FAIL)\b/.test(text)) bad.push(leaf + '/' + k + ' (a plain line may not carry a verdict word)');
    }
    return bad.length ? bad.join('; ') : true;
  }, 'A7');
  test('the lines the page prints from are the lines the ledger records', () => {
    const flat = t => Object.keys(t).flatMap(leaf => Object.keys(t[leaf]).map(k => leaf + '/' + k + '=' + t[leaf][k])).sort();
    const a = flat(TABLE), b = flat(PRINTS), odd = a.filter(x => !b.includes(x)).concat(b.filter(x => !a.includes(x)));
    return odd.length ? 'differ: ' + odd.slice(0, 4).join(' | ') : true;
  });

  // ---------- rung 1 ----------
  test('recipe: the page fills in the published recipe and inputs', () => F.every((f, i) => A.raw('jac-f' + (i + 1)).value === f) && ['a', 'b', 'c'].every((p, i) => ['x', 'y', 'z'].every((ax, j) => A.raw('jac-' + p + '-' + ax).value === PTS[i][j])) ? true : 'the boxes do not hold the published data');
  test('recipe: on the true data the receipt is, line for line, three inputs, one output, determinant, PASS', () => { A.press('jac-run'); return whole(A, 'jac-out', jacReceipt()); });
  test('recipe: the "change one number" button prints FAIL, and no line says PASS', () => {
    A.press('jac-break');
    return both(has(A, 'jac-out', L('fail', 'out.jac', 'fail')), hasKey(A, 'jac-out', 'fail', 'out.jac', 'second.varies'), lacksKey(A, 'jac-out', 'out.jac', 'pass', 'second.pass'));
  });
  test('recipe: "put the recipe back" restores the PASS receipt', () => { A.press('jac-reset'); return whole(A, 'jac-out', jacReceipt()); });
  for (const [id, v] of [['jac-a-z', '-1/3'], ['jac-b-x', '2'], ['jac-c-z', '7'], ['jac-c-y', '1/2'], ['jac-b-z', '6.5001']]) {
    test('recipe: changing ' + id + ' to ' + v + ' prints FAIL for the first check', () => {
      A.press('jac-reset'); A.type(id, v); A.press('jac-run');
      return both(has(A, 'jac-out', L('fail', 'out.jac', 'first.differ'), L('pass', 'out.jac', 'second.pass', { det: K['jac.det'] }), L('fail', 'out.jac', 'fail')), lacksKey(A, 'jac-out', 'out.jac', 'pass', 'first.pass', 'first.same'));
    });
  }
  test('recipe: a decimal input equal to the published fraction still passes', () => { A.press('jac-reset'); A.type('jac-b-z', '6.5'); A.press('jac-run'); return whole(A, 'jac-out', jacReceipt()); });
  test('recipe: two equal inputs print FAIL and say why', () => {
    A.press('jac-reset'); ['x', 'y', 'z'].forEach(a => A.type('jac-c-' + a, A.raw('jac-b-' + a).value)); A.press('jac-run');
    return both(has(A, 'jac-out', L('fail', 'out.jac', 'first.same'), L('fail', 'out.jac', 'fail')), lacksKey(A, 'jac-out', 'out.jac', 'pass', 'first.pass'));
  });
  test('recipe: a term added to the third formula prints FAIL for the second check', () => {
    A.press('jac-reset'); A.type('jac-f3', F[2] + ' + z^2'); A.press('jac-run');
    return both(hasKey(A, 'jac-out', 'fail', 'out.jac', 'second.varies'), has(A, 'jac-out', L('fail', 'out.jac', 'fail')), lacksKey(A, 'jac-out', 'out.jac', 'pass', 'second.pass', 'second.zero'));
  });
  test('recipe: a third formula that copies the second prints "the determinant is zero" and FAIL', () => {
    A.press('jac-reset'); A.type('jac-f3', F[1]); A.press('jac-run');
    return both(has(A, 'jac-out', L('fail', 'out.jac', 'second.zero'), L('fail', 'out.jac', 'fail')), lacksKey(A, 'jac-out', 'out.jac', 'pass', 'second.pass'));
  });
  test('recipe: each kind of unreadable recipe or input is refused with its own sentence, and nothing else is printed', () => {
    const cases = [['jac-f1', '3xy', 'extra'], ['jac-f2', '3#x', 'bad-char'], ['jac-f3', '(x', 'ends-early'], ['jac-f1', '3*', 'out-of-place'], ['jac-f1', 'x^13', 'big-power'],
                   ['jac-a-x', '1/0', 'zero-division'], ['jac-c-z', 'abc', 'bad-number'], ['jac-f2', '('.repeat(50000) + 'x' + ')'.repeat(50000), 'unknown']];
    for (const [id, v, code] of cases) { A.press('jac-reset'); A.type(id, v); A.press('jac-run'); const r = whole(A, 'jac-out', [L('fail', 'text.rung1', 'err.' + code)]); if (r !== true) return v.slice(0, 12) + ': ' + r; }
    A.press('jac-reset');
    return whole(A, 'jac-out', jacReceipt());
  });

  // ---------- rung 2 ----------
  test('grid: on the published grid the receipt is, line for line, the pair count, no failing pair, PASS', () => { A.press('had-run'); return whole(A, 'had-out', gridReceipt(0)); });
  test('grid: a chosen cell, flipped, prints FAIL and names the row and column', () => {
    A.type('flip-row', '123'); A.type('flip-col', '456'); A.press('had-flip-at');
    const a = whole(A, 'had-out', [L('', 'text.rung2', 'flipped', { row: 123, col: 456 })]); A.press('had-run');
    return both(a, whole(A, 'had-out', gridReceipt(ONE_FLIP, [L('', 'out.grid', 'located.you', { row: 123, col: 456, yrow: 123, ycol: 456 })])));
  });
  test('grid: the check is run afresh on every press, not remembered', () => {
    A.press('had-run'); const a = hasKey(A, 'had-out', 'fail', 'out.grid', 'fail'); A.press('had-reset'); const b = whole(A, 'had-out', [L('', 'text.rung2', 'back')]);
    A.press('had-run'); const c = whole(A, 'had-out', gridReceipt(0)); A.press('had-run');
    return both(a, b, c, whole(A, 'had-out', gridReceipt(0)));
  });
  test('grid: a click on the picture flips the cell under the pointer', () => {
    A.press('had-grid-btn', { detail: 1, clientX: 200.5, clientY: 400.5 }); const a = whole(A, 'had-out', [L('', 'text.rung2', 'flipped', { row: 400, col: 200 })]); A.press('had-run');
    return both(a, whole(A, 'had-out', gridReceipt(ONE_FLIP, [L('', 'out.grid', 'located.you', { row: 400, col: 200, yrow: 400, ycol: 200 })])), A.raw('flip-row').value === '400' && A.raw('flip-col').value === '200' || 'the boxes do not show the flipped cell');
  });
  test('grid: a key press on the picture flips the cell named in the boxes', () => {
    A.press('had-reset'); A.type('flip-row', '5'); A.type('flip-col', '9'); A.press('had-grid-btn', { detail: 0 }); A.press('had-run');
    return whole(A, 'had-out', gridReceipt(ONE_FLIP, [L('', 'out.grid', 'located.you', { row: 5, col: 9, yrow: 5, ycol: 9 })]));
  });
  test('grid: the random flip is caught, and the cell found is the cell flipped', () => {
    A.press('had-reset'); A.press('had-flip'); const r = A.raw('flip-row').value, c = A.raw('flip-col').value; A.press('had-run');
    return both(/^\d+$/.test(r) && /^\d+$/.test(c) || 'no cell shown', whole(A, 'had-out', gridReceipt(ONE_FLIP, [L('', 'out.grid', 'located.you', { row: r, col: c, yrow: r, ycol: c })])));
  });
  test('grid: two flips are reported as more than one change', () => {
    A.press('had-reset'); A.type('flip-row', '1'); A.type('flip-col', '2'); A.press('had-flip-at'); A.type('flip-row', '300'); A.type('flip-col', '9'); A.press('had-flip-at'); A.press('had-run');
    return both(has(A, 'had-out', L('fail', 'out.grid', 'fail'), L('', 'out.grid', 'many')), lacksKey(A, 'had-out', 'out.grid', 'pass', 'located', 'located.you'));
  });
  test('grid: flipping the same cell twice puts the grid right, and the check passes again', () => {
    A.press('had-reset'); A.type('flip-row', '77'); A.type('flip-col', '78'); A.press('had-flip-at'); A.press('had-flip-at'); A.press('had-run');
    return both(has(A, 'had-out', L('pass', 'out.grid', 'pass'), L('', 'out.grid', 'bad', { bad: 0 })), noTone(A, 'had-out', 'fail'));
  });
  test('grid: an empty or out-of-range cell is refused in words, and the grid is left alone', () => {
    A.press('had-reset');
    for (const [r, c] of [['', '5'], ['668', '5'], ['5', '-1'], ['1.5', '2'], ['x', '2']]) { A.type('flip-row', r); A.type('flip-col', c); A.press('had-flip-at'); const a = whole(A, 'had-out', [L('fail', 'text.rung2', 'err.cell', { max: N - 1 })]); if (a !== true) return a; }
    A.press('had-run');
    return whole(A, 'had-out', gridReceipt(0));
  });
  test('code: ' + SAFE + ' damaged cells are recovered, ten times running, with the receipt in full', () => {
    for (let i = 0; i < 10; i++) {
      A.type('code-row', i * 67); A.type('code-dmg', SAFE); A.press('code-run');
      const r = whole(A, 'code-out', [L('', 'out.code', 'gap', { gap: GAP }), L('', 'out.code', 'sent', { row: i * 67, count: SAFE, cells: N }), L('', 'out.code', 'nearest', { row: i * 67, away: SAFE }), BLANK, L('pass', 'out.code', 'pass'), L('', 'out.code', 'safe', { safe: SAFE })]);
      if (r !== true) return r;
    }
    return GAP === 334 && SAFE === 166 ? true : 'the checkers report another distance';
  });
  test('code: with no damage the row comes back at distance nothing', () => { A.type('code-row', 9); A.type('code-dmg', 0); A.press('code-run'); return has(A, 'code-out', L('', 'out.code', 'nearest', { row: 9, away: 0 }), L('pass', 'out.code', 'pass'), L('', 'out.code', 'safe', { safe: SAFE })); });
  test('code: above the guarantee the page says so, and its verdict always agrees with the row it found', () => {
    for (let i = 0; i < 12; i++) {
      const count = [SAFE + 1, 200, 250, 300][i % 4];
      A.type('code-row', 40 + i); A.type('code-dmg', count); A.press('code-run');
      const lines = A.lines('code-out'), found = lines[2] ? lines[2].text : '';
      const right = found === L('', 'out.code', 'nearest', { row: 40 + i, away: count }).text;
      const r = both(has(A, 'code-out', L('', 'out.code', 'sent', { row: 40 + i, count, cells: N }), L('', 'out.code', 'unsafe', { safe: SAFE }), right ? L('pass', 'out.code', 'pass') : L('fail', 'out.code', 'fail')),
                     lacksKey(A, 'code-out', 'out.code', 'safe', right ? 'fail' : 'pass'), lines.length === 6 || 'six lines expected');
      if (r !== true) return r;
    }
    return true;
  });
  test('code: empty or out-of-range fields are refused in words', () => {
    for (const [row, dmg] of [['', '10'], ['5', '301'], ['668', '10'], ['5', ''], ['5', '-3']]) { A.type('code-row', row); A.type('code-dmg', dmg); A.press('code-run'); const r = whole(A, 'code-out', [L('fail', 'text.rung2', 'err.code', { max: N - 1 })]); if (r !== true) return r; }
    return true;
  });

  // ---------- rung 3 ----------
  const robin = v => { A.type('robin-n', v); A.press('robin-run'); };
  test('robin: 5040 is reported, line for line, as reaching the limit', () => { robin('5040'); return both(whole(A, 'robin-out', robinReceipt(5040, 1, L('fail', 'out.robin', 'small.reaches'))), (ownSigma[5040] / ownLimit(5040)).toFixed(5) === K['robin.ratio_5040'] || 'the test\'s own sum differs from the checkers'); });
  test('robin: 10080 is reported, line for line, as below the limit', () => { robin('10,080'); return both(whole(A, 'robin-out', robinReceipt(10080, 1, L('pass', 'out.robin', 'above.pass'))), (ownSigma[10080] / ownLimit(10080)).toFixed(5) === K['robin.max_above'][1] || 'the test\'s own sum differs from the checkers'); });
  test('robin: every known exception is reported, line for line, as reaching the limit', () => { for (const n of K['robin.exceptions']) { robin(String(n)); const r = whole(A, 'robin-out', robinReceipt(n, 1, L('fail', 'out.robin', 'small.reaches'))); if (r !== true) return r; } return K['robin.exceptions'].length === 26 ? true : 'not 26 exceptions'; });
  test('robin: small numbers that fall short are reported as below the limit, with no verdict either way', () => { for (const n of [7, 100, 5039, 4999, 2521]) { robin(String(n)); const r = whole(A, 'robin-out', robinReceipt(n, 1, L('', 'out.robin', 'small.below'))); if (r !== true) return r; } return true; });
  test('robin: 3000 numbers above 5040 are each reported, line for line, below the limit', () => { for (let n = 5041; n < 8041; n++) { robin(String(n)); const r = whole(A, 'robin-out', robinReceipt(n, 1, L('pass', 'out.robin', 'above.pass'))); if (r !== true) return r; } return true; });
  test('robin: the suggested-number buttons run the test', () => {
    const buttons = A.raws.filter(e => 'data-robin' in e.attrs);
    for (const b of buttons.filter(x => x.attrs['data-robin'] !== 'random')) {
      const n = Number(b.attrs['data-robin']); A.press(b);
      const r = whole(A, 'robin-out', robinReceipt(n, 1, n > 5040 ? L('pass', 'out.robin', 'above.pass') : L('fail', 'out.robin', 'small.reaches'))); if (r !== true) return r;
    }
    A.press(buttons.find(b => b.attrs['data-robin'] === '720720')); const a = whole(A, 'robin-out', robinReceipt(720720, 1, L('pass', 'out.robin', 'above.pass')));
    A.press(buttons.find(b => b.attrs['data-robin'] === 'random')); const n = Number(A.raw('robin-n').value);
    return both(a, n > 5040 && Number.isInteger(n) || 'the random number is ' + n, has(A, 'robin-out', L('', 'out.robin', 'number', { n: commas(n), factors: ownFactors(n) }), L('pass', 'out.robin', 'above.pass')), noTone(A, 'robin-out', 'fail'));
  });
  test('robin: text that is not a number, and numbers out of range, are refused in words', () => { for (const v of ['abc', '', '2', '1000000000000001', '12.5', '-7']) { robin(v); const r = whole(A, 'robin-out', [L('fail', 'text.rung3', 'err.range')]); if (r !== true) return JSON.stringify(v) + ': ' + r; } return true; });
  test('robin: the page itself tests every number to one million; the receipt is, line for line, the known exceptions and PASS', () => {
    A.press('robin-scan'); const own = ownScan(1);
    return both(whole(A, 'scan-out', scanReceipt(1)), JSON.stringify(own.small) === JSON.stringify(K['robin.exceptions']) && own.above.length === K['robin.count_above'] && own.best[0] === K['robin.max_above'][0] || 'the test\'s own sums differ from the checkers');
  });
  test('primes fence: the receipt under the chart is, line for line, the closest approach the checkers found, and PASS', () =>
    whole(A, 'psi-out', [L('', 'out.psi', 'range', { top: '100,000' }), L('', 'out.psi', 'closest', { pct: (100 * Number(K['psi.max'][1])).toFixed(1), x: commas(K['psi.max'][0] + 1) }), L('pass', 'out.psi', 'pass')]));
  test('primes fence: the words drawn on the chart are lines of the table', () => {
    const want = [L('', 'out.psi', 'chart.limit').text, L('', 'out.psi', 'chart.limit').text, L('', 'out.psi', 'chart.range', { top: '100,000' }).text];
    covered.add('out.psi/chart.limit'); covered.add('out.psi/chart.range');
    return JSON.stringify(A.drawn['psi-chart'] || []) === JSON.stringify(want) ? true : 'drawn: ' + JSON.stringify(A.drawn['psi-chart']);
  });
  const prime = v => { A.type('prime-n', v); A.press('prime-run'); };
  test('prime test: the nine reference numbers print the verdicts the checkers found', () => {
    for (let i = 0; i < SAMPLES.length; i++) {
      prime(SAMPLES[i]); const isPrime = K['miller.samples'][i] === 'prime';
      const r = both(has(A, 'prime-out', L('', 'out.prime', 'number', { n: commas(SAMPLES[i]) })), isPrime ? hasKey(A, 'prime-out', 'pass', 'out.prime', 'prime') : hasKey(A, 'prime-out', 'fail', 'out.prime', 'composite'), noTone(A, 'prime-out', isPrime ? 'fail' : 'pass'), A.lines('prime-out').length === 3 || 'three lines expected');
      if (r !== true) return SAMPLES[i] + ': ' + r;
    }
    return true;
  });
  test('prime test, able to fail: large composites of 20 to 40 digits print NOT PRIME, never PRIME', () => {
    for (const fs of FACTORS) {
      const n = fs.map(BigInt).reduce((a, b) => a * b, 1n); prime(String(n));
      const r = both(String(n).length <= 40 || 'test data too long', has(A, 'prime-out', L('', 'out.prime', 'number', { n: commas(n) })), hasKey(A, 'prime-out', 'fail', 'out.prime', 'composite'), noTone(A, 'prime-out', 'pass'), lacksKey(A, 'prime-out', 'out.prime', 'prime', 'small'));
      if (r !== true) return r;
    }
    return true;
  });
  test('prime test: small numbers print the right sentence', () => {
    const want = { 2: ['pass', 'small'], 3: ['pass', 'small'], 4: ['fail', 'even'], 1000: ['fail', 'even'], 9: ['fail', 'composite'], 91: ['fail', 'composite'], 97: ['pass', 'prime'], 5: ['pass', 'prime'], 7919: ['pass', 'prime'] };
    for (const n of Object.keys(want)) {
      prime(n); const [tone, key] = want[n];
      const r = key === 'small' || key === 'even' ? whole(A, 'prime-out', [L('', 'out.prime', 'number', { n: commas(n) }), L(tone, 'out.prime', key), T3('out.prime')]) : both(hasKey(A, 'prime-out', tone, 'out.prime', key), noTone(A, 'prime-out', tone === 'pass' ? 'fail' : 'pass'));
      if (r !== true) return n + ': ' + r;
    }
    prime('97');
    return has(A, 'prime-out', L('pass', 'out.prime', 'prime', { top: Math.floor(2 * Math.log(97) ** 2) + 1 }));
  });
  test('prime test: bad input is refused in words', () => {
    for (const [v, code] of [['', 'digits'], ['x', 'digits'], ['1'.repeat(41), 'digits'], ['12.5', 'digits'], ['1', 'small'], ['0', 'small']]) { prime(v); const r = whole(A, 'prime-out', [L('fail', 'text.rung3', 'err.' + code)]); if (r !== true) return JSON.stringify(v) + ': ' + r; }
    return true;
  });

  // ---------- answers ----------
  test('answers: the copied text records the answers and which checks passed, and is sent nowhere but the clipboard', () => {
    A.raw('pre-worry-4').checked = true; A.raw('post-surprise-5').checked = true; A.type('q-group', 'reader'); A.type('post-sentence', ' I checked the grid. ');
    const a = A.answers();
    const ok = a.group === 'reader' && a.pre_worry === 4 && a.post_surprise === 5 && a.post_hope === null && a.sentence === 'I checked the grid.' && a.checks_completed.rung1 === true && a.checks_completed.rung2 === true && a.checks_completed.rung3 === true;
    return both(ok || JSON.stringify(a), A.copied.length === 1 && A.copied[0] === A.raw('answers-text').value || 'not copied', whole(A, 'answers-status', [L('', 'text.study', 'copied')]));
  });
}

// =====================================================================================================
// B. nothing counts as completed until its check has passed; quick results; no clipboard
// =====================================================================================================
const FAST = leaf => L('', leaf, 'fast');
const B = start('a fast device with no clipboard', { clock: 0.25, clipboard: 'none', seed: 7 });
if (B) {
  test('answers: before any check has passed, none is recorded as completed; a failed check does not count', () => {
    const a0 = B.answers().checks_completed;
    B.press('jac-break'); B.type('flip-row', '3'); B.type('flip-col', '4'); B.press('had-flip-at'); B.press('had-run'); B.type('robin-n', '5040'); B.press('robin-run'); B.type('robin-n', '100'); B.press('robin-run');
    const a1 = B.answers().checks_completed;
    return both(JSON.stringify(a0) === '{"rung1":false,"rung2":false,"rung3":false}' || 'at the start: ' + JSON.stringify(a0), JSON.stringify(a1) === '{"rung1":false,"rung2":false,"rung3":false}' || 'after failed checks: ' + JSON.stringify(a1),
                whole(B, 'answers-status', [L('', 'text.study', 'select')]));
  });
  test('answers: each check that passes is recorded, one at a time', () => {
    B.press('jac-reset'); const a1 = B.answers().checks_completed;
    B.press('had-reset'); B.press('had-run'); const a2 = B.answers().checks_completed;
    B.type('robin-n', '10080'); B.press('robin-run'); const a3 = B.answers().checks_completed;
    return [a1, a2, a3].map(a => [a.rung1, a.rung2, a.rung3].join()).join(' ') === 'true,false,false true,true,false true,true,true' ? true : JSON.stringify([a1, a2, a3]);
  });
  test('a result that takes under a millisecond says so, in every receipt', () => {
    B.press('jac-run'); B.press('robin-scan'); B.type('prime-n', '3'); B.press('prime-run');
    return both(whole(B, 'jac-out', jacReceipt(FAST('out.jac'))), whole(B, 'had-out', gridReceipt(0, [], FAST('out.grid'))), whole(B, 'robin-out', robinReceipt(10080, 1, L('pass', 'out.robin', 'above.pass'), FAST('out.robin'))),
                whole(B, 'scan-out', scanReceipt(1, FAST('out.scan'))), whole(B, 'prime-out', [L('', 'out.prime', 'number', { n: '3' }), L('pass', 'out.prime', 'small'), FAST('out.prime')]));
  });
}

// =====================================================================================================
// C. the limits tightened: every check of rung 3 must print FAIL, in full
// =====================================================================================================
const C = start('limits tightened', { patch(Core) {
  const robin = Core.robin, scan = Core.robinScan, psi = Core.psiCheck;
  Core.robin = n => robin(n, 0.98); Core.robinScan = M => scan(M, 0.98); Core.psiCheck = M => psi(M, 0.9);
} });
if (C) {
  test('robin, able to fail: with the limit tightened, a number above 5040 that reaches it prints the FAIL receipt, line for line', () => {
    const tight = ownScan(0.98);
    for (const n of [10080, ...tight.above]) { C.type('robin-n', n); C.press('robin-run'); const r = both(whole(C, 'robin-out', robinReceipt(n, 0.98, L('fail', 'out.robin', 'above.fail'))), noTone(C, 'robin-out', 'pass')); if (r !== true) return r; }
    return tight.above.includes(10080) ? true : 'the test is too weak';
  });
  test('robin, able to fail: a failing number does not count as a completed check', () => C.answers().checks_completed.rung3 === false ? true : 'recorded as completed');
  test('robin, able to fail: with the limit tightened, the million-number test prints the FAIL receipt, line for line', () => {
    C.press('robin-scan'); const r = scanReceipt(0.98);
    return both(whole(C, 'scan-out', r), r[6].tone === 'fail' || 'the test is too weak', noTone(C, 'scan-out', 'pass'), C.answers().checks_completed.rung3 === false || 'recorded as completed');
  });
  test('primes fence, able to fail: with the limit tightened, the receipt under the chart is FAIL, line for line', () =>
    both(whole(C, 'psi-out', [L('', 'out.psi', 'range', { top: '100,000' }), L('', 'out.psi', 'closest', { pct: (100 * Number(K['psi.max'][1]) / 0.9).toFixed(1), x: commas(K['psi.max'][0] + 1) }), L('fail', 'out.psi', 'fail')]), noTone(C, 'psi-out', 'pass')));
  test('robin: with the limit tightened, a number that still falls short still passes', () => { C.type('robin-n', '5041'); C.press('robin-run'); return whole(C, 'robin-out', robinReceipt(5041, 0.98, L('pass', 'out.robin', 'above.pass'))); });
}

// =====================================================================================================
// D. the damage chosen in the worst way: recovery must fail, and say so
// =====================================================================================================
let target = null;   // set by each test before it presses the button: [row to push towards, opposite?, how many]
const D = start('worst-case damage', { patch(Core) {
  Core.pickCells = (n, count) => {
    const a = Core.codeword(D_clean, target.from), b = Core.codeword(D_clean, target.to), cells = [];
    for (let c = 0; c < n && cells.length < count; c++) if (((a[c >>> 5] ^ b[c >>> 5]) >>> (c & 31)) & 1) cells.push(c);
    if (cells.length !== count) throw new Error('test: the two rows differ in too few cells');
    return cells;
  };
} });
let D_clean = null;
if (D) {
  D_clean = D.Core.pack(D.Core.buildH(DATA.hadamard));
  const run = (from, to, count) => { target = { from, to }; D.type('code-row', from); D.type('code-dmg', count); D.press('code-run'); };
  const head = (row, count) => [L('', 'out.code', 'gap', { gap: GAP }), L('', 'out.code', 'sent', { row, count, cells: N })];
  test('code, able to fail: 300 damaged cells chosen in the worst way print FAIL and name the wrong row that was found', () => {
    for (const [from, to] of [[412, 5], [0, 1], [667, 300]]) { run(from, to, 300); const r = whole(D, 'code-out', [...head(from, 300), L('', 'out.code', 'nearest', { row: to, away: GAP - 300 }), BLANK, L('fail', 'out.code', 'fail'), L('', 'out.code', 'unsafe', { safe: SAFE })]); if (r !== true) return r; }
    return true;
  });
  test('code, able to fail: pushed towards the opposite of a row, the page names that opposite and prints FAIL', () => {
    run(412, N + 5, 300);
    return whole(D, 'code-out', [...head(412, 300), L('', 'out.code', 'opposite', { row: 5, away: GAP - 300 }), BLANK, L('fail', 'out.code', 'fail'), L('', 'out.code', 'unsafe', { safe: SAFE })]);
  });
  test('code, able to fail: one damaged cell past the guarantee, chosen in the worst way, is a tie and prints FAIL', () => {
    run(412, 5, SAFE + 1);
    return both(has(D, 'code-out', ...head(412, SAFE + 1), L('', 'out.code', 'nearest.tie', { row: 5, away: SAFE + 1 }), L('fail', 'out.code', 'fail'), L('', 'out.code', 'unsafe', { safe: SAFE })), noTone(D, 'code-out', 'pass'));
  });
  test('code, able to fail: a tie is a failure even when the row named first is the row that was sent', () => {
    run(5, 412, SAFE + 1);
    return both(whole(D, 'code-out', [...head(5, SAFE + 1), L('', 'out.code', 'nearest.tie', { row: 5, away: SAFE + 1 }), BLANK, L('fail', 'out.code', 'fail'), L('', 'out.code', 'unsafe', { safe: SAFE })]), noTone(D, 'code-out', 'pass'));
  });
  test('code: at the guarantee itself, even the worst damage is recovered', () => {
    run(412, 5, SAFE);
    return whole(D, 'code-out', [...head(412, SAFE), L('', 'out.code', 'nearest', { row: 412, away: SAFE }), BLANK, L('pass', 'out.code', 'pass'), L('', 'out.code', 'safe', { safe: SAFE })]);
  });
}

// =====================================================================================================
// E. a grid that is wrong as delivered, and results the page must report whatever they are
// =====================================================================================================
const E = start('one cell of the delivered grid changed', { patch(Core) { const build = Core.buildH; Core.buildH = d => { const H = build(d); H[5][7] = -H[5][7]; return H; }; } });
if (E) {
  test('grid, able to fail: a grid delivered with one cell changed prints FAIL and finds the cell, with no flip by the visitor', () => {
    E.press('had-run');
    return both(whole(E, 'had-out', gridReceipt(ONE_FLIP, [L('', 'out.grid', 'located', { row: 5, col: 7 })])), E.answers().checks_completed.rung2 === false || 'recorded as completed');
  });
}
const G = start('a cell of the delivered grid that is neither black nor white', { clipboard: 'reject', patch(Core) {
  const build = Core.buildH; Core.buildH = d => { const H = build(d); H[3][3] = 0; return H; };
  Core.decode = () => ({ index: 668 + 7, distance: 150, tie: true });
  Core.miller = () => { throw new Error('test'); };
  const robin = Core.robin; Core.robin = n => { if (n === 4242) throw new Error('test'); return robin(n); };
} });
if (G) {
  test('grid, able to fail: a cell that is neither black nor white prints "no" for the shape, and FAIL', () => {
    G.press('had-run');
    return both(has(G, 'had-out', L('', 'out.grid', 'shape.no'), L('fail', 'out.grid', 'fail')), lacksKey(G, 'had-out', 'out.grid', 'pass', 'shape.yes'), G.answers().checks_completed.rung2 === false || 'recorded as completed');
  });
  test('code: a tie with the opposite of a row is reported as such, with FAIL', () => {
    G.type('code-row', 7); G.type('code-dmg', 250); G.press('code-run');
    return both(has(G, 'code-out', L('', 'out.code', 'opposite.tie', { row: 7, away: 150 }), L('fail', 'out.code', 'fail')), noTone(G, 'code-out', 'pass'));
  });
  test('an error the page did not expect is reported in words, not swallowed', () => {
    G.type('prime-n', '97'); G.press('prime-run'); G.type('robin-n', '4242'); G.press('robin-run');
    return both(whole(G, 'prime-out', [L('fail', 'text.rung3', 'err.unknown')]), whole(G, 'robin-out', [L('fail', 'text.rung3', 'err.unknown')]));
  });
  test('answers: when the clipboard refuses, the page says how to copy by hand', () => { G.answers(); return whole(G, 'answers-status', [L('', 'text.study', 'select')]); });
}

// =====================================================================================================
// across every start
// =====================================================================================================
test('every printed result carries its verdict as a word', () => {
  if (!A) return 'the page did not start';
  const bad = ['jac-out', 'had-out', 'code-out', 'robin-out', 'scan-out', 'psi-out', 'prime-out'].filter(id => !A.lines(id).some(l => /^(?:[A-Z]+ +)*(PASS|FAIL|PRIME|NOT PRIME|REACHES THE LIMIT|BELOW THE LIMIT|Could not run)/.test(l.text)));
  return bad.length ? 'no verdict word in ' + bad.join(', ') : true;
}, 'A7');
// Run every handler and every queued frame once more with a plain event, so that code no test above
// happened to reach still runs under the tripwires. What it prints is not judged here; errors are ignored.
for (const p of pages) {
  const plain = () => ({ detail: 1, clientX: 1, clientY: 1, deltaY: 1, pointerId: 1, buttons: 1, key: 'Enter', preventDefault() {}, stopPropagation() {} });
  target = { from: 0, to: 1 };
  for (const e of p.raws.slice()) for (const fns of Object.values(e.handlers)) for (const fn of fns) { try { fn(plain()); } catch (err) { /* judged elsewhere */ } }
  for (let round = 0; round < 3; round++) for (const fn of p.frames.splice(0)) { try { fn(16 * (round + 1)); } catch (err) { /* judged elsewhere */ } }
}
const WIRING = /listener|\.on[a-z]+ |setAttribute\(on/;
test('the page code wrote nothing but input values, canvas sizes and lines of its table, in the right tone', () => {
  const all = pages.flatMap(p => p.violations.filter(v => !WIRING.test(v)).map(v => v + ' (' + p.name + ')'));
  return pages.length === 6 && !all.length ? true : (pages.length !== 6 ? 'not every start ran; ' : '') + [...new Set(all)].slice(0, 6).join(' | ');
});
test('every button\'s handler was run by a test that judged what it printed', () => {
  if (!A) return 'the page did not start';
  const idle = A.raws.flatMap(e => (e.handlers.click || []).filter(fn => !A.ran.has(fn)).map(() => e.tag + '#' + (e.id || e.attrs['data-robin'])));
  return idle.length ? 'never run: ' + idle.join(', ') : true;
});
test('while every control was pressed, the page code reached for nothing that sends, stores, navigates or opens a dialog', () => {
  const all = pages.flatMap(p => p.reached);
  return pages.length > 0 && !all.length ? true : 'reached: ' + [...new Set(all)].slice(0, 8).join(', ');
}, 'A4');
test('handlers are attached only to native controls: buttons, inputs, selects, and a canvas only where a slider does the same job', () => {
  const all = pages.flatMap(p => p.violations.filter(v => WIRING.test(v)));
  const props = pages.flatMap(p => p.raws.filter(e => Object.keys(e).some(k => /^on/.test(k))).map(e => e.tag + '#' + e.id));
  return pages.length > 0 && !all.length && !props.length ? true : [...new Set(all.concat(props))].join(', ');
}, 'A7');
test('every line in the page\'s table is printed in some test, with its exact text required', () => {
  const never = [];
  for (const leaf of Object.keys(TABLE)) for (const k of Object.keys(TABLE[leaf])) if (!covered.has(leaf + '/' + k)) never.push(leaf + '/' + k);
  return never.length ? 'never printed under test: ' + never.join(', ') : true;
});

const ok = tests.every(t => t.ok);
process.stdout.write(JSON.stringify({ ok, count: tests.length, tests }, null, 1) + '\n');
process.exitCode = ok ? 0 : 1;   // not process.exit: that can cut the report short when it is piped
