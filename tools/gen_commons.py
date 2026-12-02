#!/usr/bin/env python3
"""Photographs of the campus buildings from Wikimedia Commons (any year, openly licensed).

Two ways in, both through commons.wikimedia.org's API, slowly (it rate-limits):

1. Categories: the tree under "Category:Georgia Institute of Technology" (a few levels), each
   category matched to a building by name (the building's map name, its preservation-plan
   name, its article title, or aliases given here). Every file in a building's own category
   is a photograph of that building (Commons' own tagging).
2. Geotagged files: files whose camera position lies inside a campus footprint (photographs
   taken inside the building), and files whose title or description names a building and
   whose position is within 250 m of it.

Kept: bitmaps (not SVG, not PDF or video), with a licence Commons states (CC, public domain,
GFDL), not logos, maps, plans or diagrams. Each row: thumbnail (960 px), file page, author,
licence, year (date taken or created), caption (the description, or the title).

Writes <site>/data/commons.json { record id: [[thumb, page, author, licence, year, caption], ...] }
and tools/data/commons_report.md. Cache: tools/.commons-cache/api.json.

Usage:  node tools/dump_catalog.mjs gatech --full > /tmp/cat.json
        python3 tools/gen_commons.py /tmp/cat.json
"""
import html, json, math, os, re, subprocess, sys, time, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Wikimedia throttles clients without a contact: the public site's address (the owner agreed, 2 December 2026)
UA = '3d-spots-history-tool/1.0 (+https://willyclayton.github.io/3d-spots/; static map research)'
API = 'https://commons.wikimedia.org/w/api.php'
CACHE_DIR = os.path.join(ROOT, 'tools', '.commons-cache')
CPATH = os.path.join(CACHE_DIR, 'api.json')
LAT0, LON0 = 33.77263, -84.39477
M_LAT = 110946.0   # metres per degree of latitude here (as gen_osm)
M_LON = 111319.5 * math.cos(math.radians(LAT0))
ROOTCATS = ['Category:Georgia Institute of Technology']
DEPTH = 4
MAXPER = 12
SKIP = re.compile(r'logo|\bmap\b|seal|icon|flag|diagram|signature|coat[ _]of|locator|chart|graph|wordmark|emblem|'
                  r'floor ?plan|site ?plan|banner|ribbon|svg$|\.svg|\.pdf|\.djvu|\.webm|\.ogv|\.ogg|\.mp3|\.wav|\.tif?f?$', re.I)
OKLIC = re.compile(r'^(cc|public domain|pd|gfdl|no restrictions|attribution)', re.I)
# category or title words that mean the file is not a building photograph
NOTBLD = re.compile(r'\b(people|players?|football|basketball|baseball|softball|volleyball|swimm|track and field|'
                    r'coaches?|games?|alumni|faculty|band|cheer|mascot|buzz|robots?|vehicles?|cars?|'
                    r'events?|commencement|graduation|portraits?|uniforms?|logos?|documents?|patents?|papers?|'
                    r'theses|maps?|artwork|sculptures?|statues?|road signs|plaques|blueprint|technique|cosplay|momocon|raft race|athletes|directors)\b', re.I)
CALLS = [0]


def api(params, cache):
    key = json.dumps(params, sort_keys=True)
    if key in cache: return cache[key]
    q = dict(params, format='json', formatversion='2', maxlag='5')
    for attempt in range(12):
        r = subprocess.run(['curl', '-sS', '-m', '90', '-A', UA, '-w', '\n%{http_code}', API + '?' + urllib.parse.urlencode(q)],
                           capture_output=True, text=True)
        body, _, code = r.stdout.rpartition('\n')
        if r.returncode == 0 and code == '200':
            try: d = json.loads(body)
            except ValueError: d = None
            if d is not None and 'error' not in d:
                cache[key] = d; CALLS[0] += 1; time.sleep(2.5)
                if CALLS[0] % 25 == 0:
                    json.dump(cache, open(CPATH, 'w')); print('  calls', CALLS[0], flush=True)
                return d
        wait = min(600, 30 * (attempt + 1))
        print(f'  wait {wait}s (http {code} {r.stderr.strip()[:80]})', flush=True)
        time.sleep(wait)
    sys.exit('Commons keeps refusing; run again later (the cache keeps what was fetched)')


def all_pages(params, cache, key):
    out, cont = [], {}
    while True:
        d = api(dict(params, **cont), cache)
        out += d.get('query', {}).get(key, [])
        if 'continue' not in d: return out
        cont = {k: v for k, v in d['continue'].items()}


def norm(s):
    s = html.unescape(s or '').lower().replace('’', "'")
    s = re.sub(r'\b(the|building|hall|residence|center|centre|georgia tech|georgia institute of technology|at|of|and|&)\b', ' ', s)
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def xy(lat, lon):
    return (lon - LON0) * M_LON, -(lat - LAT0) * M_LAT


def inside(x, z, ring):
    c = False
    for i in range(len(ring)):
        x1, z1 = ring[i]; x2, z2 = ring[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c = not c
    return c


def plain(s):
    s = re.sub(r'<[^>]+>', ' ', s or '')
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def year_of(meta):
    for k in ('DateTimeOriginal', 'DateTime'):
        v = plain(meta.get(k, {}).get('value', ''))
        m = re.search(r'\b(1[89]\d\d|20[0-2]\d)\b', v)
        if m: return int(m.group(1))
    return None


def main():
    catalog = json.load(open(sys.argv[1]))
    site = 'gatech'
    os.makedirs(CACHE_DIR, exist_ok=True)
    cache = json.load(open(CPATH)) if os.path.exists(CPATH) else {}
    # buildings: campus records with a name (and Georgia Tech's lost ones), their names
    # every named building near the campus (some of Georgia Tech's are not flagged campus: Kendeda, Krone)
    blds = [r for r in catalog if not r['partOf'] and r.get('name') and r.get('ring')
            and (r['campus'] or r['id'].startswith('lost-') or math.hypot(r['cx'], r['cz']) < 1500)]
    names = {}
    for r in blds:
        for n in {r['name'], *(r.get('alt') or [])}:
            k = norm(n)
            if len(k) >= 4 and not re.fullmatch(r'[\W\d ]+', k): names.setdefault(k, set()).add(r['id'])
    plan = json.loads(re.sub(r',\s*}', '}', '{' + open(os.path.join(ROOT, 'gatech', 'js', 'data', 'gtplan.js')).read().split('export const PLAN = {', 1)[1].split('\n};', 1)[0] + '}'))
    bynum = {}
    for r in blds:
        for n in re.split(r';\s*', r.get('num') or ''):
            if n: bynum.setdefault(n, set()).add(r['id'])
    for n, e in plan.items():
        for rid in bynum.get(n, ()):
            k = norm(e.get('nm', ''))
            if len(k) >= 4: names.setdefault(k, set()).add(rid)
    for k, v in ALIASES.items():
        names.setdefault(norm(k), set()).add(v)
    byid = {r['id']: r for r in blds}

    # 1. the category tree
    cats, seen, frontier = {}, set(ROOTCATS), list(ROOTCATS)
    for depth in range(DEPTH):
        nxt = []
        for c in frontier:
            for m in all_pages({'action': 'query', 'list': 'categorymembers', 'cmtitle': c, 'cmtype': 'subcat', 'cmlimit': 'max'}, cache, 'categorymembers'):
                t = m['title']
                if t in seen or NOTBLD.search(t[9:]): continue
                seen.add(t); nxt.append(t); cats[t] = depth + 1
        frontier = nxt
    json.dump(cache, open(CPATH, 'w'))
    catmatch = {}
    for t in cats:
        k = norm(t[9:])
        ids = names.get(k)
        if not ids:   # "Skiles Building (Georgia Institute of Technology)" etc.
            k2 = norm(re.sub(r'\(.*?\)', '', t[9:]))
            ids = names.get(k2)
        if ids and len(ids) > 1:   # one building and its parts share a name: the main record
            main = [i for i in ids if '~' not in i]
            ids = set(main) if len(main) == 1 else ids
        if ids and len(ids) == 1: catmatch[t] = next(iter(ids))
    print(f'{len(cats)} categories, {len(catmatch)} matched to buildings', flush=True)

    files = {}   # title -> set of record ids, how
    for t, rid in catmatch.items():
        for m in all_pages({'action': 'query', 'list': 'categorymembers', 'cmtitle': t, 'cmtype': 'file', 'cmlimit': 'max'}, cache, 'categorymembers'):
            files.setdefault(m['title'], {})[rid] = 'category'
    json.dump(cache, open(CPATH, 'w'))

    # 2. geotagged files over the campus (a grid of 1 km circles)
    xs = [r['cx'] for r in blds]; zs = [r['cz'] for r in blds]
    geo = {}
    for gx in range(int(min(xs)) - 200, int(max(xs)) + 400, 600):
        for gz in range(int(min(zs)) - 200, int(max(zs)) + 400, 600):
            lat = LAT0 - gz / M_LAT; lon = LON0 + gx / M_LON
            for m in all_pages({'action': 'query', 'list': 'geosearch', 'gscoord': f'{lat:.6f}|{lon:.6f}', 'gsradius': 500,
                                'gsnamespace': 6, 'gslimit': 'max', 'gsprimary': 'all'}, cache, 'geosearch'):
                geo.setdefault(m['title'], []).append(xy(m['lat'], m['lon']))
    json.dump(cache, open(CPATH, 'w'))
    print(f'{len(geo)} geotagged files over the campus', flush=True)

    # metadata for every candidate (geotagged and categorised)
    cand = sorted(set(files) | set(geo))
    cand = [t for t in cand if not SKIP.search(t)]
    info = {}
    for k in range(0, len(cand), 50):
        d = api({'action': 'query', 'titles': '|'.join(cand[k:k + 50]), 'prop': 'imageinfo|categories', 'cllimit': 'max',
                 'iiprop': 'url|extmetadata|mime|size', 'iiurlwidth': 960}, cache)
        for p in d.get('query', {}).get('pages', []):
            if p.get('imageinfo'): info[p['title']] = (p['imageinfo'][0], [c['title'] for c in p.get('categories', [])])
    json.dump(cache, open(CPATH, 'w'))

    # geotagged: inside a footprint, or named and near
    for t, pts in geo.items():
        if t not in info: continue
        ii, catl = info[t]
        meta = ii.get('extmetadata', {})
        text = norm(t[5:].rsplit('.', 1)[0] + ' ' + plain(meta.get('ImageDescription', {}).get('value', '')) + ' ' + ' '.join(c[9:] for c in catl))
        for (x, z) in pts:
            for r in blds:
                if abs(r['cx'] - x) > 300 or abs(r['cz'] - z) > 300: continue
                if inside(x, z, r['ring']): files.setdefault(t, {}).setdefault(r['id'], 'inside')
            for k, ids in names.items():
                if len(ids) != 1 or not re.search(r'\b' + re.escape(k) + r'\b', text): continue
                rid = next(iter(ids)); r = byid.get(rid)
                if r and math.hypot(r['cx'] - x, r['cz'] - z) < 250: files.setdefault(t, {}).setdefault(rid, 'named')

    out, report = {}, []
    for t, rids in sorted(files.items()):
        if t not in info: continue
        ii, catl = info[t]
        if not ii.get('mime', '').startswith('image/') or ii.get('mime') == 'image/svg+xml': continue
        if (ii.get('width') or 0) < 400: continue
        meta = ii.get('extmetadata', {})
        lic = plain(meta.get('LicenseShortName', {}).get('value', ''))
        if not OKLIC.search(lic): report.append(f'- skipped (licence "{lic}"): {t}'); continue
        artist = plain(meta.get('Artist', {}).get('value', '')) or 'unknown'
        artist = re.sub(r'\s*\(talk\)', '', artist)[:120]
        desc = plain(meta.get('ImageDescription', {}).get('value', ''))
        cap = (desc or t[5:].rsplit('.', 1)[0].replace('_', ' '))[:220]
        row = [ii.get('thumburl') or ii['url'], ii.get('descriptionurl'), artist, lic, year_of(meta), cap]
        for rid, how in rids.items():
            r = byid.get(rid)
            if not r: continue
            out.setdefault(rid, []).append(row)
            report.append(f'- {r["name"]} ({rid}) [{how}]: {t} ({lic}, {row[4]})')
    for rid in out:
        rows = out[rid]
        seen = set(); rows = [r for r in rows if not (r[1] in seen or seen.add(r[1]))]
        rows.sort(key=lambda r: (r[4] is None, -(r[4] or 0)))
        # keep the oldest and the newest: spread over the years
        rows = sorted(rows[:MAXPER], key=lambda r: r[4] or 9999)
        out[rid] = rows
    fn = os.path.join(ROOT, site, 'data', 'commons.json')
    with open(fn, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
    with open(os.path.join(ROOT, 'tools', 'data', 'commons_report.md'), 'w') as f:
        f.write('# Wikimedia Commons photographs (gen_commons.py)\n\n')
        f.write(f'{len(cats)} categories under {ROOTCATS[0]} (depth {DEPTH}); matched to buildings:\n\n')
        for t, rid in sorted(catmatch.items()): f.write(f'- {t} -> {byid[rid]["name"]} ({rid})\n')
        f.write('\nUnmatched categories (check for aliases):\n\n')
        for t in sorted(set(cats) - set(catmatch)): f.write(f'- {t}\n')
        f.write('\nFiles:\n\n' + '\n'.join(report) + '\n')
    print(f'wrote {fn}: {sum(len(v) for v in out.values())} photographs for {len(out)} buildings', flush=True)


# Commons names that are not the catalogue's
ALIASES = {
    'Georgia Tech Library': 'r3178630', 'Georgia Tech Student Center': 'r3178621',
    'Hank McCamish Pavilion': 'w42726641', 'Alexander Memorial Coliseum': 'lost-coliseum',
    'L. W. "Chip" Robert Jr. Alumni/Faculty House': 'w42706716', 'Frank H. Neely Nuclear Research Center': 'lost-neely',
    'Roger A. and Helen B. Krone Engineered Biosystems Building': 'w560915363', 'Robert Ferst Center for the Arts': 'w43332730',
    'Georgia Tech Hotel & Conference Center': 'r3321072', 'Parker H. Petit Biotechnology Building': 'w42796745',
    'Joseph M. Pettit Microelectronics Research Center': 'w42706129', 'Marcus Nanotechnology Research Center': 'w42796835',
    'J. Erskine Love Jr. Manufacturing Building': 'w42872649', 'G. Wayne Clough Undergraduate Learning Commons': 'r3178622',
    'Georgia Tech Campus Recreation Center': 'w179224195', 'U. A. Whitaker Building': 'w43332682',
    'John Saylor Coon Building': 'w42831047', 'William C. Wardlaw Jr. Center': 'w42706714',
    'Robert C. Williams Paper Museum': 'w43330481',   # housed in the Paper Tricentennial Building
}

if __name__ == '__main__':
    main()
