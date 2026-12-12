#!/usr/bin/env python3
"""Fills verify's two pins from the page as it stands: the hash of the code that moves the visitor, and the list of layout rules.

    python3 tools/repin.py      run from the repository root

./verify fails whenever the rooms' code or a layout rule differs from what is pinned in it. After an intended change to either, run
this, read the diff of verify line by line, take the looks again, and run tools/selftest.py. A pin is only as good as the reading
behind it: this tool copies; it does not judge."""
import hashlib, importlib.machinery, importlib.util, re, sys
sys.dont_write_bytecode = True
t = open('verify', encoding='utf-8').read()
html = open('site/index.html', encoding='utf-8').read()
ui = re.search(r'<script id="ui">(.*?)</script>', html, re.S).group(1)
a = ui.index("  // ----- the rooms: a map of full screens."); b = ui.index("\n  })();\n})();", a)
digest = hashlib.sha256(ui[a:b].encode('utf-8')).hexdigest()
t, n = re.subn(r'ROOMS_CODE_SHA256 = "[^"]*"', 'ROOMS_CODE_SHA256 = "' + digest + '"', t); assert n == 1
loader = importlib.machinery.SourceFileLoader('verify_mod', 'verify')
spec = importlib.util.spec_from_loader('verify_mod', loader); V = importlib.util.module_from_spec(spec)
src = t.replace('@LAYOUT@', '')
exec(compile(src.split('\ndef main():')[0], 'verify', 'exec'), V.__dict__)
css = re.sub(r"/\*.*?\*/", " ", re.search(r"<style>(.*?)</style>", html, re.S).group(1), flags=re.S)
rows = sorted({(c, s, f"{p}: {v}") for c, s, decls in V.css_rules(css, []) for p, v in decls if re.sub(r"^-(?:webkit|moz|ms|o)-", "", p) in V.LAYOUT_PROPS})
body = "\n".join("    " + repr(r) + "," for r in rows)
i = t.index('LAYOUT_PINNED = {\n') + len('LAYOUT_PINNED = {\n'); j = t.index('\n}\n', i)
t = t[:i] + body + t[j:]
open('verify', 'w', encoding='utf-8').write(t)
print('rooms code', digest[:16], '; layout rules', len(rows))
