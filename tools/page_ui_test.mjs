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
    'number': ['', /^number  \{n\}/], 'small': ['pass', /^PRIME\.  /], 'prime': ['pass', /^PRIME, if the proof stands\.  .*\{top\}/], 'even': ['fail', /^NOT PRIME\.  .*even/],
    'composite': ['fail', /^NOT PRIME, for certain\.  .*\{witness\}/], 'time': ['', /\{ms\} ms/], 'fast': ['', /less than a millisecond/],
  },
  'text.rung3': { 'err.range': ['fail', /^Could not run\.  /], 'err.digits': ['fail', /^Could not run\.  .*40 digits/], 'err.small': ['fail', /^Could not run\.  .*from 2/], 'err.unknown': ['fail', /^Could not run\.  /] },
  'text.study': { 'copied': ['', /^Copied\. Nothing was sent/], 'select': ['', /Select the text and copy it/] },
  'out.nogl': { 'nogl': ['', /cannot draw this picture/] },
  'out.screen': { 'screen': ['', /^Screen \{k\} of \{n\}$/] },
  'out.try.lights': { 'pass': ['pass', /^PASS  Yes\..*first line gives \{v\} as well/], 'fail': ['fail', /^FAIL  .*first line gives \{got\}, not \{v\}/], 'fail.same': ['fail', /^FAIL  That is the light you were given/], 'unread': ['', /^NOT MARKED  .*could not read/] },
  'out.try.voices': { 'pass': ['pass', /^PASS  Your row differs from each of the other three in exactly two places/], 'fail.first': ['fail', /^FAIL  .*the first row in \{k\} places, not two/], 'fail.second': ['fail', /^FAIL  .*the second row in \{k\} places, not two/], 'fail.third': ['fail', /^FAIL  .*the third row in \{k\} places, not two/], 'unread': ['', /^NOT MARKED  .*four signs, each a plus or a minus/] },
  'out.try.ceiling': { 'pass': ['pass', /^PASS  Yes\. \{v\} whole numbers divide/], 'fail': ['fail', /^FAIL  Not that\..*\{got\}/], 'unread': ['', /^NOT MARKED  .*whole number/] },
  'out.voices': { 'level': ['', /^Every tower: exactly \{level\}\.$/], 'flipped': ['', /^Flipped bead \{bead\} of string \{string\}\. .*from \{lo\} to \{hi\}/], 'uneven': ['', /do not stack level.*from \{lo\} to \{hi\}/] },
  'out.ceiling': { 'placing': ['', /^Working out/], 'placed': ['', /^Drawing \{shown\} of \{all\} numbers\. \{over\} reach the rings\. The last is \{last\}\.$/] },
  'out.send': {
    'noise': ['', /^Noise: \{share\} cells in every hundred/], 'cells': ['', /^Cells spent: \{plain\} sent plainly, \{grid\} sent with the grid/], 'plain': ['', /^Sent plainly: \{wrong\} of \{dots\} dots arrived wrong/],
    'pass': ['pass', /^PASS  sent with the grid: all \{dots\} dots arrived right/], 'fail': ['fail', /^FAIL  sent with the grid: \{wrong\} of \{dots\} dots arrived wrong/],
    'worst': ['', /\{worst\} of its \{cells\} cells flipped/],
  },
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
  const violations = [], listened = [], drawn = {}, gls = {};
  const raws = [], byId = {}, full = { asked: 0, left: 0, on: false }, moves = [];
  class El {
    constructor(tag, attrs) {
      this.tagName = tag.toUpperCase(); this.tag = tag; this.attrs = Object.assign({}, attrs); this.id = attrs.id || '';
      this.value = attrs.value !== undefined ? attrs.value : ''; this._html = ''; this.textContent = ''; this.checked = false;
      this.handlers = {}; this.width = Number(attrs.width || 0); this.height = Number(attrs.height || 0);
      this.clientWidth = 800; this.clientHeight = 400;   // every element is laid out at one size: the stand-in does no layout
      // where the page has moved this box to, and how wide its contents are: a room's words are as many screens as the test says
      this.scrollLeft = 0; this.scrollTop = 0;
      const words = /^([a-z]+)-pages$/.exec(this.id);
      this.scrollWidth = 800 * (words && opts.screens && opts.screens[words[1]] ? opts.screens[words[1]] : 1);
    }
    get innerHTML() { return this._html; }
    getAttribute(n) { return this.attrs[n] === undefined ? null : this.attrs[n]; }
    setAttribute(n, v) { if (!SETTABLE_ATTRS.has(n)) violations.push('setAttribute(' + n + ') on ' + this.tag + '#' + this.id); else this.attrs[n] = String(v); }
    addEventListener(type, fn) {
      const t = this.tag;
      const slider = t === 'canvas' && 'data-piece' in this.attrs && this.id && raws.some(e => e.tag === 'input' && e.attrs.type === 'range' && e.attrs['aria-controls'] === this.id);
      const swipe = t === 'main' && ['pointerdown', 'pointerup', 'pointercancel'].includes(type);   // a swipe on the row of rooms does what the buttons do (third edition, amendment 1)
      const ok = swipe || (t === 'button' && type === 'click') || (t === 'summary' && type === 'click') || (['input', 'select', 'textarea'].includes(t) && (type === 'input' || type === 'change')) || (slider && POINTER.has(type));
      if (!ok || typeof fn !== 'function') violations.push('a "' + type + '" listener on ' + t + '#' + this.id);
      listened.push({ tag: t, id: this.id, type });
      (this.handlers[type] = this.handlers[type] || []).push(fn);
    }
    focus() {} select() {} setPointerCapture() {}
    getElementsByTagName() { return []; }               // the stand-in keeps no tree and does no layout: which controls sit on which screen of words is looked at in a real browser
    requestFullscreen() { if (this.tag !== 'html') violations.push('requestFullscreen on ' + this.tag + '#' + this.id); full.asked++; full.on = true; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 668, height: 668, right: 668, bottom: 668 }; }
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
      if (kind === 'webgl2') {
        // A graphics context that draws nothing and records what it is asked: the programs it is handed, the numbers
        // sent to them, the points uploaded and every draw call. It shows that the page's code runs and what it asks
        // to be drawn. It cannot show what a screen would look like.
        if (opts.nogl) return null;
        const rec = (gls[this.id] = gls[this.id] || { sources: [], uniforms: {}, uploads: [], draws: [] });
        const copy = v => (v && typeof v.length === 'number' ? Array.from(v) : v);
        return new Proxy({}, { get: (target, p) => (typeof p !== 'string' ? undefined
          : /^[A-Z0-9_]+$/.test(p) ? p
          : p === 'canvas' ? this
          : /^get(Shader|Program)Parameter$/.test(p) ? () => true
          : /InfoLog$/.test(p) ? () => ''
          : p === 'shaderSource' ? (shader, text) => { rec.sources.push(String(text)); }
          : p === 'getUniformLocation' ? (program, name) => ({ name })
          : p === 'getAttribLocation' ? () => 0
          : /^uniform/.test(p) ? (loc, ...v) => { if (loc && loc.name) rec.uniforms[loc.name] = /^uniformMatrix/.test(p) ? copy(v[1]) : v.length === 1 ? copy(v[0]) : v; }
          : p === 'bufferData' ? (kindOfBuffer, data) => { rec.uploads.push(data); }
          : p === 'drawArrays' ? (mode, first, count) => { rec.draws.push({ mode, first, count }); }
          : /^create/.test(p) ? () => ({})
          : p === 'getExtension' ? () => null : noop) });
      }
      return null;
    }
  }
  // What the page code may put in a box: figures, the recipe's own characters, and, in the answers box,
  // the answers and nothing else. Words of the script's own are not among them.
  const ANSWER_KEYS = ['page', 'version', 'group', 'pre_first', 'checks_completed', 'tasks_right', 'pre_worry', 'pre_hope', 'pre_overall', 'post_surprise', 'post_worry', 'post_hope', 'post_overall', 'post_agree', 'post_share', 'post_learn', 'post_show', 'sentence', 'why'];
  function boxValueOk(t, v) {
    if (t.id !== 'answers-text') return /^[0-9xyz+\-*^()\/., ]*$/.test(v);
    try {
      const a = JSON.parse(v), groups = raws.filter(e => e.tag === 'option').map(e => e.attrs.value).filter(Boolean);
      const scale = x => x === null || [1, 2, 3, 4, 5].includes(x);
      return Object.keys(a).join() === ANSWER_KEYS.join() && a.page === 'wild-and-exact' && a.version === 6 && typeof a.pre_first === 'boolean' && (a.group === null || groups.includes(a.group))
        && Object.keys(a.checks_completed).join() === 'rung1,rung2,rung3' && Object.values(a.checks_completed).every(x => typeof x === 'boolean')
        && Object.keys(a.tasks_right).join() === 'lights,voices,ceiling' && Object.values(a.tasks_right).every(x => typeof x === 'boolean')
        && ANSWER_KEYS.slice(6, 17).every(k => scale(a[k])) && (a.sentence === null || a.sentence === byId['post-sentence'].value.trim()) && (a.why === null || a.why === byId['post-why'].value.trim());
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
      // setting a part of the page aside from the Tab key hides nothing from the eye; a test below requires that what is in view is never set aside
      if (p === 'inert' && typeof v === 'boolean') { t.inert = v; return true; }
      // a button may be switched off; a test below requires that only "Next page" on the very last screen ever is
      if (p === 'disabled' && typeof v === 'boolean' && tag === 'button') { t.disabled = v; return true; }
      // the only boxes the page may move: the row of rooms and a room's screens of words sideways, a room up and down
      const classes = ((t.attrs && t.attrs.class) || '').split(' ');
      if ((p === 'scrollLeft' && (tag === 'main' || classes.includes('pages'))) || (p === 'scrollTop' && tag === 'section' && classes.includes('room'))) {
        if (Number(v) !== t[p]) moves.push((t.id || tag) + '.' + p + '=' + Number(v));
        t[p] = Number(v); return true;
      }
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
  if (opts.patchEl) raws.forEach(opts.patchEl);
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
    get fullscreenElement() { return full.on ? rootEl : null; },
    exitFullscreen() { full.left++; full.on = false; },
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
  math.random = opts.random || rng(opts.seed || 20260);
  const frames = [];
  const nav = new Proxy({ clipboard }, { get(t, p) { if (typeof p === 'string' && p !== 'clipboard') reached.push('navigator.' + p); return t[p]; }, set(t, p) { reached.push('navigator.' + String(p) + ' = ...'); return true; } });
  const sandbox = { document, performance: { now: () => (clock += step) }, getComputedStyle: () => ({ getPropertyValue: () => '' }), navigator: nav,
                    requestAnimationFrame: fn => frames.push(fn), cancelAnimationFrame: () => {}, matchMedia: () => ({ matches: opts.still === true, addEventListener() {}, removeEventListener() {} }), devicePixelRatio: 1,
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
    Core, raw, raws, violations, listened, drawn, gls, copied, sandbox, reached, frames, full, moves, ran: new Set(),
    pump(n) { for (let i = 0; i < (n || 1); i++) for (const fn of frames.splice(0)) fn(); },                  // let the pictures draw n more frames
    input(id, v) { const el = raw(id); if (v !== undefined) el.value = String(v); (el.handlers.input || []).forEach(fn => { this.ran.add(fn); fn({}); }); },
    fire(id, type, ev) { (raw(id).handlers[type] || []).forEach(fn => fn(Object.assign({ pointerId: 1, clientX: 0, clientY: 0, deltaY: 0, ctrlKey: false, preventDefault() {} }, ev || {}))); },
    press(id, ev) { const el = typeof id === 'string' ? raw(id) : id; if (el.disabled === true) return; (el.handlers.click || []).forEach(fn => { this.ran.add(fn); fn(Object.assign({ detail: 1, clientX: 0, clientY: 0, preventDefault() {} }, ev || {})); }); },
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
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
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
    return scales.length === 11 && !bad.length && !loose ? true : 'wrong: ' + bad.join(', ') + (loose ? '; ' + loose + ' answer buttons outside a group' : '');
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
  const robin = Core.robin, scan = Core.robinScan, psi = Core.psiCheck, field = Core.robinField;
  Core.robin = n => robin(n, 0.98); Core.robinScan = M => scan(M, 0.98); Core.psiCheck = M => psi(M, 0.9); Core.robinField = M => field(M, 0.98);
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
// =====================================================================================================
// W. the pictures, what they are for, and the picture sent through noise
// =====================================================================================================
// The stand-in graphics context draws nothing. These tests show that each picture's code runs unprompted,
// what it asks to be drawn, and that every line printed under a picture is true. They cannot show what
// a picture looks like: that is recorded by eye, with the device named, in docs/04-iterations.md.
const VIEWS = ['lights-view', 'voices-view', 'ceiling-view', 'unread-view'];
const NSEQ = DATA.hadamard.n;
const ownBeads = () => ['a', 'b', 'c', 'd'].map(k => Array.from(DATA.hadamard[k], ch => (ch === '+' ? 1 : -1)));
function ownTowers(seqs) {            // tower heights by the test's own route: overlaps first, then cosines. The page sums waves directly.
  const n = seqs[0].length, T = new Array(n).fill(0);
  for (const s of seqs) for (let shift = 0; shift < n; shift++) { let sum = 0; for (let j = 0; j < n; j++) sum += s[j] * s[(j + shift) % n]; T[shift] += sum; }
  const Q = [];
  for (let w = 0; w < n; w++) { let q = 0; for (let shift = 0; shift < n; shift++) q += T[shift] * Math.cos(2 * Math.PI * shift * w / n); Q.push(q); }
  return Q;
}
const ownRange = seqs => { const Q = ownTowers(seqs).slice(1); return { lo: Math.min(...Q).toFixed(1), hi: Math.max(...Q).toFixed(1) }; };
function towerTops(page) {            // the height each tower was last drawn at, read back from the points handed to the graphics context
  const up = page.gls['voices-view'].uploads.filter(u => u.length % 300 === 0 && u.length > NSEQ * 3 * 300).pop();   // 300 numbers a block; blocks of no height are left out
  if (!up) return null;
  const tops = new Array(NSEQ).fill(0);
  for (let i = 0; i < up.length; i += 10) { const w = ((Math.round(Math.atan2(up[i + 2], up[i]) / (2 * Math.PI) * NSEQ) % NSEQ) + NSEQ) % NSEQ; if (up[i + 1] > tops[w]) tops[w] = up[i + 1]; }
  return tops;
}
const frac = s => { const [a, b] = String(s).split('/'); return Number(a) / Number(b || 1); };
const SENT = { dots: '2,560' };
const CELLS = () => L('', 'out.send', 'cells', { plain: commas(2560 * 5), grid: commas(2560 / 2 * 668) });   // five cells a dot sent plainly; one row of 668 for each pair of dots

if (A) {
  test('pictures: each button under Four Voices is judged: flipping one bead names the bead and gives the true range of the towers; putting it back restores the level line', () => {
    const level = [L('', 'out.voices', 'level', { level: K['had.level'] })];
    let r = whole(A, 'voices-status', level);
    if (r !== true) return 'as the page opens: ' + r;
    for (let round = 0; round < 6; round++) {
      A.press('voices-flip');
      const m = /^Flipped bead (\d+) of string (\d+)\./.exec(A.lines('voices-status')[0].text);
      if (!m) return 'no bead named: ' + A.lines('voices-status')[0].text;
      const seqs = ownBeads(), bead = Number(m[1]), string = Number(m[2]);
      if (!(bead >= 1 && bead <= NSEQ && string >= 1 && string <= 4)) return 'no such bead: ' + m[0];
      seqs[string - 1][bead - 1] *= -1;
      const own = ownRange(seqs);
      r = both(whole(A, 'voices-status', [L('', 'out.voices', 'flipped', { bead, string, lo: own.lo, hi: own.hi })]), Number(own.lo) < K['had.level'] - 1 && Number(own.hi) > K['had.level'] + 1 || 'the test is too weak');
      if (r !== true) return r;
    }
    A.press('voices-back'); r = whole(A, 'voices-status', level); if (r !== true) return 'after putting it back: ' + r;
    A.press('voices-flip'); A.press('voices-again');
    r = hasKey(A, 'voices-status', '', 'out.voices', 'flipped'); if (r !== true) return 'stacking again must not hide a flipped bead: ' + r;
    A.press('voices-back'); A.press('voices-again');
    return whole(A, 'voices-status', level);
  });
  test('pictures: the checkers\' example flip (bead 11 of string 1) gives the range the checkers found', () => {
    const seqs = ownBeads(); seqs[0][10] *= -1; const own = ownRange(seqs);
    return eq([own.lo, own.hi], K['had.flip_example']) ? true : 'own range ' + own.lo + ' to ' + own.hi + ', checkers ' + K['had.flip_example'].join(' to ');
  });
  test('noise: with no noise both copies arrive whole, and the receipt says so line for line', () => {
    A.input('send-noise', 0);
    return whole(A, 'send-out', [L('', 'out.send', 'noise', { share: 0 }), CELLS(), L('', 'out.send', 'plain', { wrong: 0, dots: SENT.dots }), L('pass', 'out.send', 'pass', { dots: SENT.dots }), L('', 'out.send', 'worst', { worst: 0, cells: N })]);
  });
  test('noise: "Send it again" sends again at the noise the slider shows', () => {
    A.type('send-noise', 0); A.press('send-run');
    const r = whole(A, 'send-out', [L('', 'out.send', 'noise', { share: 0 }), CELLS(), L('', 'out.send', 'plain', { wrong: 0, dots: SENT.dots }), L('pass', 'out.send', 'pass', { dots: SENT.dots }), L('', 'out.send', 'worst', { worst: 0, cells: N })]);
    A.type('send-noise', 12); A.press('send-run');
    return both(r, has(A, 'send-out', L('', 'out.send', 'noise', { share: 12 }), L('pass', 'out.send', 'pass', { dots: SENT.dots })), hasKey(A, 'send-out', '', 'out.send', 'plain'), noTone(A, 'send-out', 'fail'));
  });
}

let P_sent = null;
const P = start('the pictures, with time passing', { clock: 500, patch(Core) { const send = Core.sendPicture; Core.sendPicture = (...a) => (P_sent = send(...a)); } });
if (P) {
  const eye = id => JSON.stringify(P.gls[id].uniforms.uEye || P.gls[id].uniforms.uM);
  test('pictures: before its first frame, The Ceiling says it is working', () => whole(P, 'ceiling-status', [L('', 'out.ceiling', 'placing')]), 'W1');
  test('pictures: all four draw by themselves, with nothing pressed', () => {
    P.pump(3);
    const idle = VIEWS.filter(id => !(P.gls[id] && P.gls[id].draws.length >= 1 && P.raw(id).width === 800 && P.raw(id).height === 400));
    return idle.length ? 'did not draw: ' + idle.join(', ') : true;
  }, 'W1');
  test('Three Lights: the drawing program holds the recipe as turned into code from the page\'s own data, and nothing is left unfilled', () => {
    const fs = P.gls['lights-view'].sources.find(s => s.includes('vec3 recipe'));
    if (!fs) return 'no drawing program was handed over';
    const missing = F.filter(line => !fs.includes(P.Core.drawingCode(line)));
    const code = F.map(line => P.Core.drawingCode(line));
    const whole3 = fs.includes('vec3 recipe(vec3 p){ return vec3(' + code.join(', ') + '); }'), first = fs.includes('float first(vec3 p){ return ' + code[0] + '; }');
    return !/RECIPE_/.test(fs) && !missing.length && whole3 && first ? true
      : missing.length ? 'not in the program: ' + missing.join(' ; ') : 'the recipe\'s three lines are not in their places, in order';
  }, 'W2');
  test('Three Lights: at the checkers\' sample points the drawing code gives the checkers\' exact values, and the three lights it draws land on one place', () => {
    const fs = P.gls['lights-view'].sources.find(s => s.includes('vec3 recipe'));
    const f = F.map(line => new Function('p', 'return ' + P.Core.drawingCode(line) + ';'));
    const at = (x, y, z) => f.map(fn => fn({ x, y, z }));
    const m = /vec3 strand\(float x\)\{ return vec3\(x, (-?[0-9.]+) \/ x, ([0-9.]+) \/ \(x \* x\)\); \}/.exec(fs), ax = /d3 = vec3\(0\.0, 0\.0, (-?[0-9.]+) \/ \(x \* x\) \* ZS\)/.exec(fs);
    if (!m || !ax) return 'the program does not place the lights where this test can read it';
    const [a, b, c] = [Number(m[1]), Number(m[2]), Number(ax[1])];
    let worst = 0;
    const xs = [1 / 2, 2, 3, -5 / 3];
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i], want = K['jac.strand_samples'][i].map(frac);
      for (const got of [at(x, a / x, b / (x * x)), at(-x, -a / x, b / (x * x)), at(0, 0, c / (x * x))]) for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(got[k] - want[k]));
    }
    return a === -1.5 && b === 6.5 && c === -0.25 && worst < 1e-9 ? true : 'lights at (x, ' + a + '/x, ' + b + '/x^2) and (0, 0, ' + c + '/x^2); worst gap from the checkers\' values ' + worst;
  }, 'W2');
  test('Three Lights, able to fail: drawing code made from a changed recipe does not give the checkers\' values', () => {
    const f = [F[0].replace('(4+3*x*y)', '(5+3*x*y)'), F[1], F[2]].map(line => new Function('p', 'return ' + P.Core.drawingCode(line) + ';'));
    const got = f.map(fn => fn({ x: 2, y: -0.75, z: 1.625 })), want = K['jac.strand_samples'][1].map(frac);
    return Math.abs(got[0] - want[0]) > 1e-3 ? true : 'the changed recipe gave the same value';
  }, 'W2');
  test('Four Voices: once stacked, the 165 towers are drawn at one height, the still one at 4 parts in 668, and the level line is drawn', () => {
    P.pump(40);
    const tops = towerTops(P);
    if (!tops) return 'no towers were handed over';
    const rest = tops.slice(1), spread = Math.max(...rest) - Math.min(...rest);
    const line = P.gls['voices-view'].draws.some(d => d.mode === 'LINES');
    return both(spread < 1e-4 && Math.abs(rest[0] - 1) < 1e-4 || 'towers differ by ' + spread, Math.abs(tops[0] - K['had.level_zero'] / K['had.level']) < 1e-4 || 'still tower at ' + tops[0], line || 'no level line',
                whole(P, 'voices-status', [L('', 'out.voices', 'level', { level: K['had.level'] })]));
  }, 'W2');
  test('Four Voices, able to fail: after one bead is flipped the drawn towers are no longer level, and after it is put back they are', () => {
    P.press('voices-flip'); P.pump(80);
    const rest = towerTops(P).slice(1), spread = Math.max(...rest) - Math.min(...rest);
    P.press('voices-back'); P.pump(80);
    const again = towerTops(P).slice(1), level = Math.max(...again) - Math.min(...again);
    return spread > 0.05 && level < 1e-3 ? true : 'spread after the flip ' + spread + ', after putting back ' + level;
  }, 'A5');
  test('The Ceiling: the line under it is the test\'s own count, and it draws as many lights as it says', () => {
    const own = ownScan(1), points = P.gls['ceiling-view'].draws.filter(d => d.mode === 'POINTS').pop();
    const up = P.gls['ceiling-view'].uploads.find(u => u.length === 4 * (TOP - 2));
    if (!points || !up) return 'no lights were handed over';
    let above = 0, farthest = 0;
    for (let i = 0; i < up.length; i += 4) if (up[i + 1] >= 1) { above++; farthest = Math.max(farthest, Math.hypot(up[i], up[i + 2])); }
    const ring = 0.06 + 1.6 * Math.sqrt(5040 / TOP);
    return both(eq(own.small, K['robin.exceptions']) && own.above.length === 0 || 'the test\'s own count disagrees with the checkers',
                whole(P, 'ceiling-status', [L('', 'out.ceiling', 'placed', { shown: commas(TOP - 2), all: commas(TOP - 2), over: own.small.length, last: own.small[own.small.length - 1] })]),
                points.count === TOP - 2 || 'drew ' + points.count, above === own.small.length || above + ' lights at or above the rings',
                farthest <= ring + 1e-6 || 'a light past the first ring reaches the rings');
  }, 'W2');
  test('pictures: a slider and a drag each move the view of every piece', () => {
    const stuck = [];
    for (const name of ['lights', 'voices', 'ceiling']) {
      const id = name + '-view'; let before = eye(id);
      P.input(name + '-turn', 137); P.pump(1); if (eye(id) === before) stuck.push(name + ' slider'); before = eye(id);
      P.fire(id, 'pointerdown', { clientX: 10, clientY: 10 }); P.fire(id, 'pointermove', { clientX: 90, clientY: 40 }); P.fire(id, 'pointerup'); P.pump(1);
      if (eye(id) === before) stuck.push(name + ' drag');
    }
    return stuck.length ? 'did not move: ' + stuck.join(', ') : true;
  }, 'W3');
  test('pictures: the closing image rises by itself and listens to nothing', () => {
    const e0 = JSON.stringify(P.gls['unread-view'].uniforms.uEye), n0 = P.gls['unread-view'].draws.length; P.pump(5);
    const e1 = JSON.stringify(P.gls['unread-view'].uniforms.uEye), n1 = P.gls['unread-view'].draws.length;
    const hears = P.listened.filter(l => l.id === 'unread-view').length;
    return e1 !== e0 && n1 === n0 + 5 && hears === 0 ? true : 'eye ' + e0 + ' then ' + e1 + '; listeners ' + hears;
  }, 'W3');
  test('noise: as the page opens, the receipt is what was sent and what arrived, and the grid copy is whole though rows took more damage than the guarantee covers', () => {
    const dots = P.Core.testPicture(64, 40);
    let wrongPlain = 0, wrongCoded = 0;
    for (let i = 0; i < dots.length; i++) { if (P_sent.plain[i] !== dots[i]) wrongPlain++; if (P_sent.coded[i] !== dots[i]) wrongCoded++; }
    return both(dots.length === 2560 || 'picture size', wrongCoded === 0 && wrongPlain > 1000 && P_sent.worst > SAFE || 'the test is too weak: ' + wrongPlain + ' plain, ' + wrongCoded + ' with the grid, worst row ' + P_sent.worst,
                whole(P, 'send-out', [L('', 'out.send', 'noise', { share: 30 }), CELLS(), L('', 'out.send', 'plain', { wrong: commas(wrongPlain), dots: SENT.dots }), L('pass', 'out.send', 'pass', { dots: SENT.dots }), L('', 'out.send', 'worst', { worst: P_sent.worst, cells: N })]));
  });
  test('noise, able to fail: at the top of the slider the grid copy arrives damaged, and the receipt says FAIL with the true count', () => {
    P.input('send-noise', 50);
    const dots = P.Core.testPicture(64, 40); let wrongPlain = 0, wrongCoded = 0;
    for (let i = 0; i < dots.length; i++) { if (P_sent.plain[i] !== dots[i]) wrongPlain++; if (P_sent.coded[i] !== dots[i]) wrongCoded++; }
    return both(wrongCoded > 0 || 'the test is too weak',
                whole(P, 'send-out', [L('', 'out.send', 'noise', { share: 50 }), CELLS(), L('', 'out.send', 'plain', { wrong: commas(wrongPlain), dots: SENT.dots }), L('fail', 'out.send', 'fail', { wrong: commas(wrongCoded), dots: SENT.dots }), L('', 'out.send', 'worst', { worst: P_sent.worst, cells: N })]),
                noTone(P, 'send-out', 'pass'));
  });
}

const Q = start('a visitor who asked for less motion', { still: true, clock: 500 });
if (Q) {
  test('pictures, reduced motion: each draws once, holds still, and draws again only when touched', () => {
    Q.pump(3);
    const first = VIEWS.map(id => Q.gls[id].draws.length);
    Q.pump(5);
    const held = VIEWS.map(id => Q.gls[id].draws.length);
    Q.input('lights-turn', 120); Q.pump(2);
    const after = VIEWS.map(id => Q.gls[id].draws.length);
    return first.every(n => n >= 1) && eq(first, held) && after[0] > held[0] && eq(after.slice(1), held.slice(1)) && Q.gls['lights-view'].uniforms.uMorph === 1
      ? true : 'draw calls ' + first.join(',') + ' then ' + held.join(',') + ' then ' + after.join(',') + '; unfolded ' + Q.gls['lights-view'].uniforms.uMorph;
  }, 'W3');
}

const R = start('a device that cannot draw', { nogl: true });
if (R) {
  test('pictures, no graphics: each picture is replaced by a plain line, Four Voices still gives its level and still flips, and the checks still run', () => {
    const nogl = L('', 'out.nogl', 'nogl');
    let r = both(whole(R, 'lights-status', [nogl]), whole(R, 'ceiling-status', [nogl]), whole(R, 'unread-status', [nogl]), whole(R, 'voices-status', [nogl, L('', 'out.voices', 'level', { level: K['had.level'] })]));
    if (r !== true) return r;
    R.press('voices-flip');
    r = both(has(R, 'voices-status', nogl), hasKey(R, 'voices-status', '', 'out.voices', 'flipped'));
    R.press('jac-run');
    return both(r, has(R, 'jac-out', L('pass', 'out.jac', 'pass')), has(R, 'send-out', L('pass', 'out.send', 'pass', { dots: SENT.dots })));
  }, 'W3');
}

const S = start('noise that flips every cell', { random: () => 0 });
if (S) {
  test('noise, able to fail: when every cell is flipped on the way, both copies arrive wholly wrong and the receipt is FAIL, line for line', () =>
    both(whole(S, 'send-out', [L('', 'out.send', 'noise', { share: 30 }), CELLS(), L('', 'out.send', 'plain', { wrong: SENT.dots, dots: SENT.dots }), L('fail', 'out.send', 'fail', { wrong: SENT.dots, dots: SENT.dots }), L('', 'out.send', 'worst', { worst: N, cells: N })]),
         noTone(S, 'send-out', 'pass')));
}

const T = start('one bead of the delivered strings changed', { patch(Core) { const beads = Core.beads; let call = 0; Core.beads = text => { const out = beads(text); if (call++ === 0) out[10] = -out[10]; return out; }; } });
if (T) {
  test('Four Voices, able to fail: delivered with one bead changed, the page says the strings do not stack level and gives the range the checkers found', () =>
    both(whole(T, 'voices-status', [L('', 'out.voices', 'uneven', { lo: K['had.flip_example'][0], hi: K['had.flip_example'][1] })]), lacksKey(T, 'voices-status', 'out.voices', 'level')));
}

const U = start('a device too slow to draw every light', { clock: 100 });
if (U) {
  test('The Ceiling, on a slow device: fewer lights are drawn, and the line says how many', () => {
    U.pump(60);
    const points = U.gls['ceiling-view'].draws.filter(d => d.mode === 'POINTS').pop(), own = ownScan(1);
    return both(points && points.count < TOP - 2 && points.count > own.small.length || 'drew ' + (points && points.count),
                whole(U, 'ceiling-status', [L('', 'out.ceiling', 'placed', { shown: commas(points.count), all: commas(TOP - 2), over: own.small.length, last: 5040 })]));
  }, 'W3');
}

if (C) {
  test('The Ceiling, able to fail: with the limit tightened, the line counts numbers past 5040 among those that reach the rings', () => {
    C.pump(2);
    const tight = ownScan(0.98);
    return both(tight.above.length > 0 || 'the test is too weak',
                whole(C, 'ceiling-status', [L('', 'out.ceiling', 'placed', { shown: commas(TOP - 2), all: commas(TOP - 2), over: tight.small.length + tight.above.length, last: tight.above[tight.above.length - 1] })]));
  });
}

test('every printed result carries its verdict as a word', () => {
  if (!A) return 'the page did not start';
  const bad = ['jac-out', 'had-out', 'code-out', 'robin-out', 'scan-out', 'psi-out', 'prime-out', 'send-out'].filter(id => !A.lines(id).some(l => /^(?:[A-Z]+ +)*(PASS|FAIL|PRIME|NOT PRIME|REACHES THE LIMIT|BELOW THE LIMIT|Could not run)/.test(l.text)));
  return bad.length ? 'no verdict word in ' + bad.join(', ') : true;
}, 'A7');
// ---------- the gallery (third edition): rooms, screens, and nothing that moves by itself ----------
const ROOMS = [['lights', 'piece-lights', true], ['voices', 'piece-voices', true], ['ceiling', 'piece-ceiling', true], ['unread', 'piece-unread', true], ['limits', 'limits', false], ['after', 'after-section', false]];
const hall = G => G.raws.find(e => e.tag === 'main');
const where = G => ({ room: hall(G).scrollLeft / 800, down: ROOMS.map(r => G.raw(r[1]).scrollTop / 400), page: ROOMS.map(r => G.raw(r[0] + '-pages').scrollLeft / 800) });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const counter = (G, name, k, n) => whole(G, name + '-count', [L('', 'out.screen', 'screen', { k, n })]);

test('the page opens on the first room, on its picture, and nothing moves until a button is pressed', () => {
  const G = boot({ screens: { lights: 3, voices: 4, ceiling: 6, unread: 2, limits: 3, after: 2 } });
  const start = where(G);
  if (!same(start, { room: 0, down: [0, 0, 0, 0, 0, 0], page: [0, 0, 0, 0, 0, 0] })) return 'it opened at ' + JSON.stringify(start);
  G.moves.length = 0;
  G.pump(400);
  return G.moves.length === 0 && same(where(G), start) || 'the page moved by itself: ' + G.moves.slice(0, 3).join(', ');
}, 'G2');

test('“Next”, pressed and nothing else, walks the same path at the width of a phone, a laptop and a wall', () => {
  const plan = { lights: 3, voices: 4, ceiling: 6, unread: 2, limits: 3, after: 2 };
  for (const W of [320, 390, 780, 1416, 1920, 3840]) {
    const G = boot({ patchEl: el => { el.clientWidth = W; const m = /^([a-z]+)-pages$/.exec(el.id || ''); if (m) el.scrollWidth = W * plan[m[1]]; } });
    const at = () => hall(G).scrollLeft / W + ':' + ROOMS.map(r => G.raw(r[0] + '-pages').scrollLeft / W).join('');
    const seen = [at()];
    for (const id of ['lights-go', 'voices-go', 'ceiling-go', 'unread-go', 'limits-next', 'limits-next', 'limits-next', 'after-next']) { G.press(id); G.pump(20); seen.push(at()); }
    const want = ['0:000000', '1:000000', '2:000000', '3:000000', '4:000000', '4:000010', '4:000020', '5:000020', '5:000021'];
    if (!same(seen, want)) return 'at a width of ' + W + ' the path was ' + seen.join(' ');
  }
  return true;
}, 'G2');

test('"Next page" is switched off on the very last screen, where there is no next page; no other button is ever switched off', () => {
  const G = boot({ screens: { lights: 3, voices: 4, ceiling: 6, unread: 2, limits: 3, after: 3 } });
  const off = () => G.raws.filter(e => e.tag === 'button' && e.disabled === true).map(e => e.id).join(' ');
  const path = ['lights-deeper', 'lights-next', 'lights-next', 'lights-ahead', 'voices-go', 'ceiling-deeper', 'ceiling-top', 'ceiling-go', 'unread-go', 'limits-next', 'limits-next', 'limits-next', 'after-next'];
  if (off()) return 'as the page opened: ' + off();
  for (const id of path) { G.press(id); G.pump(20); if (off()) return 'after ' + id + ': ' + off(); }
  G.press('after-next'); G.pump(20);
  if (off() !== 'after-next') return 'on the last screen, switched off: ' + (off() || 'nothing');
  const there = JSON.stringify(where(G));
  G.press('after-next'); G.pump(20);
  if (JSON.stringify(where(G)) !== there) return 'a press of the switched-off button moved the page';
  G.press('after-prev'); G.pump(20);
  if (off()) return 'one screen back, still switched off: ' + off();
  G.press('after-next'); G.pump(20); G.press('after-again'); G.pump(20);
  if (off()) return 'after "Start again", still switched off: ' + off();
  return true;
}, 'G2');

test('the Tab key is kept to where the visitor is: other rooms are set aside, and so is the half of this room that is out of view; what is in view never is', () => {
  const G = boot({ screens: { lights: 3, voices: 4, ceiling: 6, unread: 2, limits: 3, after: 2 } });
  const state = () => {
    const w = where(G), bad = [];
    ROOMS.forEach((r, i) => {
      const room = G.raw(r[1]), stage = i < 4 ? G.raw(r[0] + '-stage') : null, reader = G.raw(r[0] + '-reader'), deep = i >= 4 || w.down[i] > 0;
      if (room.inert !== (i !== w.room)) bad.push(r[0] + ' room ' + room.inert);
      if (i === w.room && stage && stage.inert !== deep) bad.push(r[0] + ' picture ' + stage.inert);
      if (i === w.room && reader.inert !== !deep) bad.push(r[0] + ' words ' + reader.inert);
    });
    return bad;
  };
  let bad = state();
  if (bad.length) return 'as the page opened: ' + bad.join(', ');
  for (const id of ['lights-deeper', 'lights-next', 'lights-top', 'lights-go', 'voices-deeper', 'voices-ahead', 'ceiling-before', 'voices-go', 'ceiling-go', 'unread-go', 'limits-next', 'limits-prev', 'limits-next', 'limits-next', 'limits-next', 'after-next', 'after-again']) {
    G.press(id); G.pump(20); bad = state();
    if (bad.length) return 'after ' + id + ': ' + bad.join(', ');
  }
  return true;
}, 'G2');

test('left alone for a long time in any room, on its picture or in its words, the page does not move', () => {
  const G = boot({ screens: { lights: 3, voices: 4, ceiling: 6, unread: 2, limits: 3, after: 2 } });
  const rest = [[], ['lights-deeper'], ['lights-top', 'lights-go'], ['voices-go', 'ceiling-go', 'unread-go'], ['limits-next'], ['limits-next', 'limits-next']];
  for (const presses of rest) {
    presses.forEach(id => { G.press(id); G.pump(20); });
    const before = JSON.stringify(where(G));
    G.moves.length = 0;
    G.pump(40000);                                        // eleven minutes of frames at sixty a second
    if (G.moves.length || JSON.stringify(where(G)) !== before) return 'after ' + (presses.join(', ') || 'opening') + ' the page moved by itself: ' + G.moves.slice(0, 3).join(', ');
  }
  return true;
}, 'G8');

test('“Next”, pressed and nothing else, meets every room in order and every screen of the two rooms of words; “Start again” returns to the first', () => {
  const G = boot({ screens: { lights: 3, voices: 4, ceiling: 6, unread: 2, limits: 3, after: 2 } });
  const seen = [];
  const note = () => { const w = where(G); seen.push(w.room + ':' + (w.room >= 4 ? w.page[w.room] : 'picture')); };
  note();
  for (const id of ['lights-go', 'voices-go', 'ceiling-go', 'unread-go', 'limits-next', 'limits-next', 'limits-next', 'after-next']) { G.press(id); G.pump(20); note(); }
  const want = ['0:picture', '1:picture', '2:picture', '3:picture', '4:0', '4:1', '4:2', '5:0', '5:1'];
  if (!same(seen, want)) return 'the path was ' + seen.join(' ') + ', expected ' + want.join(' ');
  let r = both(counter(G, 'limits', 3, 3), counter(G, 'after', 2, 2));
  if (r !== true) return r;
  G.press('after-next'); G.pump(20);
  if (where(G).room !== 5 || where(G).page[5] !== 1) return 'pressing on at the last screen moved somewhere';
  G.press('after-again'); G.pump(20);
  return same(where(G), { room: 0, down: [0, 0, 0, 0, 0, 0], page: [0, 0, 0, 0, 0, 0] }) || 'Start again left the page at ' + JSON.stringify(where(G));
}, 'G2');

test('“Back” undoes “Next”, room by room and screen by screen', () => {
  const G = boot({ screens: { limits: 2, after: 2 } });
  for (const id of ['lights-go', 'voices-go', 'ceiling-go', 'unread-go', 'limits-next', 'limits-next', 'after-next']) G.press(id);
  const seen = [];
  for (const id of ['after-prev', 'after-prev', 'limits-prev', 'limits-prev', 'unread-before', 'ceiling-before', 'voices-before']) { G.press(id); G.pump(20); const w = where(G); seen.push(w.room + ':' + w.page[w.room]); }
  return same(seen, ['5:0', '4:1', '4:0', '3:0', '2:0', '1:0', '0:0']) || 'the way back was ' + seen.join(' ');
}, 'G2');

test('“Go deeper” shows a room’s first screen of words; its pages turn one at a time; the last one returns to the picture; “Next” from the words goes to the next room’s picture', () => {
  const G = boot({ screens: { lights: 3, voices: 2 } });
  G.press('lights-deeper'); G.pump(20);
  let w = where(G);
  if (w.room !== 0 || w.down[0] !== 1 || w.page[0] !== 0) return 'Go deeper went to ' + JSON.stringify(w);
  let r = counter(G, 'lights', 1, 3); if (r !== true) return r;
  G.press('lights-next'); G.pump(20); r = counter(G, 'lights', 2, 3); if (r !== true) return r;
  G.press('lights-prev'); G.pump(20); r = counter(G, 'lights', 1, 3); if (r !== true) return r;
  G.press('lights-next'); G.press('lights-next'); G.pump(20);
  w = where(G); if (w.down[0] !== 1 || w.page[0] !== 2) return 'two presses of Next page reached ' + JSON.stringify(w);
  G.press('lights-next'); G.pump(20);
  w = where(G); if (w.down[0] !== 0 || w.room !== 0) return 'Next page on the last screen did not return to the picture';
  G.press('lights-deeper'); G.press('lights-top'); G.pump(20);
  if (where(G).down[0] !== 0) return 'Back to the picture did not return';
  G.press('lights-deeper'); G.press('lights-prev'); G.pump(20);
  if (where(G).down[0] !== 0) return 'Page back on the first screen did not return to the picture';
  G.press('lights-deeper'); G.press('lights-ahead'); G.pump(20);
  w = where(G);
  return w.room === 1 && w.down[1] === 0 || 'Next, from the words, reached ' + JSON.stringify(w);
}, 'G4');

test('a room’s words are as many screens as they need, and a narrow screen gets more of them', () => {
  const G = boot({ screens: { ceiling: 5 } });
  G.press('ceiling-deeper'); G.pump(20);
  let r = counter(G, 'ceiling', 1, 5); if (r !== true) return r;
  // a wide screen shows two columns to a screen: five columns are three screens, and the last is padded out
  const W = boot({ screens: { ceiling: 5 }, patchEl: el => { if (el.id === 'ceiling-pages') { el.clientWidth = 1600; el.scrollWidth = 4000; } } });
  W.press('ceiling-deeper'); W.pump(20);
  r = counter(W, 'ceiling', 1, 3); if (r !== true) return r;
  return W.raw('ceiling-pad').attrs['data-state'] === 'pad' || 'an odd number of columns was not padded out to a whole screen';
}, 'G1');

test('if something pulls a room out of line, the page squares it up to the nearest screen and moves nothing else', () => {
  const G = boot({ screens: { limits: 3 } });
  hall(G).scrollLeft = 1700;                 // what a browser does when the Tab key reaches a control in another room
  G.pump(40);
  const w = where(G);
  return w.room === 2 && same(w.down, [0, 0, 0, 0, 0, 0]) || 'left at ' + JSON.stringify(w);
}, 'G2');

test('“Full screen” asks the browser for the full screen, and pressed again gives it back', () => {
  const G = boot();
  G.press('lights-full');
  if (G.full.asked !== 1 || G.full.left !== 0) return 'the first press asked ' + G.full.asked + ' times';
  G.press('voices-full');
  if (G.full.left !== 1) return 'the second press did not leave the full screen';
  for (const id of ['ceiling-full', 'unread-full']) G.press(id);
  return G.full.asked === 2 && G.full.left === 2 || 'asked ' + G.full.asked + ', left ' + G.full.left;
}, 'G8');

test('on the page as published, every button that moves between rooms and screens lands where it should', () => {
  if (!A) return 'the page did not start';
  const steps = [];
  const pic = ['lights', 'voices', 'ceiling', 'unread'];
  pic.forEach((n, i) => {
    steps.push([n + '-full', i, 0], [n + '-deeper', i, 1], [n + '-next', i, 0], [n + '-deeper', i, 1], [n + '-prev', i, 0], [n + '-deeper', i, 1], [n + '-top', i, 0]);
    if (i < 3) steps.push([n + '-go', i + 1, 0], [pic[i + 1] + '-before', i, 0], [n + '-deeper', i, 1], [n + '-ahead', i + 1, 0]);
  });
  steps.push(['unread-go', 4, 0], ['limits-next', 5, 0], ['after-prev', 4, 0], ['limits-prev', 3, 0], ['unread-deeper', 3, 1], ['unread-ahead', 4, 0], ['limits-next', 5, 0]);
  const walk = list => {
    for (const [id, room, down] of list) {
      A.press(id); A.pump(2);
      const w = where(A);
      if (w.room !== room || w.down[Math.min(room, 3)] !== (room < 4 ? down : 0)) return id + ' led to room ' + (w.room + 1) + (w.down[Math.min(w.room, 3)] ? ', on its words' : '') + '; expected room ' + (room + 1) + (down ? ', on its words' : '');
    }
    return true;
  };
  let led = walk(steps);
  if (led !== true) return led;
  // As laid out here the last room's words are one screen, so its "Next page" is switched off. Give them a second screen
  // for a moment, so that the button has a page to turn to and its handler runs; then take the screen away again.
  const words = A.raw('after-pages');
  if (A.raw('after-next').disabled !== true) return 'with one screen of words in the last room, "Next page" there was not switched off';
  words.scrollWidth = 1600; A.pump(20);
  if (A.raw('after-next').disabled !== false) return 'with a second screen of words in the last room, "Next page" there stayed switched off';
  led = walk([['after-next', 5, 0]]);
  if (led !== true) return led;
  if (words.scrollLeft !== 800 || A.raw('after-next').disabled !== true) return '"Next page" in the last room did not turn to the second screen and switch itself off there';
  led = walk([['after-again', 0, 0]]);
  words.scrollWidth = 800; A.pump(20);
  if (led !== true) return led;
  const r = both(...ROOMS.map(r => counter(A, r[0], 1, 1)));
  return r !== true ? r : A.full.asked === 2 && A.full.left === 2 || 'Full screen was asked for ' + A.full.asked + ' times and left ' + A.full.left;
}, 'G2');

test('“Start again”, pressed in any room after the first, at any depth, returns to the first picture with every room back at its picture', () => {
  const walk = { voices: ['lights-go'], ceiling: ['lights-go', 'voices-go'], unread: ['lights-go', 'voices-go', 'ceiling-go'], limits: ['lights-go', 'voices-go', 'ceiling-go', 'unread-go', 'limits-next'] };
  for (const [name, path] of Object.entries(walk)) {
    const G = boot();
    G.press('lights-deeper'); G.pump(20); G.press('lights-next'); G.pump(20); G.press('lights-top'); G.pump(20);      // leave a room deep and turned, to see it put back
    G.press('lights-deeper'); G.pump(20); G.press('lights-ahead'); G.pump(20);
    for (const id of path.slice(1)) { G.press(id); G.pump(20); }
    const before = where(G);
    if (before.room !== path.length) return name + ': the walk ended in room ' + before.room;
    G.press(name + '-start'); G.pump(20);
    const w = where(G);
    if (w.room !== 0 || !same(w.down, [0, 0, 0, 0, 0, 0]) || w.page[0] !== 0) return name + ': left at ' + JSON.stringify(w);
  }
  return true;
}, 'G8');

if (A) {
  test('answers: a task counts as right only once the page has marked it PASS, and a wrong answer never counts', () => {
    const T = boot(), tried = (name, v) => { if (name === 'lights') { T.type('try-lights-y', v[0]); T.type('try-lights-z', v[1]); } else T.type('try-' + name + '-in', v); T.press('try-' + name + '-run'); return T.answers().tasks_right; };
    if (!same(Object.values(T.answers().tasks_right), [false, false, false])) return 'a task counted before it was tried';
    for (const [name, wrong] of [['lights', ['1/2', '1/4']], ['voices', '++++'], ['ceiling', '15']]) { const r = tried(name, wrong); if (r[name] !== false) return name + ': a wrong answer counted'; }
    const steps = [['ceiling', '16', [false, false, true]], ['lights', ['1/2', '-5/4'], [true, false, true]], ['voices', '+--+', [true, true, true]], ['voices', '++++', [true, true, true]]];
    for (const [name, v, want] of steps) { const r = tried(name, v); if (!same([r.lights, r.voices, r.ceiling], want)) return name + ' ' + v + ': ' + JSON.stringify(r); }
    return true;
  }, 'C');
  test('answers: the first questions count as first only if all three were answered before any room was left', () => {
    const answer = T => ['pre-worry-2', 'pre-hope-4', 'pre-overall-3'].forEach(id => { T.raw(id).checked = true; });
    const T = boot(); answer(T); T.press('after-again');
    if (T.answers().pre_first !== true) return 'answered first, then “Start again”: not counted as first';
    const U = boot(); U.press('lights-go'); answer(U);
    if (U.answers().pre_first !== false) return 'answered after leaving room one: counted as first';
    const V = boot(); V.raw('pre-worry-2').checked = true; V.press('after-again'); answer(V);
    if (V.answers().pre_first !== false) return 'one of three answered before leaving: counted as first';
    return boot().answers().pre_first === false || 'nothing answered: counted as first';
  }, 'C');
  test('answers: the two questions for young visitors and for galleries, and why it matters, are recorded as given', () => {
    const T = boot();
    T.type('q-group', 'young-12-16'); T.raw('post-learn-5').checked = true; T.raw('post-show-2').checked = true; T.type('post-why', '  Because you can check it.  ');
    const a = T.answers();
    return a.group === 'young-12-16' && a.post_learn === 5 && a.post_show === 2 && a.post_share === null && a.why === 'Because you can check it.' && a.sentence === null || JSON.stringify(a);
  }, 'W7');
}

// ---------- try it yourself (G6): the test works each answer out its own way; the page must agree, and must fail every other answer ----------
if (A) {
  const tried = (name, v) => { A.type('try-' + name + '-in', v); A.press('try-' + name + '-run'); return 'try-' + name + '-out'; };
  const lights = (y, z) => { A.type('try-lights-y', y); A.type('try-lights-z', z); A.press('try-lights-run'); return 'try-lights-out'; };
  // fractions, kept exact, written here apart from the page's own
  const F = (n, d = 1n) => { if (d < 0n) { n = -n; d = -d; } let a = n < 0n ? -n : n, b = d; while (b) [a, b] = [b, a % b]; return [n / a, d / a]; };
  const fstr = ([n, d]) => d === 1n ? String(n) : n + '/' + d;
  const add = (x, y) => F(x[0] * y[1] + y[0] * x[1], x[1] * y[1]), mul = (x, y) => F(x[0] * y[0], x[1] * y[1]);
  const firstLine = (x, y, z) => { const xy = mul(x, y), a = add(F(1n), xy); return add(mul(mul(mul(a, a), a), z), mul(mul(mul(y, y), a), add(F(4n), mul(F(3n), xy)))); };
  test('Try it yourself, room one: over hundreds of typed inputs the page passes exactly those that the first line sends to -1/4, and says what each of the others gives', () => {
    const ys = new Map(), zs = new Map();
    for (let p = -4n; p <= 4n; p++) for (let q = 1n; q <= 3n; q++) ys.set(fstr(F(p, q)), F(p, q));
    for (let p = -9n; p <= 9n; p++) for (const q of [1n, 2n, 4n]) zs.set(fstr(F(p, q)), F(p, q));
    const light = firstLine(F(0n), F(0n), F(-1n, 4n));
    if (fstr(light) !== '-1/4') return 'the test’s own sum for the light gave ' + fstr(light);
    let passed = 0, pressed = 0;
    for (const [ys_, y] of ys) {
      const right = add(F(-1n, 4n), mul(F(-4n), mul(y, y)));                 // with x = 0 the line is z + 4y^2
      const tryZ = new Map(zs); for (const z of [right, add(right, F(1n, 4n)), F(-right[0], right[1]), add(right, F(1n))]) tryZ.set(fstr(z), z);
      for (const [zs_, z] of tryZ) {
        const own = firstLine(F(0n), y, z), ok = fstr(own) === '-1/4';
        const want = y[0] === 0n ? [L('fail', 'out.try.lights', 'fail.same')] : ok ? [L('pass', 'out.try.lights', 'pass', { v: '-1/4' })] : [L('fail', 'out.try.lights', 'fail', { got: fstr(own), v: '-1/4' })];
        const r = whole(A, lights(ys_, zs_), want);
        if (r !== true) return 'y = ' + ys_ + ', z = ' + zs_ + ': ' + r;
        pressed++; if (ok && y[0] !== 0n) passed++;
      }
    }
    return passed === ys.size - 1 && pressed > 700 || passed + ' of ' + pressed + ' inputs passed, with ' + ys.size + ' values of y';
  }, 'G6');
  test('Try it yourself, room one: a right answer typed in the ways people type is marked right, and what cannot be read is not marked wrong', () => {
    const ways = [['1/2', '-5/4'], [' 1 / 2 ', '- 5/4'], ['0.5', '-1.25'], ['0,5', '-1,25'], ['+1/2', '(-5)/4'], ['2/4', '5/-4'], ['1/2.', '–5/4'], ['1/2', '—5/4'], ['1/2', '−5/4'], ['-1/2', '-10/8']];
    for (const [y, z] of ways) { const r = whole(A, lights(y, z), [L('pass', 'out.try.lights', 'pass', { v: '-1/4' })]); if (r !== true) return y + ' and ' + z + ': ' + r; }
    for (const [y, z] of [['', '1'], ['1/2', ''], ['half', '1'], ['1/x', '2'], ['1/0', '1'], ['1/2', '1/2/3'], ['1,5,5', '1'], ['1/2', '--5/4']]) { const r = whole(A, lights(y, z), [L('', 'out.try.lights', 'unread')]); if (r !== true) return '"' + y + '" and "' + z + '": ' + r; }
    return true;
  }, 'G6');
  test('Try it yourself, room two: of the sixteen rows of four signs, the page passes exactly the two that fit and names what is wrong with each of the rest', () => {
    const rows = ['++++', '+-+-', '++--'], names = ['first', 'second', 'third'];
    let passed = 0;
    for (let n = 0; n < 16; n++) {
      const row = [8, 4, 2, 1].map(b => n & b ? '-' : '+').join('');
      const off = rows.map(r => [...r].filter((s, c) => s !== row[c]).length), bad = off.findIndex(k => k !== 2);
      const want = bad < 0 ? [L('pass', 'out.try.voices', 'pass')] : [L('fail', 'out.try.voices', 'fail.' + names[bad], { k: String(off[bad]) })];
      const typed = [row, row.split('').join(' '), row.replace(/-/g, '−'), row.replace(/-/g, '–'), row.replace(/--/g, '—'), row.split('').join(','), row.split('').map(c => c + '1').join(' '), row.split('').map(c => c === '-' ? '-1' : '1').join(', ')];
      for (const v of typed) { const r = whole(A, tried('voices', v), want); if (r !== true) return row + ' typed as "' + v + '": ' + r; }
      if (bad < 0) passed++;
    }
    if (passed !== 2) return passed + ' rows passed';
    for (const v of ['', '+-+', '+-+-+', 'plus', '++-x', '1 1 1', '2 -1 -1 1', '———']) { const r = whole(A, tried('voices', v), [L('', 'out.try.voices', 'unread')]); if (r !== true) return '"' + v + '": ' + r; }
    return true;
  }, 'G6');
  test('Try it yourself, room three: of every whole number from 0 to 500 the page passes only the count the test makes for itself', () => {
    let own = 0; for (let d = 1; d <= 120; d++) if (120 % d === 0) own++;
    if (own !== 16) return 'the test’s own count gave ' + own;
    for (const v of [String(own), ' ' + own + ' ', '0' + own, own + '.0', own + '.', '+' + own, own + ',0']) { const r = whole(A, tried('ceiling', v), [L('pass', 'out.try.ceiling', 'pass', { v: String(own) })]); if (r !== true) return v + ': ' + r; }
    for (let v = 0; v <= 500; v++) if (v !== own) { const r = whole(A, tried('ceiling', String(v)), [L('fail', 'out.try.ceiling', 'fail', { got: String(v) })]); if (r !== true) return v + ': ' + r; }
    for (const v of ['', 'lots', '1.5', '-16', '1,6', '16,8', '1 6', '16 of them', '1e1', '16.5']) { const r = whole(A, tried('ceiling', v), [L('', 'out.try.ceiling', 'unread')]); if (r !== true) return '"' + v + '": ' + r; }
    return true;
  }, 'G6');
}

// ---------- step B: swiping, one button, where a picture aims, and a change of room ----------
const touch = (G, type, ev) => (hall(G).handlers[type] || []).forEach(fn => fn(Object.assign({ pointerId: 1, pointerType: 'touch', clientX: 0, clientY: 0, target: { tagName: 'DIV' } }, ev || {})));
const swipe = (G, dx, dy, from) => { touch(G, 'pointerdown', Object.assign({ clientX: 400, clientY: 300 }, from || {})); touch(G, 'pointerup', { clientX: 400 + dx, clientY: 300 + dy }); G.pump(20); };

test('a swipe does what the buttons do: sideways to the next room or screen and back, up into a room’s words, down to its picture', () => {
  const G = boot({ screens: { lights: 2, limits: 2 } });
  const seen = [];
  const note = () => { const w = where(G); seen.push(w.room + ':' + w.down[w.room] + ':' + w.page[w.room]); };
  swipe(G, -120, 10); note();            // on: room two
  swipe(G, 120, -10); note();            // back: room one
  swipe(G, 5, -120); note();             // up: the words of room one
  swipe(G, -120, 0); note();             // on: their second screen
  swipe(G, 120, 0); note();              // back: their first
  swipe(G, 0, 120); note();              // down: the picture
  swipe(G, 120, 0); note();              // back from the first room: nowhere
  if (!same(seen, ['1:0:0', '0:0:0', '0:1:0', '0:1:1', '0:1:0', '0:0:0', '0:0:0'])) return 'the swipes led to ' + seen.join(' ');
  for (const id of ['lights-go', 'voices-go', 'ceiling-go', 'unread-go']) G.press(id);
  seen.length = 0;
  swipe(G, 0, -120); note();             // a room of words has nothing below it
  swipe(G, -120, 0); note(); swipe(G, -120, 0); note(); swipe(G, 120, 0); note();
  return same(seen, ['4:0:0', '4:0:1', '5:0:0', '4:0:1']) || 'in the rooms of words the swipes led to ' + seen.join(' ');
}, 'G2');

test('a touch that starts on a picture or a control is not a swipe; nor is a short one, a slanting one, one that was called off, or any drag of a mouse', () => {
  const G = boot({ screens: { lights: 2 } });
  const start = where(G);
  for (const tag of ['CANVAS', 'INPUT', 'SELECT', 'TEXTAREA', 'BUTTON']) swipe(G, -200, 0, { target: { tagName: tag } });
  swipe(G, -40, 0); swipe(G, -100, 80); swipe(G, 80, -100);
  swipe(G, -200, 0, { pointerType: 'mouse' });
  touch(G, 'pointerdown', { clientX: 400, clientY: 300 }); touch(G, 'pointercancel'); touch(G, 'pointerup', { clientX: 100, clientY: 300 }); G.pump(20);
  return same(where(G), start) || 'the page moved to ' + JSON.stringify(where(G));
}, 'G2');

test('one button is enough: pressing whatever the last press left in hand walks every room and every screen of the two rooms of words, then starts again', () => {
  let held = null;
  const G = boot({ screens: { limits: 3, after: 2 }, patchEl: el => { el.focus = () => { held = el.id; }; } });
  G.press('lights-go'); G.pump(20);
  const seen = [];
  for (let k = 0; k < 9 && held; k++) { const w = where(G); seen.push(held + '@' + w.room + ':' + w.page[w.room]); G.press(held); G.pump(20); }
  const want = ['voices-go@1:0', 'ceiling-go@2:0', 'unread-go@3:0', 'limits-next@4:0', 'limits-next@4:1', 'limits-next@4:2', 'after-next@5:0', 'after-again@5:1', 'lights-go@0:0'];
  return same(seen, want) || 'the walk was ' + seen.join(' ');
}, 'G2');

test('going back leaves “Back” in hand; going deeper leaves the next screen in hand, and its last screen leaves “Next”', () => {
  let held = null;
  const G = boot({ screens: { voices: 2 }, patchEl: el => { el.focus = () => { held = el.id; }; } });
  G.press('lights-go'); G.press('voices-go'); G.press('ceiling-before');
  if (held !== 'voices-before') return 'after Back the hand held ' + held;
  G.press('voices-before'); if (held !== 'lights-go') return 'in the first room, which has no Back, the hand held ' + held;
  G.press('lights-go'); G.press('voices-deeper'); if (held !== 'voices-next') return 'after Go deeper the hand held ' + held;
  G.press('voices-next'); G.press('voices-prev'); if (held !== 'voices-prev') return 'after Page back the hand held ' + held;
  G.press('voices-next'); G.press('voices-next');
  return held === 'voices-go' || 'back on the picture the hand held ' + held;
}, 'G2');

test('a change of room draws both pictures all the way across and no third; at rest only the room in view is drawn; nothing navigates', () => {
  const idx = { 'lights-view': 0, 'voices-view': 1, 'ceiling-view': 2, 'unread-view': 3 }, ref = {};
  const G = boot({ patchEl: el => { if (el.id in idx) el.getBoundingClientRect = () => { const left = idx[el.id] * 800 - (ref.G ? hall(ref.G).scrollLeft : 0); return { left, top: 0, right: left + 800, bottom: 400, width: 800, height: 400 }; }; } });
  ref.G = G;
  const count = () => Object.keys(idx).map(id => G.gls[id] ? G.gls[id].draws.length : 0);
  const drew = n => { const a = count(); G.pump(n); const b = count(); return b.map((x, i) => x - a[i] > 0 ? 1 : 0).join(''); };
  G.pump(5);
  const rest = drew(3);
  if (rest !== '1000') return 'at rest in room one the pictures drawn were ' + rest;
  const across = [];
  for (const f of [0.02, 0.25, 0.5, 0.75, 0.98]) { hall(G).scrollLeft = 800 * f; across.push(drew(1)); }
  if (across.some(a => a !== '1100')) return 'part-way from room one to room two the pictures drawn were ' + across.join(' ');
  G.press('lights-go'); G.pump(3);
  const there = drew(2);
  if (there !== '0100') return 'at rest in room two the pictures drawn were ' + there;
  G.press('voices-go'); G.pump(3); across.length = 0;
  for (const f of [2.02, 2.5, 2.98]) { hall(G).scrollLeft = 800 * f; across.push(drew(1)); }
  if (across.some(a => a !== '0011')) return 'part-way from room three to room four the pictures drawn were ' + across.join(' ');
  return G.reached.length === 0 || 'the page reached for ' + G.reached.join(', ');
}, 'G3');

test('each picture aims at the middle of what the glass leaves clear: above the rail on a wide screen, above the label where it runs the full width', () => {
  const lay = (label, rail) => el => {
    if (/-label$/.test(el.id)) el.getBoundingClientRect = () => label;
    if (/-rail$/.test(el.id)) el.getBoundingClientRect = () => rail;
    if (/-view$/.test(el.id)) el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 400, width: 800, height: 400 });
  };
  const lifts = G => {
    G.pump(6);
    const f = G.gls['lights-view'].uniforms.uFwd, m = G.gls['voices-view'].uniforms.uM, c = G.gls['ceiling-view'].uniforms.uM;
    const dot = (q, r, s) => q[r] * q[s] + q[4 + r] * q[4 + s] + q[8 + r] * q[8 + s];
    return [Math.sqrt(Math.max(0, f[0] * f[0] + f[1] * f[1] + f[2] * f[2] - 1)) * 1.7, dot(m, 1, 3) / dot(m, 3, 3), dot(c, 1, 3) / dot(c, 3, 3)];
  };
  const off = (got, want) => got.some(x => !(Math.abs(x - want) < 0.004)) ? got.map(x => x.toFixed(3)).join(' ') : '';
  const wide = off(lifts(boot({ patchEl: lay({ left: 20, top: 200, right: 300, bottom: 330 }, { left: 20, top: 340, right: 780, bottom: 390 }) })), 0.15);
  const phone = off(lifts(boot({ patchEl: lay({ left: 8, top: 180, right: 792, bottom: 300 }, { left: 8, top: 310, right: 792, bottom: 392 }) })), 0.55);
  const none = off(lifts(boot({ patchEl: lay({ left: 0, top: 0, right: 0, bottom: 0 }, { left: 0, top: 0, right: 0, bottom: 0 }) })), 0);
  if (wide) return 'on a wide screen with the rail over the bottom 60 of 400, the pictures were lifted by ' + wide + ', not 0.150';
  if (phone) return 'with the label across the screen from 180 of 400 down, the pictures were lifted by ' + phone + ', not 0.550';
  return !none || 'with no glass laid out, the pictures were lifted by ' + none;
}, 'G1');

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
  return pages.length === 12 && !all.length ? true : (pages.length !== 12 ? 'not every start ran; ' : '') + [...new Set(all)].slice(0, 6).join(' | ');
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
