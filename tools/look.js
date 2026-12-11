// A look that a program outside a browser cannot take: is any word or control of the page cut off at the edge of a screen?
// Run it in a real browser, on the page, at the size you want to record: paste it into the console, or hand it to any tool
// that can run a script in a page. It presses the page's own buttons to walk every screen of every room, and it reports each
// piece of text and each control that was never wholly inside the screen and inside its own box.
// It changes nothing on the page but which screen is showing. Record what it returns in proof/looks.json.
// To look at a page inside a frame, call look(frame.contentDocument).
async function look(doc) {
  doc = doc || document;
  const view = doc.defaultView, W = view.innerWidth, H = view.innerHeight;
  const wait = ms => new Promise(done => view.setTimeout(done, ms));
  const names = ['lights', 'voices', 'ceiling', 'unread', 'limits', 'after'];
  const main = doc.querySelector('main');
  // every run of text a visitor could read, and every control and picture
  const things = [];
  const walker = doc.createTreeWalker(main, 4);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim() || n.parentElement.closest('script, style, option')) continue;
    things.push({ node: n, seen: false, what: n.nodeValue.trim().slice(0, 60) });
  }
  // a line the page prints is rewritten as it changes, so it is looked at as a box, not as the text it held at the start
  for (const el of main.querySelectorAll('button, input, select, textarea, canvas, [role="status"]')) things.push({ el, seen: false, what: el.tagName.toLowerCase() + '#' + el.id });
  const inside = (r, box) => r.left >= box.left - 1 && r.top >= box.top - 1 && r.right <= box.right + 1 && r.bottom <= box.bottom + 1;
  const screen = { left: 0, top: 0, right: W, bottom: H };
  function scan() {
    for (const t of things) {
      if (t.seen) continue;
      const host = t.node ? t.node.parentElement : t.el;
      let rects;
      if (t.node) { const range = doc.createRange(); range.selectNodeContents(t.node); rects = Array.from(range.getClientRects()); }
      else rects = [t.el.getBoundingClientRect()];
      rects = rects.filter(r => r.width > 0 && r.height > 0);
      if (!rects.length) { if (t.el && t.el.matches('[role="status"]')) t.seen = true; continue; }   // an empty line takes no room
      const pages = host.closest('.pages'), box = pages ? pages.getBoundingClientRect() : screen;
      if (rects.every(r => inside(r, screen) && inside(r, box))) t.seen = true;
    }
  }
  const count = name => { const m = /(\d+)\D+(\d+)/.exec(doc.getElementById(name + '-count').textContent); return m ? [Number(m[1]), Number(m[2])] : [1, 1]; };
  const press = async id => { doc.getElementById(id).click(); await wait(1400); };   // long enough for the slide to a new screen to end
  let screens = 0;
  if (doc.getElementById('after-again')) await press('after-again');
  for (let i = 0; i < names.length; i++) {
    const name = names[i], picture = i < 4;
    if (picture) { scan(); screens++; await press(name + '-deeper'); }
    for (;;) {
      scan(); screens++;
      const [k, n] = count(name);
      if (k >= n) break;
      await press(name + '-next');
    }
    if (picture) await press(name + '-ahead'); else if (i < names.length - 1) await press(name + '-next');
  }
  await press('after-again');
  const cut = things.filter(t => !t.seen && (t.el || t.node.isConnected)).map(t => t.what);
  return { width: W, height: H, pixel_ratio: view.devicePixelRatio, screens, looked_at: things.length, cut_off: cut,
           page_scrolls: doc.documentElement.scrollHeight > H + 1 || doc.documentElement.scrollWidth > W + 1 };
}
