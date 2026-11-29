#!/usr/bin/env python3
"""Photographs for the building cards, from the Wikipedia articles about them.

For each building matched to an article (tools/gen_wiki.py's matches, plus a
few named here whose map names differ from their article titles), list the
article's images, keep the photographs (not logos, maps, seals or diagrams),
and record each one's thumbnail, its file page, author, licence and date, so
the card can show them with credits, oldest first.

All through en.wikipedia.org's API (it answers for Wikimedia Commons files
too), slowly: Wikipedia limits how fast one address may ask.

Writes <site>/data/photos.json: { record id: [[thumb, page, author, licence, year, caption], ...] }
Usage:  python3 tools/gen_photos.py gatech
"""
import html, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_wiki import api  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# buildings whose map name is not their article's title
MANUAL = {
    'gatech': {
        'w42706709': 'Tech Tower',
        'r3178630': 'Georgia Tech Library',
        'lost-neely': 'Neely Nuclear Research Center',
        'lost-coliseum': 'McCamish Pavilion',
    },
}
# the names photographs may use for a building besides its article's title
ALSO = {'gatech': {'lost-coliseum': 'Alexander Memorial Coliseum', 'w42726641': 'Alexander Memorial Coliseum', 'r3178630': 'Price Gilbert Crosland'}}
SKIP = re.compile(r'logo|map|seal|icon|flag|diagram|signature|coat[ _]of|locator|chart|graph|wordmark|emblem|svg$|\.svg|plan\b|banner|ribbon|commons-|wiki', re.I)
MAX = 10


def plain(s):
    s = re.sub(r'<[^>]+>', ' ', s or '')
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else 'gatech'
    cpath = os.path.join(ROOT, 'tools', '.osm-cache', 'wiki_cache.json')
    cache = json.load(open(cpath)) if os.path.exists(cpath) else {}
    picks = json.load(open(os.path.join(ROOT, 'tools', '.osm-cache', f'{site}_wiki_picks.json')))
    targets = {**picks, **MANUAL.get(site, {})}
    titles = sorted(set(targets.values()))
    # 1. each article's images
    images = {}
    for k in range(0, len(titles), 50):
        d = api({'action': 'query', 'titles': '|'.join(titles[k:k + 50]), 'prop': 'images', 'imlimit': 'max', 'redirects': 1}, cache, cpath)
        q = d.get('query', {})
        red = {r['from']: r['to'] for r in q.get('redirects', [])} | {n['from']: n['to'] for n in q.get('normalized', [])}
        for p in q.get('pages', []):
            images[p['title']] = [i['title'] for i in p.get('images', []) if not SKIP.search(i['title'])]
        for a, b in red.items():
            if b in images: images[a] = images[b]
    json.dump(cache, open(cpath, 'w'))
    files = sorted({f for fs in images.values() for f in fs})
    print('articles', len(images), 'files', len(files), flush=True)
    # 2. each file's thumbnail, credit, licence and date
    info = {}
    for k in range(0, len(files), 50):
        d = api({'action': 'query', 'titles': '|'.join(files[k:k + 50]), 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size|mime', 'iiurlwidth': 800}, cache, cpath)
        for p in d.get('query', {}).get('pages', []):
            ii = (p.get('imageinfo') or [None])[0]
            if not ii or ii.get('mime') not in ('image/jpeg', 'image/png') or ii.get('width', 0) < 500: continue
            m = ii.get('extmetadata', {})
            lic = plain(m.get('LicenseShortName', {}).get('value'))
            if not lic: continue
            date = plain(m.get('DateTimeOriginal', {}).get('value'))
            ym = re.search(r'(1[89]\d\d|20[0-2]\d)', date)
            info[p['title']] = [ii.get('thumburl') or ii['url'], ii.get('descriptionurl', ''), plain(m.get('Artist', {}).get('value'))[:80] or 'unknown',
                                lic, int(ym.group(1)) if ym else None, plain(m.get('ImageDescription', {}).get('value'))[:160]]
    json.dump(cache, open(cpath, 'w'))
    # keep a photograph only if it is of this building: its file name or description names it
    # (a word of the article's title other than the city's and the institute's), it is not a logo,
    # and it is not one shown on many articles (a navigation box's picture)
    from collections import Counter
    shared = Counter(f for fs in {t: images.get(t, []) for t in titles}.values() for f in set(fs))
    GENERIC = {'atlanta', 'georgia', 'tech', 'institute', 'technology', 'building', 'center', 'centre', 'the', 'of', 'and',
               'at', 'in', 'for', 'on', 'school', 'college', 'university', 'state', 'states', 'united', 'company', 'inc', 'st'}
    also = ALSO.get(site, {})
    def about(t, f, rid=''):
        words = {w for w in re.findall(r'[a-z0-9]+', re.sub(r'\(.*?\)', '', (t + ' ' + also.get(rid, '')).lower())) if w not in GENERIC and len(w) > 2}
        text = (f + ' ' + info[f][5]).lower().replace('_', ' ')
        if re.search(r'\blogo\b|\bseal\b|\bwordmark\b|\bmap\b', text): return False
        return bool(words) and any(w in text for w in words)
    out = {}
    for rid, t in targets.items():
        ps = [info[f] for f in images.get(t, []) if f in info and shared[f] < 3 and about(t, f, rid)][:MAX]
        if ps: out[rid] = sorted(ps, key=lambda p: p[4] or 9999)
    fn = os.path.join(ROOT, site, 'data', 'photos.json')
    json.dump(out, open(fn, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'wrote {fn}: photographs for {len(out)} buildings ({sum(len(v) for v in out.values())} in all)')


if __name__ == '__main__':
    main()
