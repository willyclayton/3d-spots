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

It also writes <spot>/version.txt and a few lines in the page that fetch it (uncached) when
the page opens or is restored, and reload once if the page is an old copy: a phone that keeps
the page itself would otherwise keep the old list of files with it.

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

    # the page itself can be an old copy (a phone restoring a tab, or keeping the page): a tiny
    # script asks for version.txt (never cached) and reloads once if the copy is older

    # the data files too, each with its own hash (the app adds it when it fetches them)
    dv = {}
    ddir = os.path.join(base, 'data')
    if os.path.isdir(ddir):
        for f in sorted(os.listdir(ddir)):
            if f.endswith(('.json', '.png')):
                dv['data/' + f] = h(os.path.join(ddir, f))
    version = hashlib.sha1(json.dumps(imports, sort_keys=True).encode() + json.dumps(dv, sort_keys=True).encode() + re.sub(r'<script id="stamp">.*?</script>\n?', '', html, flags=re.S).encode()).hexdigest()[:12]
    check = ('<script id="stamp">window.__dataV=' + json.dumps(dv, separators=(',', ':')) + ';(function(){var V="' + version + '";function check(){try{fetch("version.txt?"+Date.now(),{cache:"no-store"})'
             '.then(function(r){return r.ok?r.text():""}).then(function(v){v=(v||"").trim();if(!v||v===V)return;var k="stamp-reload-"+v;'
             'try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,"1")}catch(e){}location.reload()}).catch(function(){})}catch(e){}}'
             'check();addEventListener("pageshow",function(e){if(e.persisted)check()})})();</script>')
    if '<script id="stamp">' in html:
        html = re.sub(r'<script id="stamp">.*?</script>', check, html, flags=re.S)
    else:
        html = html.replace('<script type="importmap">', check + '\n<script type="importmap">', 1)
    open(os.path.join(base, 'version.txt'), 'w').write(version + '\n')
    open(page, 'w', encoding='utf-8').write(html)
    print(f'{spot}/index.html: {len(mods)} modules stamped, version {version}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'gatech')
