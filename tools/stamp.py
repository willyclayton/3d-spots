#!/usr/bin/env python3
"""Stamp a spot's page so browsers fetch changed files at once.

GitHub Pages lets browsers keep a file for ten minutes (max-age=600), and phones
often keep it longer: after a push, a phone can run the new page with yesterday's
stylesheet or modules (a layout fixed on the server still broken on the phone).

This rewrites <spot>/index.html so that:
  - the stylesheets and the entry module carry ?v=<hash of their contents>;
  - the import map lists every module of the spot and of shared/ with its own
    ?v=<hash>, so a module that changed gets a new address and one that did not
    stays cached.

Run it before every commit that changes a spot's code or styles:

    python3 tools/stamp.py gatech
"""
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def h(path):
    return hashlib.sha1(open(path, 'rb').read()).hexdigest()[:10]


def main(spot):
    base = os.path.join(ROOT, spot)
    page = os.path.join(base, 'index.html')
    html = open(page, encoding='utf-8').read()

    # stylesheets and the entry module
    def ver(m):
        attr, url = m.group(1), m.group(2)
        clean = url.split('?')[0]
        f = os.path.normpath(os.path.join(base, clean))
        return f'{attr}="{clean}?v={h(f)}"' if os.path.exists(f) else m.group(0)
    html = re.sub(r'(href|src)="((?:\.\./shared/|js/|)[\w./-]+\.(?:css|js)(?:\?v=\w+)?)"', ver, html)

    # the import map: keep its own entries, add every module with its hash
    m = re.search(r'(<script type="importmap">\s*)(\{.*?\})(\s*</script>)', html, re.S)
    if not m:
        sys.exit('no import map in ' + page)
    imap = json.loads(m.group(2))
    imports = {k: v for k, v in imap['imports'].items() if not k.startswith(('./', '../shared/'))}
    mods = []
    for d, prefix in ((os.path.join(base, 'js'), './js/'), (os.path.join(ROOT, 'shared'), '../shared/')):
        for dp, _, fs in os.walk(d):
            for f in sorted(fs):
                if f.endswith('.js'):
                    full = os.path.join(dp, f)
                    rel = prefix + os.path.relpath(full, d).replace(os.sep, '/')
                    mods.append((rel, h(full)))
    for rel, v in sorted(mods):
        imports[rel] = f'{rel}?v={v}'
    imap['imports'] = imports
    body = '{ "imports": {\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in imports.items()) + '\n} }'
    html = html[:m.start(2)] + body + html[m.end(2):]
    open(page, 'w', encoding='utf-8').write(html)
    print(f'{spot}/index.html: {len(mods)} modules stamped')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'gatech')
