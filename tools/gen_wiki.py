#!/usr/bin/env python3
"""Building years from Wikipedia, for buildings with a name and an article.

Every English Wikipedia article with coordinates over the site (a handful of
geographic searches) is matched to a building: the article OpenStreetMap links
with its `wikipedia` tag, else one whose title names a building within 120 m,
else the one building whose outline holds the article's point; so an article
about a company, a namesake or another building of the same name is never used. From the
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
# the year a building was finished or opened (never 'established': that is when an institution
# was founded, not when its building rose)
FIELDS = ['completion_date', 'completed', 'completed_date', 'built', 'year_built', 'built_date', 'opened', 'opening',
          'opened_date', 'opening_date', 'construction_end', 'completion', 'date_built']
# infoboxes of buildings and structures (not of universities, companies, courts, museums...)
BOXES = re.compile(r'building|skyscraper|nrhp|historic|church|religious|hotel|station|venue|stadium|arena|theat|tower|'
                   r'courthouse|library|house|mall|hospital|apartment|residential|structure|monument|landmark', re.I)
GONE = ['demolished', 'destroyed', 'demolition_date', 'closed_date']


CALLS = [0]


def api(params, cache, cpath=None):
    key = json.dumps(params, sort_keys=True)
    if key in cache: return cache[key]
    params = dict(params, format='json', formatversion='2')
    for attempt in range(8):
        r = subprocess.run(['curl', '-sS', '--fail', '-m', '60', '-A', UA, API + '?' + urllib.parse.urlencode(params)], capture_output=True, text=True)
        if r.returncode == 0:
            d = json.loads(r.stdout); cache[key] = d; time.sleep(1.5)
            CALLS[0] += 1
            # save as it goes, so a stopped run loses nothing
            if cpath and CALLS[0] % 50 == 0:
                json.dump(cache, open(cpath, 'w')); print('  calls', CALLS[0], flush=True)
            return d
        # Wikipedia limits how fast one address may ask (429, retry-after a few seconds)
        print('  retry', attempt, r.stderr.strip()[:120], flush=True)
        time.sleep(15 * (attempt + 1))
    return {}


def infobox_year(text):
    """The completion year from the first infobox, or None; and whether it is gone."""
    m = re.search(r'\{\{\s*Infobox[ _]*([^|\n}]*)', text, re.I)
    if not m or not BOXES.search(m.group(1)): return None, None, False
    # an article about a building since demolished (said in its opening)
    lead = re.sub(r'\{\{.*?\}\}', '', text[:6000], flags=re.S)
    if re.search(r'\b(was|were) (demolished|razed|torn down|destroyed)\b', lead.split('==')[0]): return None, None, True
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
    W, Sb, E, N = S['bbox']
    # every article with coordinates over the site: a few geographic searches (Wikipedia limits
    # how fast one address may ask, so one search per square kilometre or so, not one per building)
    arts = {}
    lat = Sb + 0.006
    while lat < N + 0.006:
        lon = W + 0.007
        while lon < E + 0.007:
            d = api({'action': 'query', 'list': 'geosearch', 'gscoord': f'{lat:.5f}|{lon:.5f}', 'gsradius': 1000, 'gslimit': 500}, cache, cpath)
            for a in d.get('query', {}).get('geosearch', []):
                arts[a['title']] = (a['lat'], a['lon'])
            lon += 0.014
        lat += 0.012
    json.dump(cache, open(cpath, 'w'))
    print('articles with coordinates here', len(arts), flush=True)
    # the buildings: outline, centre, name, the article OpenStreetMap links
    blds = []
    for b in osm['buildings']:
        ring = [(x / sc, z / sc) for x, z in b['polys'][0][0]]
        cx = sum(x for x, _ in ring) / len(ring); cz = sum(z for _, z in ring) / len(ring)
        blds.append((b, ring, cx, cz))
    def inside(r, x, z):
        c = False
        for i in range(len(r)):
            (xi, zi), (xj, zj) = r[i], r[i - 1]
            if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        return c
    norm = lambda t: re.sub(r'[^a-z0-9]+', ' ', re.sub(r'\(.*?\)', '', t.lower())).strip()
    picks = {}
    for b, ring, cx, cz in blds:
        wp = b.get('wp', '')
        if wp.startswith('en:') and wp[3:] in arts: picks[b['id']] = wp[3:]
    # an article whose point lies inside one outline, or whose title names a building within 120 m
    for t, (la, lo) in arts.items():
        if t in picks.values(): continue
        x, z = (lo - S['lon0']) * mlon, (S['lat0'] - la) * MLAT
        hit = [b for b, ring, cx, cz in blds if abs(cx - x) < 300 and abs(cz - z) < 300 and inside(ring, x, z)]
        named = [b for b, ring, cx, cz in blds if b.get('name') and not re.search(r'(?i)parking|garage|deck', b['name']) and math.hypot(cx - x, cz - z) < 120 and norm(b['name']) and (norm(b['name']) in norm(t) or norm(t) in norm(b['name']))]
        # a named building must be named in the article's title; the outline alone only
        # identifies a building with no name of its own
        b = named[0] if named else (hit[0] if len(hit) == 1 and not hit[0].get('name') else None)
        if b is not None and b['id'] not in picks: picks[b['id']] = t
    print('articles matched to buildings', len(picks), flush=True)
    # for tools/gen_photos.py: every building's article, dated or not
    json.dump(picks, open(os.path.join(ROOT, 'tools', '.osm-cache', f'{site}_wiki_picks.json'), 'w'), ensure_ascii=False)
    texts = {}
    ts = sorted(set(picks.values()))
    for k in range(0, len(ts), 40):
        d = api({'action': 'query', 'titles': '|'.join(ts[k:k + 40]), 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'redirects': 1}, cache, cpath)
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
