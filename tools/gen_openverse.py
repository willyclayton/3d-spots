#!/usr/bin/env python3
"""Openly licensed photographs of the campus buildings found through Openverse (Flickr and others).

Openverse (api.openverse.org, anonymous: 100 queries a minute, about 1,000 a day) indexes
Creative Commons and public-domain images from Flickr, Wikimedia Commons and other collections.
One query per named campus building: `"<name>" "georgia tech"`. A result is kept only when its
own title names the building (a tag or a description match is too loose on Flickr), it is a
photograph from a known provider, and its licence is CC or public domain. Wikimedia Commons results are kept
too (Commons' own API rate-limits the build machine hard).

Writes <site>/data/openverse.json { record id: [[src, page, credit, licence, year, caption, thumb], ...] }
and tools/data/openverse_report.md. Cache: tools/.openverse-cache/q.json.

Usage:  python3 tools/gen_openverse.py /tmp/cat.json
"""
import json, os, re, subprocess, sys, time, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = '3d-spots-history-tool/1.0 (static map research; generic client)'
CDIR = os.path.join(ROOT, 'tools', '.openverse-cache'); CPATH = os.path.join(CDIR, 'q.json')
MAXPER = 30
CREATORS = ['JJonahJackalope', 'DXR', 'Mistercontributer', 'Jsimms3', 'wallyg', 'hectorir', 'Disavian', 'Thomson200', 'Joseph Zollo']
BLDWORDS = (r'hall|building|bldg|dorm\w*|residence|center|centre|library|lab\w*|tower|house|gym\w*|stadium|'
            r'field|apartments?|commons|chapel|school|annex|pavilion|plaza|arena|coliseum|deck|complex|institute')
NOTPHOTO = re.compile(r'\b(plaque|sign|logo|coin|marker|seal|map|wordmark)\b', re.I)
LIC = {'by': 'CC BY', 'by-sa': 'CC BY-SA', 'by-nc': 'CC BY-NC', 'by-nc-sa': 'CC BY-NC-SA', 'by-nd': 'CC BY-ND',
       'by-nc-nd': 'CC BY-NC-ND', 'cc0': 'CC0', 'pdm': 'Public domain'}
# names too generic to find this campus's building by title alone
GENERIC = re.compile(r'^(library|student center|post office|parking|deck|house|annex|storage|warehouse|'
                     r'facilities|police|chapel|stadium|gym|gymnasium|field|pool|tower|apartments?|dining|commons)$', re.I)


GREEK = {'Α': 'alpha', 'Β': 'beta', 'Γ': 'gamma', 'Δ': 'delta', 'Ε': 'epsilon', 'Ζ': 'zeta', 'Η': 'eta', 'Θ': 'theta',
         'Ι': 'iota', 'Κ': 'kappa', 'Λ': 'lambda', 'Μ': 'mu', 'Ν': 'nu', 'Ξ': 'xi', 'Ο': 'omicron', 'Π': 'pi', 'Ρ': 'rho',
         'Σ': 'sigma', 'Τ': 'tau', 'Υ': 'upsilon', 'Φ': 'phi', 'Χ': 'chi', 'Ψ': 'psi', 'Ω': 'omega'}


def greek(name):
    """'ΒΘΠ' -> 'beta theta pi' (a chapter house's map name is its letters), else None"""
    n = name.replace(' ', '')
    return ' '.join(GREEK[c] for c in n) if n and all(c in GREEK for c in n) else None


def norm(s):
    s = (s or '').lower().replace('’', "'")
    s = re.sub(r"\b(the|building|hall|residence|res|georgia tech|georgia institute of technology|gt|at|of|and|&)\b", ' ', s)
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def get(params, cache):
    key = json.dumps(params, sort_keys=True)
    if key in cache: return cache[key]
    if os.environ.get('OV_OFFLINE'): return {'results': []}   # rebuild from the cache only
    url = 'https://api.openverse.org/v1/images/?' + urllib.parse.urlencode(params)
    for attempt in range(40):
        r = subprocess.run(['curl', '-sS', '-m', '60', '-A', UA, '-w', '\n%{http_code}', url], capture_output=True, text=True)
        body, _, code = r.stdout.rpartition('\n')
        if code == '200':
            d = json.loads(body); cache[key] = d; time.sleep(1.5)
            json.dump(cache, open(CPATH, 'w')); return d
        m = re.search(r'available in (\d+) seconds', body)
        if code == '429' and m and int(m.group(1)) < 7000: time.sleep(int(m.group(1)) + 5); continue
        if code != '200' and attempt >= 3: sys.exit(f'Openverse refuses ({code} {body[:120]}); run again later (cached queries are kept)')
        time.sleep(20 * (attempt + 1))
    return {'results': []}


def main():
    cat = json.load(open(sys.argv[1]))
    os.makedirs(CDIR, exist_ok=True)
    cache = json.load(open(CPATH)) if os.path.exists(CPATH) else {}
    blds = [r for r in cat if not r['partOf'] and r.get('name') and (r['campus'] or r['id'].startswith('lost-'))]
    byname = {}
    for r in blds:
        k = greek(r['name']) or norm(r['name'])
        if len(k) < 4 or GENERIC.match(k) or re.fullmatch(r'[\W\d ]+', k): continue
        byname.setdefault(k, []).append(r)
    # the photographers who have covered the campus: their whole sets, matched by title below
    pool = []
    for who in CREATORS:
        for page in range(1, 13):
            d = get({'q': 'georgia tech', 'creator': who, 'page_size': 20, 'page': page}, cache)
            pool += d.get('results', [])
            if (d.get('page_count') or 0) <= page: break
    out, rep = {}, []
    for k, rs in sorted(byname.items()):
        if len(rs) > 1 and len({r['name'] for r in rs}) > 1: rep.append(f'- skipped "{k}": {len(rs)} buildings share it'); continue
        name = rs[0]['name']
        res = []
        for page in (1, 2, 3):   # 20 a page for anonymous clients
            d = get({'q': f'"{k}" georgia tech', 'page_size': 20, 'page': page}, cache)
            res += d.get('results', [])
            if (d.get('page_count') or 0) <= page: break
        res += pool
        pat = re.compile(r'\b' + re.escape(k) + r'\b')
        # a one-word name is often a person's: then the title must say what it is ("Harris Hall")
        bld = re.compile(r'\b' + re.escape(k) + r"'?s?(\W{1,3}[a-z.&]+){0,2}?\W{0,3}(" + BLDWORDS + r')|\b' + re.escape(k)
                         + r",\s*(georgia|ga\.?) tech\b", re.I)
        for x in res:
            t = (x.get('title') or '').replace('’', "'")
            if not pat.search(norm(t)) or NOTPHOTO.search(t): continue
            if len(k.split()) == 1 and not bld.search(t.lower()): continue
            if greek(name) and not re.search(r'\b(house|chapter house|mansion)\b', t, re.I): continue
            lic = LIC.get(x.get('license'))
            if not lic: continue
            lic = f"{lic} {x.get('license_version') or ''}".strip() if lic.startswith('CC ') else lic
            m = re.search(r'\b(19\d\d|20[0-2]\d)\b', x.get('title', ''))
            year = int(m.group(1)) if m else None
            thumb = x['url']
            if x.get('provider') == 'wikimedia':   # Commons thumbnails: .../commons/thumb/a/ab/F.jpg/960px-F.jpg
                mm = re.match(r'(https://upload\.wikimedia\.org/wikipedia/commons/)([0-9a-f]/[0-9a-f]{2}/)([^/]+)$', thumb)
                if not mm or not re.search(r'\.(jpe?g|png)$', thumb, re.I): continue
                big = f'{mm.group(1)}thumb/{mm.group(2)}{mm.group(3)}/960px-{mm.group(3)}'
                small = f'{mm.group(1)}thumb/{mm.group(2)}{mm.group(3)}/330px-{mm.group(3)}'
            elif 'staticflickr.com' in thumb:   # Flickr sizes: _b 1024 px, _n 320 px
                big = re.sub(r'(_[a-z])?\.jpg$', '_b.jpg', thumb); small = re.sub(r'(_[a-z])?\.jpg$', '_n.jpg', thumb)
            else: continue
            credit = (x.get('creator') or 'unknown') + f" ({x.get('source') or x.get('provider')})"
            for r in rs:
                out.setdefault(r['id'], []).append([big, x['foreign_landing_url'], credit, lic, year, x.get('title', '')[:200], small])
                rep.append(f'- {name} ({r["id"]}): "{x.get("title","")}" {lic}, {credit} {x["foreign_landing_url"]}')
    for rid, rows in out.items():
        seen = set(); out[rid] = [r for r in rows if not (r[1] in seen or seen.add(r[1]))][:MAXPER]
    fn = os.path.join(ROOT, 'gatech', 'data', 'openverse.json')
    with open(fn, 'w', encoding='utf-8') as f: json.dump(out, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
    with open(os.path.join(ROOT, 'tools', 'data', 'openverse_report.md'), 'w') as f:
        f.write('# Openverse photographs (gen_openverse.py)\n\nKept when the title names the building.\n\n' + '\n'.join(rep) + '\n')
    print(f'wrote {fn}: {sum(len(v) for v in out.values())} photographs for {len(out)} buildings')


if __name__ == '__main__':
    main()
