#!/usr/bin/env python3
"""Georgia Tech's own building years, from the Georgia Tech Fact Books.

The Fact Book (Office of Institutional Research and Planning; the facilities table from the
Office of Capital Planning and Space Management) lists the Institute's buildings with their
number, gross and assignable square footage and year ("Institute Buildings by Square Footage").
Editions 1999-2011 are on SMARTech (repository.gatech.edu), as PDFs.

  - Each edition's table is read with pdftotext -layout (a row: name, number, two areas, year).
  - A building's year is the year most editions give (a tie goes to the latest edition); the
    disagreements are reported. An annex given its main building's year is left out (that is
    the complex's year).
  - Written to gatech/data/factbook.json: {"source", "editions", "b": {number: [year, name,
    edition]}} (numbers without leading zeros: the editions write 031 and 31).
    The catalogue dates a building that has no year from a better source (the history table,
    the preservation plans) by its number, and says so on its card.
  - The report (tools/data/factbook_report.md) lists the editions read, the buildings dated
    this way, disagreements with the years from other sources, and buildings that leave the
    list (demolished, sold or no longer leased: the Fact Book does not say which, so nothing is
    changed for them).

Usage:  python3 tools/gen_factbook.py [catalogue dump from node tools/dump_catalog.mjs gatech --full]
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.gt-cache', 'factbook')
OUT = os.path.join(ROOT, 'gatech', 'data', 'factbook.json')
REPORT = os.path.join(ROOT, 'tools', 'data', 'factbook_report.md')
API = 'https://repository.gatech.edu/server/api'
UA = {'User-Agent': '3d-spots-history-tool/1.0 (static map research; generic client)'}
ROW = re.compile(r'^\s*(?P<name>\S.*?\S)\s{2,}(?P<num>\d{1,3}[A-Z]?)\s+(?P<gsf>[\d,]+)\s+(?P<asf>[\d,]+)\s+(?P<year>1[89]\d\d|20[0-2]\d)\s*$')


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def editions():
    """[(year, uuid)] of the Fact Books on SMARTech."""
    found = {}
    for page in range(4):
        d = json.loads(get(f'{API}/discover/search/objects?query=%22Fact%20Book%22&size=60&page={page}'))
        objs = d['_embedded']['searchResult']['_embedded']['objects']
        for o in objs:
            it = o['_embedded']['indexableObject']
            t = it.get('metadata', {}).get('dc.title', [{}])[0].get('value', '')
            m = re.match(r'^(\d{4}) (Georgia Tech )?Fact Book$', t)
            if m:
                found[int(m.group(1))] = it['uuid']
        if page + 1 >= d['_embedded']['searchResult']['page']['totalPages']:
            break
        time.sleep(1)
    return sorted(found.items())


def text_of(year, uuid):
    os.makedirs(CACHE, exist_ok=True)
    pdf, txt = os.path.join(CACHE, f'{year}.pdf'), os.path.join(CACHE, f'{year}.txt')
    if not os.path.exists(txt):
        if not os.path.exists(pdf):
            bundles = json.loads(get(f'{API}/core/items/{uuid}/bundles'))['_embedded']['bundles']
            b = next(b for b in bundles if b['name'] == 'ORIGINAL')
            bs = json.loads(get(f"{API}/core/bundles/{b['uuid']}/bitstreams"))['_embedded']['bitstreams']
            f = max((x for x in bs if x['name'].lower().endswith('.pdf')), key=lambda x: x['sizeBytes'])
            open(pdf, 'wb').write(get(f['_links']['content']['href']))
            time.sleep(1)
        subprocess.run(['pdftotext', '-layout', pdf, txt], check=True)
    return open(txt, errors='replace').read()


def rows_of(text):
    out = {}
    for line in text.split('\n'):
        m = ROW.match(line)
        if m and int(m.group('gsf').replace(',', '')) > 0:
            out[m.group('num')] = (int(m.group('year')), m.group('name'))
    return out


def main():
    eds = editions()
    per = {}
    for y, u in eds:
        per[y] = rows_of(text_of(y, u))
        print(y, len(per[y]), 'buildings', flush=True)
    years = [y for y in sorted(per) if per[y]]
    norm = lambda n: (n.lstrip('0') or '0').upper()      # (editions write 031 and 31)
    # the year most editions give (a misprint in one edition is outvoted; a tie goes to the
    # latest edition), with the name and the last edition that gives that year
    from collections import Counter
    votes, names = {}, {}
    for y in years:
        for n0, (yr, name) in per[y].items():
            n = norm(n0)
            votes.setdefault(n, []).append((yr, y))
            names[n] = name
    B, disagree = {}, []
    for n, vs in votes.items():
        c = Counter(yr for yr, _ in vs)
        top = max(c.values())
        yr = max((v for v in vs if c[v[0]] == top), key=lambda v: v[1])[0]
        if len(c) > 1:
            disagree.append((n, names[n], dict(c)))
        B[n] = [yr, names[n], max(e for v, e in vs if v == yr)]
    # an annex (a lettered number) with its main building's year carries the complex's year, not
    # its own: the editions give the O'Keefe gym (33A) and the locker room (33B) the school's 1924,
    # and the preservation plan dates the gym 1939. Those are not used.
    shared = []
    for n in list(B):
        m = re.match(r'^(\d+)[A-Z]$', n)
        if m and m.group(1) in B and B[m.group(1)][0] == B[n][0]:
            shared.append((n, B.pop(n)))
    json.dump({'source': 'Georgia Tech Fact Books ' + ', '.join(map(str, years)) + ' (Institute buildings by square footage), SMARTech. Made by tools/gen_factbook.py.',
               'editions': years, 'b': dict(sorted(B.items()))}, open(OUT, 'w'), indent=0, ensure_ascii=False)
    print('editions disagreeing on a year:', len(disagree), disagree[:6])
    lines = ['# Georgia Tech Fact Books: building years', '', f'Editions read: {", ".join(map(str, years))}; {len(B)} building numbers with a year.', '']
    if len(sys.argv) > 1:
        cat = json.load(open(sys.argv[1]))
        norm = lambda n: (n.lstrip('0') or '0').upper()
        by = {}
        for r in cat:
            if r['partOf']:
                continue
            for p in re.split(r'[;,]\s*', r['num'] or ''):
                if p:
                    by.setdefault(norm(p), []).append(r)
        dated, conflict, absent = [], [], []
        for n, (yr, name, ed) in sorted(B.items()):
            rs = by.get(norm(n))
            if not rs:
                absent.append((n, name, yr))
                continue
            for r in rs:
                if r['undated']:
                    dated.append((n, name, yr, r['id'], r['built']))
                elif abs(r['built'] - yr) > 2:
                    conflict.append((n, name, yr, r['name'], r['built'], r['src']))
        lines += [f'## Dated by the Fact Book ({len(dated)})', '', '| No. | Name | Year | Model id | Shown from before |', '| --- | --- | --- | --- | --- |']
        lines += [f'| {n} | {nm} | {y} | {i} | {b} |' for n, nm, y, i, b in dated]
        lines += ['', f'## Disagreeing with a year from another source by more than two years ({len(conflict)}; not changed)', '',
                  'The Fact Book\'s year may be when Georgia Tech acquired a building, or when it was rebuilt.', '',
                  '| No. | Fact Book | Year | Model | Year | Source |', '| --- | --- | --- | --- | --- | --- |']
        lines += [f'| {n} | {nm} | {y} | {m} | {b} | {s[:60]} |' for n, nm, y, m, b, s in conflict]
        lines += ['', f'## In the Fact Book, not in the model by number ({len(absent)})', '',
                  'Mostly off campus (Georgia Tech\'s sites elsewhere in the state) or since demolished.', '']
        lines += [', '.join(f'{n} {nm} ({y})' for n, nm, y in absent)]
    lines += ['', f'## Annexes with their main building\'s year ({len(shared)}; not used)', '',
              'Probably the year of the complex, not of the annex.', '']
    lines += [', '.join(f'{n} {v[1]} ({v[0]})' for n, v in shared)]
    last = {}
    for y in years:
        for n in per[y]:
            last[norm(n)] = y
    gone = [(n, B[n][1], last[n]) for n in B if last.get(n, 0) < years[-1]]
    lines += ['', f'## Leaving the list before the last edition ({len(gone)})', '',
              'Demolished, sold or no longer leased: the Fact Book does not say which.', '']
    lines += [', '.join(f'{n} {nm} (last in {y})' for n, nm, y in sorted(gone, key=lambda t: t[2]))]
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    open(REPORT, 'w').write('\n'.join(lines) + '\n')
    print(len(B), 'numbers with a year ->', os.path.relpath(OUT, ROOT), os.path.relpath(REPORT, ROOT))


if __name__ == '__main__':
    main()
