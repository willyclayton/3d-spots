#!/usr/bin/env python3
"""Building inventory: every Georgia Tech building accounted for.

Checks the model's buildings against two independent references and writes what the site
should change (gatech/data/inventory.json) and a report (tools/data/inventory_report.md).

References
  1. Georgia Tech Facilities' campus map of 2025 (Infrastructure and Sustainability,
     "Maintenance Area Map", 2025Basemap-11x17Published.pdf on facilities.gatech.edu):
     page 2 is the official list of building numbers and names; page 1 draws every Georgia
     Tech building, coloured by maintenance zone (grey ones are not Georgia Tech's).
  2. The USGS lidar survey of 2018 (tools/.osm-cache/lidar/gatech_grid.npz, made by
     gen_lidar.py grid): returns classed as building, minus the ground, mark every roof.

Method
  - Parse the list (by its five columns) -> number: name.
  - Render page 1 at 300 dpi, keep the zone colours (HSV ranges), take each connected shape as
    a building; fit the map to the model's frame with a similarity transform, first from three
    unmistakable buildings (CONTROL), then refined by matching every shape to the nearest
    building (ICP; at Georgia Tech 138 buildings, median miss 2.2 m).
  - For each Georgia Tech shape: is it covered by a named building of the model (OK), only by
    unnamed or machine-traced outlines (STAND-IN), or not at all (MISSING)?
  - For each building of the model: how much of its outline has a lidar roof under it.

Decisions written to inventory.json (the catalogue applies them):
  names    building id -> official name, for buildings that carry a number (or were given one by
           eye from the map, BY_EYE) but no name;
  drop     machine-traced outlines (Microsoft's model via Overture, ids ml-*), dated 2018 or
           earlier, less than half of which has a lidar roof under it (real buildings: 60-100%;
           these: 0-10%, or scattered low structures such as plant yards and canopies);
  lidar2018  left empty: the lidar does not date buildings. The collection is named 2018, but it
           shows buildings finished later (Elevance Health's tower of 2022, the Dalney Street
           building), so its flights were later or an older structure stood on the site. The
           buildings it shows that are dated after 2018 are listed in the report only.
Everything else is reported, not changed.

Usage:  node tools/dump_catalog.mjs gatech --full > /tmp/cat.json
        python3 tools/gen_inventory.py /tmp/cat.json
Needs: poppler (pdftoppm, pdftotext), numpy, scipy, opencv-python-headless.
"""
import html
import json
import os
import re
import subprocess
import sys
import urllib.request
from collections import Counter

import cv2
import numpy as np
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.gt-cache')
PDF_URL = 'https://facilities.gatech.edu/system/files/forms_files/2025Basemap-11x17Published.pdf'
PDF = os.path.join(CACHE, 'basemap2025.pdf')
UA = {'User-Agent': '3d-spots-history-tool/1.0 (static map research; generic client)'}
GRID = os.path.join(ROOT, 'tools', '.osm-cache', 'lidar', 'gatech_grid.npz')
OUT = os.path.join(ROOT, 'gatech', 'data', 'inventory.json')
REPORT = os.path.join(ROOT, 'tools', 'data', 'inventory_report.md')
# map pixel (300 dpi) near three buildings the model has, to start the fit
CONTROL = [((2118, 1427), lambda r: r['name'] == 'Klaus Advanced Computing Building'),
           ((1345, 2033), lambda r: r['num'] == '54'),
           ((2548, 1882), lambda r: r['num'] == '8')]
ZONES = {   # HSV ranges of the zone colours (OpenCV: H 0-180)
    'Area 1 (pink)': ((145, 175), 60, (150, 256)), 'Area 2 (cyan)': ((88, 100), 150, (150, 256)),
    'Area 3 (red)': ((176, 4), 180, (150, 256)), 'Area 4 (green)': ((45, 70), 150, (90, 200)),
    'Area 5 (orange)': ((10, 22), 170, (180, 256)), 'Athletics (blue)': ((104, 116), 180, (80, 200)),
    'Housing (yellow)': ((26, 34), 150, (200, 256)), 'Parking (purple)': ((125, 140), 80, (70, 170)),
}
# known by eye on the map and the photographs (see the report)
NOT_BUILDINGS = {'189': 'an electrical substation (transformer yard) by Marietta Street, built 2018-2022'}
# drawn otherwise than as one building
DRAWN_AS = {'17': 'drawn as the stadium (landmarks.js: the field and its stands, stand by stand)',
            '18': 'at the north end of Bobby Dodd Stadium, under the stands; drawn as the north end (its year is not recorded here)'}
# buildings whose number was read off the map by eye (their outline carries none): id -> number
BY_EYE = {'w270006398': '236', 'w43330604': '133', 'w43330608': '133'}


def words(f):
    for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', open(f).read()):
        yield (*map(float, m.groups()[:4]), html.unescape(m.group(5)))


def official_list():
    tmp = os.path.join(CACHE, 'p2.html')
    subprocess.run(['pdftotext', '-f', '2', '-l', '2', '-bbox', PDF, tmp], check=True)
    W = list(words(tmp))
    cols = sorted(w[0] for w in W if w[4] == 'BldgNum')
    rows = {}
    for w in W:
        rows.setdefault(round(w[1]), []).append(w)
    L = {}
    for y in sorted(rows):
        ws = sorted(rows[y], key=lambda w: w[0])
        for ci, cx in enumerate(cols):
            nx = cols[ci + 1] if ci + 1 < len(cols) else 1e9
            cell = [w for w in ws if cx - 3 <= w[0] < nx - 3]
            if cell and re.match(r'^\d{3}[A-Z]?$', cell[0][4]):
                n, name = cell[0][4], ' '.join(w[4] for w in cell[1:]).strip()
                if n not in L or (not L[n] and name):
                    L[n] = name
    return L


def shapes():
    png = os.path.join(CACHE, 'basemap2025-1')
    if not os.path.exists(png + '-1.png'):
        subprocess.run(['pdftoppm', '-f', '1', '-l', '1', '-r', '300', '-png', PDF, png], check=True)
    im = cv2.imread(png + '-1.png')
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(int)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    out = []
    for z, ((h0, h1), smin, (v0, v1)) in ZONES.items():
        hm = (H >= h0) & (H <= h1) if h0 <= h1 else (H >= h0) | (H <= h1)
        m = (hm & (S > smin) & (V > v0) & (V < v1)).astype(np.uint8) * 255
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        n, lab, st, cen = cv2.connectedComponentsWithStats(m, connectivity=8)
        for i in range(1, n):
            x, y, w, h, a = st[i]
            if a < 250 or x < 60 or y < 60 or x > 4300:
                continue
            cnt, _ = cv2.findContours((lab[y:y + h, x:x + w] == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            c = max(cnt, key=cv2.contourArea).reshape(-1, 2) + [x, y]
            out.append({'zone': z, 'cx': float(cen[i][0]), 'cy': float(cen[i][1]), 'ring': c[::max(1, len(c) // 60)].tolist()})
    return out


def similarity(src, dst):
    src, dst = np.asarray(src, float), np.asarray(dst, float)
    ms, md = src.mean(0), dst.mean(0)
    a, b = src - ms, dst - md
    U, S, Vt = np.linalg.svd(b.T @ a)
    R = U @ Vt
    if np.linalg.det(R) < 0:
        Vt[-1] *= -1
        R = U @ Vt
    s = S.sum() / (a ** 2).sum()
    return lambda p: (s * (R @ (np.asarray(p, float) - ms).T)).T + md


def main(cat_path):
    os.makedirs(CACHE, exist_ok=True)
    if not os.path.exists(PDF):
        with urllib.request.urlopen(urllib.request.Request(PDF_URL, headers=UA), timeout=60) as r:
            open(PDF, 'wb').write(r.read())
    cat = json.load(open(cat_path))
    hosts = {r['id']: r for r in cat if not r['partOf']}
    now = [r for r in cat if not r['hidden'] and r['built'] <= 2026 and (r['gone'] is None or r['gone'] > 2026) and r['ring']]
    norm = lambda n: (n.lstrip('0') or '0').upper()

    # ---- the official list
    L = official_list()
    nums = {}
    for r in cat:
        if r['partOf']:
            continue
        for p in re.split(r'[;,]\s*', r['num'] or ''):
            if p:
                nums.setdefault(norm(p), []).append(r)

    # ---- the map's shapes, fitted to the model
    B = shapes()
    near = lambda x, y: min(B, key=lambda b: (b['cx'] - x) ** 2 + (b['cy'] - y) ** 2)
    ctrl = [(near(*p), next(r for r in cat if not r['partOf'] and f(r))) for p, f in CONTROL]
    T = similarity([[b['cx'], b['cy']] for b, _ in ctrl], [[r['cx'], r['cz']] for _, r in ctrl])
    big = [r for r in now if not r['partOf'] and r['area'] > 150]
    RC = np.array([[r['cx'], r['cz']] for r in big])
    BC = np.array([[b['cx'], b['cy']] for b in B])
    for it in range(8):
        P = T(BC)
        d = np.sqrt(((P[:, None] - RC[None]) ** 2).sum(-1))
        j = d.argmin(1)
        dm = d[np.arange(len(P)), j]
        ok = dm < (25 if it < 3 else 12)
        T = similarity(BC[ok], RC[j[ok]])
    fit = (int(ok.sum()), round(float(np.median(dm[ok])), 1))

    # ---- rasters in the model's frame (1 m)
    g = np.load(GRID)
    X0, Z0, X1, Z1 = [int(v) for v in g['area']]
    gr = g['ground'].astype(float)
    gr[gr > 1e3] = np.nan
    idx = ndimage.distance_transform_edt(np.isnan(gr), return_distances=False, return_indices=True)
    Hl = np.where(g['roof'] > -1e3, g['roof'] - gr[tuple(idx)], 0)
    roof = Hl > 2.5
    poly = lambda ring: np.array([[x - X0, z - Z0] for x, z in ring], np.int32)

    def cover(ring):
        m = np.zeros(roof.shape, np.uint8)
        cv2.fillPoly(m, [poly(ring)], 1)
        m = m.astype(bool)
        return float(roof[m].mean()) if m.any() else 0.0

    lab = np.full(roof.shape, -1, np.int32)
    for i, r in sorted(enumerate(now), key=lambda t: -t[1]['area']):
        cv2.fillPoly(lab, [poly(r['ring'])], i)

    # ---- each Georgia Tech building on the map
    shapes_out = []
    for b in B:
        m = np.zeros(roof.shape, np.uint8)
        cv2.fillPoly(m, [poly(T(b['ring']))], 1)
        m = m.astype(bool)
        n = int(m.sum())
        if n < 20:
            continue
        ids, cnt = np.unique(lab[m], return_counts=True)
        cov = Counter()
        for i, c in zip(ids, cnt):
            if i >= 0:
                h = hosts.get(now[i]['partOf'] or now[i]['id'], now[i])
                cov[h['id']] += int(c)
        tot = sum(cov.values()) / n
        top = cov.most_common(3)
        best = hosts[top[0][0]] if top else None
        named = best and best['name'] and not best['id'].startswith('ml-')
        st = 'MISSING' if tot < 0.3 else 'OK' if named and top[0][1] / n > 0.3 else 'STAND-IN'
        c = T([[b['cx'], b['cy']]])[0]
        shapes_out.append({'status': st, 'zone': b['zone'], 'x': round(float(c[0])), 'z': round(float(c[1])), 'area': n,
                           'lidar': round(float(roof[m].mean()), 2), 'ours': [(k, hosts[k]['name'], round(v / n, 2)) for k, v in top]})

    # ---- decisions
    drop, lidar_seen = [], []
    for r in cat:
        if r['partOf'] or not r['ring']:
            continue
        if r['id'].startswith('ml-') and r['built'] <= 2018 and cover(r['ring']) < 0.5:
            drop.append(r['id'])
        elif r['undated'] and r['built'] > 2018 and r['area'] > 30 and cover(r['ring']) >= 0.8:
            lidar_seen.append(r['id'])
    names = {}
    for n, name in L.items():
        for r in nums.get(norm(n), []):
            if name and (not r['name'] or r['name'] == 'Building'):
                names[r['id']] = name
    for i, n in BY_EYE.items():
        r = hosts.get(i)
        if r and (not r['name'] or r['name'] == 'Building') and L.get(n.zfill(3)):
            names[i] = L[n.zfill(3)]
    json.dump({'source': 'Georgia Tech Facilities, campus map and building list (2025); USGS lidar survey (2018). Made by tools/gen_inventory.py.',
               'names': names, 'drop': sorted(drop), 'lidar2018': []}, open(OUT, 'w'), indent=1, ensure_ascii=False)

    # ---- the report
    lines = ['# Building inventory', '',
             'Made by `tools/gen_inventory.py` from Georgia Tech Facilities\' campus map and building list of 2025 and the',
             'USGS lidar survey of 2018. Re-run after changing the buildings: the counts below are from the last run.', '',
             f'- Official list: **{len(L)}** building numbers.',
             f'- Map fitted to the model on {fit[0]} buildings, median miss {fit[1]} m.',
             f'- Georgia Tech buildings drawn on the map: **{len(shapes_out)}**: ' + ', '.join(f'{k} {v}' for k, v in Counter(s["status"] for s in shapes_out).items()) + '.',
             f'- Decisions: {len(names)} official names given to unnamed buildings; {len(drop)} machine-traced outlines with no building under them in the 2018 lidar removed. {len(lidar_seen)} buildings dated after 2018 stand in the lidar: listed below, not changed (see the method).', '',
             '## The official list', '', '| No. | Name | In the model |', '| --- | --- | --- |']
    toks = lambda s: set(t for t in re.findall(r"[a-z0-9']+", s.lower()) if len(t) > 2 and t not in {'the', 'and', 'hall', 'building', 'residence', 'center', 'street'})
    named = [dict(r, name=r['name'] or names.get(r['id'], '')) for r in cat if not r['partOf'] and (r['name'] or r['id'] in names) and (r['gone'] is None or r['gone'] > 2026)]
    freq = Counter(t for r in named for t in toks(r['name']))
    by_eye = {norm(n): i for i, n in BY_EYE.items()}
    for n, name in sorted(L.items()):
        if norm(n) in NOT_BUILDINGS:
            st = 'not a building: ' + NOT_BUILDINGS[norm(n)]
        elif norm(n) in DRAWN_AS:
            st = DRAWN_AS[norm(n)]
        elif norm(n) in by_eye and by_eye[norm(n)] in hosts:
            st = f"read off the map: {names.get(by_eye[norm(n)], '')} ({by_eye[norm(n)]})"
        elif norm(n) in nums:
            r = max(nums[norm(n)], key=lambda r: r['area'])
            st = f"by number: {r['name'] or names.get(norm(n), '(unnamed)')} ({r['id']}, {'undated' if r['undated'] else r['built']})"
        else:
            tk = toks(name)
            # two words in common, or one distinctive word (long, and in at most two names); campus first
            score = lambda r: (len(tk & toks(r['name'])) >= min(2, len(tk)) or any(len(t) >= 6 and freq[t] <= 2 for t in tk & toks(r['name'])), r['campus'], len(tk & toks(r['name'])))
            m = max(named, key=score) if tk else None
            st = f"by name: {m['name']} ({m['id']})" if m and score(m)[0] else '**not found by number or name**'
        lines.append(f'| {n} | {name or "(no name on the list)"} | {st} |')
    lines += ['', '## Georgia Tech buildings on the map that are not plainly in the model', '',
              'STAND-IN: covered only by unnamed or machine-traced outlines. MISSING: not covered. (Bobby Dodd Stadium\'s',
              'stands are drawn as stands, not as buildings: they show as MISSING here.)', '']
    for s in shapes_out:
        if s['status'] != 'OK':
            lines.append(f"- {s['status']}, {s['zone']}, at x {s['x']}, z {s['z']} ({s['area']} m2, lidar roof under {int(s['lidar'] * 100)}%): " + '; '.join(f'{k} {n or "(unnamed)"} {int(v * 100)}%' for k, n, v in s['ours']))
    lines += ['', '## Removed: machine-traced outlines with no building under them in the 2018 lidar', '', ', '.join(drop) or '(none)', '',
              '## In the lidar but dated after 2018 (not changed)', '',
              'The lidar does not date buildings: its flights may be later than the collection\'s year, and a building may',
              'stand where an older structure (a parking deck) stood. Look for a source for each.', '',
              ', '.join(f"{i} {hosts[i]['name'] or ''}".strip() for i in lidar_seen) or '(none)', '']
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    open(REPORT, 'w').write('\n'.join(lines) + '\n')
    print(f'official list {len(L)}; map shapes {len(shapes_out)} {dict(Counter(s["status"] for s in shapes_out))}; fit {fit}')
    print(f'names {len(names)}, drop {len(drop)}, lidar2018 {len(lidar_seen)} -> {os.path.relpath(OUT, ROOT)}, {os.path.relpath(REPORT, ROOT)}')


if __name__ == '__main__':
    main(sys.argv[1])
