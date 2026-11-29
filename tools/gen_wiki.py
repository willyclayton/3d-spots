#!/usr/bin/env python3
"""Building years from Wikipedia, for buildings with a name and an article.

For each named building on the map (or one OpenStreetMap links to an article
with its `wikipedia` tag): find the English Wikipedia article (the OSM link, or
a search for the name with "Atlanta"), and accept it only if the article's
coordinates lie within 250 m of the building, so an article about a company,
a namesake or another building of the same name is never used. From the
article's infobox take the year it was completed (completion_date, completed,
built, opened, ...). Articles about buildings since demolished are skipped.

Writes <site>/data/wiki.json: { osm id: [year, article title, infobox field] }.

Usage:  python3 tools/gen_wiki.py gatech
"""
import json, math, os, re, subprocess, sys, time, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_osm import SITES  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = 'https://en.wikipedia.org/w/api.php'
UA = '3d-spots-history-tool/1.0 (static map research; generic client)'
MLAT = 110857.0
FIELDS = ['completion_date', 'completed', 'completed_date', 'built', 'year_built', 'built_date', 'opened', 'opening',
          'opened_date', 'opening_date', 'construction_end', 'completion', 'date_built', 'established']
GONE = ['demolished', 'destroyed', 'demolition_date', 'closed_date']


def api(params, cache):
    key = json.dumps(params, sort_keys=True)
    if key in cache: return cache[key]
    params = dict(params, format='json', formatversion='2')
    for attempt in range(5):
        r = subprocess.run(['curl', '-sS', '--fail', '-m', '60', '-A', UA, API + '?' + urllib.parse.urlencode(params)], capture_output=True, text=True)
        if r.returncode == 0:
            d = json.loads(r.stdout); cache[key] = d; time.sleep(0.15); return d
        time.sleep(3 * (attempt + 1))
    return {}


def infobox_year(text):
    """The completion year from the first infobox, or None; and whether it is gone."""
    m = re.search(r'\{\{\s*Infobox', text, re.I)
    if not m: return None, None, False
    # the infobox: up to its matching braces
    i, depth = m.start(), 0
    for j in range(i, min(len(text), i + 20000)):
        if text.startswith('{{', j): depth += 1
        elif text.startswith('}}', j):
            depth -= 1
            if depth == 0: break
    box = text[i:j]
    fields = {}
    for fm in re.finditer(r'\n\s*\|\s*([a-z_ ]+?)\s*=\s*(.*)', box, re.I):
        fields.setdefault(fm.group(1).strip().lower().replace(' ', '_'), fm.group(2).strip())
    gone = any(fields.get(g) and re.search(r'1[89]\d\d|20[0-2]\d', fields[g]) for g in GONE)
    for f in FIELDS:
        v = fields.get(f)
        if not v: continue
        v = re.sub(r'<ref[^>]*?/>|<ref.*?</ref>|<!--.*?-->', '', v)
        sd = re.search(r'\{\{\s*(?:start date|start date and age|end date|opening date)[^|}]*\|\s*(\d{4})', v, re.I)
        ys = [int(y) for y in re.findall(r'(?<!\d)(1[789]\d\d|20[0-2]\d)(?!\d)', v)]
        if sd: return int(sd.group(1)), f, gone
        if ys:
            # a range ("1913–1914", "1985 to 1987") ends with the year it was finished
            return (ys[-1] if len(ys) > 1 and ys[-1] - ys[0] <= 6 else ys[0]), f, gone
    return None, None, gone


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else 'gatech'
    S = SITES[site]
    mlon = 111319.5 * math.cos(math.radians(S['lat0']))
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json'))); sc = osm['scale']
    cpath = os.path.join(ROOT, 'tools', '.osm-cache', 'wiki_cache.json')
    cache = json.load(open(cpath)) if os.path.exists(cpath) else {}
    cands = []
    for b in osm['buildings']:
        ring = b['polys'][0][0]
        cx = sum(x for x, _ in ring) / len(ring) / sc; cz = sum(z for _, z in ring) / len(ring) / sc
        area = abs(sum((ring[k - 1][0] + ring[k][0]) * (ring[k - 1][1] - ring[k][1]) for k in range(len(ring))) / 2) / sc / sc
        wp = b.get('wp', '')
        name = b.get('name', '')
        if wp.startswith('en:'): titles = [wp[3:]]
        elif name and area >= 250 and not re.fullmatch(r'[\d\s\-–]+|(?i:(parking|building|garage|apartments?|house|office|storage)\b.*)', name):
            d = api({'action': 'query', 'list': 'search', 'srsearch': f'{name} Atlanta', 'srlimit': 3, 'srprop': ''}, cache)
            titles = [h['title'] for h in d.get('query', {}).get('search', [])]
        else: continue
        if titles: cands.append((b['id'], name, cx, cz, titles))
    print('candidates', len(cands), flush=True)
    # coordinates of every title, 50 at a time
    allt = sorted({t for c in cands for t in c[4]})
    coords = {}
    for k in range(0, len(allt), 50):
        d = api({'action': 'query', 'titles': '|'.join(allt[k:k + 50]), 'prop': 'coordinates', 'coprimary': 'primary', 'redirects': 1}, cache)
        q = d.get('query', {})
        red = {r['from']: r['to'] for r in q.get('redirects', [])} | {n['from']: n['to'] for n in q.get('normalized', [])}
        for p in q.get('pages', []):
            if p.get('coordinates'): coords[p['title']] = (p['coordinates'][0]['lat'], p['coordinates'][0]['lon'])
        for a, b2 in red.items():
            if b2 in coords: coords[a] = coords[b2]
            elif b2 in red and red[b2] in coords: coords[a] = coords[red[b2]]
    json.dump(cache, open(cpath, 'w'))
    # the article that is about this place
    picks = {}
    for oid, name, cx, cz, titles in cands:
        for t in titles:
            c = coords.get(t)
            if not c: continue
            x, z = (c[1] - S['lon0']) * mlon, (S['lat0'] - c[0]) * MLAT
            if math.hypot(x - cx, z - cz) <= 250:
                picks[oid] = t; break
    print('articles matched by place', len(picks), flush=True)
    texts = {}
    ts = sorted(set(picks.values()))
    for k in range(0, len(ts), 40):
        d = api({'action': 'query', 'titles': '|'.join(ts[k:k + 40]), 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'redirects': 1}, cache)
        q = d.get('query', {})
        red = {r['from']: r['to'] for r in q.get('redirects', [])} | {n['from']: n['to'] for n in q.get('normalized', [])}
        for p in q.get('pages', []):
            if p.get('revisions'): texts[p['title']] = p['revisions'][0]['slots']['main']['content']
        for a, b2 in red.items():
            if b2 in texts: texts[a] = texts[b2]
    json.dump(cache, open(cpath, 'w'))
    out = {}
    for oid, t in picks.items():
        y, f, gone = infobox_year(texts.get(t, ''))
        if y and not gone and 1800 <= y <= 2027:
            out[oid] = [y, t, f]
    fn = os.path.join(ROOT, site, 'data', 'wiki.json')
    json.dump(out, open(fn, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'wrote {fn}: {len(out)} buildings dated')


if __name__ == '__main__':
    main()
