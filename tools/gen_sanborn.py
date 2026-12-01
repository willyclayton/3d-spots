#!/usr/bin/env python3
"""Buildings of 1899 and 1911 from the Sanborn fire-insurance maps of Atlanta.

The Sanborn Map Company surveyed every building in the city's built-up blocks for the fire
insurers: its outline, its material by colour (pink brick, yellow frame, brown fireproof, blue
stone), its storeys and its use. The Library of Congress has the Atlanta atlases of 1886, 1892,
1899 and 1911 online (public domain; the volumes of 1924-1962 are catalogued but not scanned).
Georgia Tech is on sheet 109 of 1899 (the campus alone) and on sheets 47-60 of 1911, volume 1
(the campus and the blocks round it).

  1. Each sheet panel is fetched from the Library's IIIF image server at half resolution
     (about 0.1 m a pixel; tools/.sanborn-cache).
  2. Buildings are the coloured fills: separated by colour (HSV), closed over the lettering and
     the wall lines drawn on them, holes filled, outlines simplified. Porches and sheds are
     drawn uncoloured and are left out.
  3. Each panel is put on the frame by street crossings that still exist (affine, least squares),
     then refined on the outlines of buildings that sources say stood then (ICP).
  4. A map outline on a building of today (most of its area on it) is evidence that it stood
     by that edition; the others are buildings since demolished, written with their outlines.

Writes gatech/data/sanborn.json:
  { source, editions, seen: { osm id: edition }, lost: [ { id, ring, ed: [editions], mat } ] }
and tools/data/sanborn_report.md (fit residuals, matches, conflicts with recorded years).

Usage:  node tools/dump_catalog.mjs gatech --full > /tmp/cat.json
        python3 tools/gen_sanborn.py /tmp/cat.json [--debug outdir]
"""
import json
import math
import os
import sys
import time
import urllib.request

import cv2
import numpy as np
from scipy.spatial import cKDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.sanborn-cache')
OUT = os.path.join(ROOT, 'gatech', 'data', 'sanborn.json')
REPORT = os.path.join(ROOT, 'tools', 'data', 'sanborn_report.md')
UA = {'User-Agent': '3d-spots-history-tool/1.0 (static map research; generic client)'}
IIIF = 'https://tile.loc.gov/image-services/iiif/service:gmd:gmd392m:g3924m:g3924am:g3924am_g0137{vol}:{name}'
K = 0.5          # the fetched scale (half resolution)

# Sheet panels. `crop`: the panel on the full-resolution sheet (x0, y0, x1, y1 px).
# `ctrl`: (sheet x, sheet y, street, street) crossings of streets that are still there, or
# (sheet x, sheet y, x, z) points in the frame; read off the sheet in full-resolution pixels.
# `fit_to`: refine on another sheet's brick outlines (the same buildings), by ICP.
C = lambda k: lambda x, y: (round(x / k), round(y / k))   # read off a preview at scale k
p13, p15 = C(0.13), C(0.15)
V1911 = '81911' + '01'
SHEETS = [
    # 1911, volume 1: the campus between Cherry and Fowler, North Avenue to Third Street
    dict(ed=1911, vol=V1911, name='01378_01_1911-0058', crop=(150, 80, 6420, 7700),
         ctrl=[(3067, 1940, 'Cherry Street Northwest', 'Bobby Dodd Way Northwest'),
               (6360, 1940, 'Fowler Street Northwest', 'Bobby Dodd Way Northwest'),
               (3067, 7647, 'Cherry Street Northwest', 'North Avenue Northwest'),
               (6360, 7647, 'Fowler Street Northwest', 'North Avenue Northwest')],
         # the streets as the sheet draws them (centre lines, read off the 15% preview)
         streets=[('Plum Street', 0.15, [(125, 0), (125, 1150)]),
                  ('West Third Street', 0.15, [(0, 458), (448, 458)]),
                  ('West Kimball Street', 0.15, [(0, 800), (448, 800)]),
                  ('Hemphill Avenue', 0.15, [(155, 812), (318, 1145)])]),
    # Fowler to Williams: the athletic field (Grant Field from 1913)
    dict(ed=1911, vol=V1911, name='01378_01_1911-0059', crop=(150, 80, 6400, 7700),
         # (Williams Street was moved for the Downtown Connector: not a control point)
         ctrl=[(*p15(80, 291), 'Fowler Street Northwest', 'Bobby Dodd Way Northwest'),
               (*p15(80, 1145), 'Fowler Street Northwest', 'North Avenue Northwest')], sim=True,
         streets=[('West Kimball Street', 0.15, [(80, 773), (210, 773)]),
                  ('West Kimball Street', 0.15, [(545, 773), (935, 773)]),
                  ('Williams Street', 0.15, [(935, 0), (935, 1150)])]),
    # south of North Avenue: Plum to Fowler (Luckie Street)
    dict(ed=1911, vol=V1911, name='01378_01_1911-0048', crop=(100, 40, 6450, 7760),
         ctrl=[(*p13(262, 12), 'Luckie Street Northwest', 'North Avenue Northwest'),
               (*p13(262, 690), 'Luckie Street Northwest', 'Merritts Avenue Northwest'),
               (*p13(637, 690), 'McAfee Street Northwest', 'Merritts Avenue Northwest'),
               (*p13(262, 997), 'Luckie Street Northwest', 'Pine Street Northwest'),
               (*p13(637, 997), 'McAfee Street Northwest', 'Pine Street Northwest')],
         streets=[('Nesbit Street', 0.13, [(0, 185), (262, 185)]),
                  ('Ellis Alley', 0.13, [(130, 200), (130, 680)]),
                  ('Gresham Street', 0.13, [(262, 310), (458, 312), (458, 340), (825, 340)]),
                  ('Venable Street', 0.13, [(458, 312), (458, 997)]),
                  ('Orchard Avenue', 0.13, [(458, 455), (825, 455)]),
                  ('McAfee Street', 0.13, [(637, 12), (637, 340)]),
                  ('McAfee Street', 0.13, [(637, 690), (637, 997)]),
                  ('Fowler Street', 0.13, [(825, 12), (825, 997)])]),
    # Fowler to Williams (Techwood Homes from 1936)
    dict(ed=1911, vol=V1911, name='01378_01_1911-0049', crop=(100, 40, 6470, 7760),
         ctrl=[(*p13(62, 12), 'Fowler Street Northwest', 'North Avenue Northwest'),
               (*p13(255, 993), 'Lovejoy Street Northwest', 'Pine Street Northwest')], sim=True,
         streets=[('Fowler Street', 0.13, [(62, 12), (62, 993)]),
                  ('Gresham Street', 0.13, [(62, 335), (255, 335)]),
                  ('Orchard Avenue', 0.13, [(62, 453), (440, 453)]),
                  ('Lovejoy Street', 0.13, [(255, 12), (255, 993)]),
                  ('Orme Street', 0.13, [(440, 12), (440, 993)]),
                  ('West Linden Avenue', 0.13, [(440, 355), (816, 355)]),
                  ('Lizas Alley', 0.13, [(622, 375), (622, 865)]),
                  ('West Merritts Avenue', 0.13, [(62, 688), (816, 688)]),
                  ('Williams Street', 0.13, [(816, 12), (816, 993)])]),
    # Williams to West Peachtree
    dict(ed=1911, vol=V1911, name='01378_01_1911-0050', crop=(100, 40, 6470, 7760),
         ctrl=[(*p13(465, 12), 'Spring Street Northwest', 'North Avenue Northwest'),
               (*p13(465, 362), 'Spring Street Northwest', 'Linden Avenue Northwest'),
               ], sim=True,   # (Spring Street now ends at Pine, in the Spring-Techwood Connector)
         streets=[('Linden Way', 0.13, [(22, 180), (465, 180)]),
                  ('West Linden Avenue', 0.13, [(22, 362), (800, 362)]),
                  ('Moody Place', 0.13, [(22, 510), (345, 510)]),
                  ('West Merritts Avenue', 0.13, [(22, 655), (465, 655)]),
                  ('Baltimore Place', 0.13, [(465, 868), (800, 868)]),
                  ('Spring Street', 0.13, [(465, 12), (465, 995)]),
                  ('Williams Street', 0.13, [(22, 12), (22, 995)])]),
    # 1899, sheet 109: the campus alone. Its Third Street is not to scale (the open ground north
    # of the buildings is shortened), so the panel is placed roughly by Cherry and Fowler Streets
    # and fitted on the 1911 outlines of the same brick buildings (ICP).
    dict(ed=1899, vol='81899', name='01378_1899-0109', crop=(0, 0, 4100, 3950),
         ctrl=[(378, 2180, -65.4, -6), (3634, 2180, 96.2, -6), (378, 3180, -65.4, 43.6)],
         fit_to='01378_01_1911-0058'),
]

# colours (OpenCV HSV: hue 0-180)
def masks(im):
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.int16)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    return dict(
        brick=((h >= 160) | (h <= 7)) & (s > 32) & (v > 110),
        frame=(h >= 18) & (h <= 32) & (s > 75) & (v > 120),
        fireproof=(h >= 8) & (h <= 17) & (s > 55) & (v > 80),
        stone=(h >= 85) & (h <= 125) & (s > 35) & (v > 90),
    )


def get(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                return r.read()
        except Exception as e:
            print('  retry', e, file=sys.stderr)
            time.sleep(10 * (attempt + 1))
    raise RuntimeError('gave up: ' + url)


def fetch(sh):
    os.makedirs(CACHE, exist_ok=True)
    x0, y0, x1, y1 = sh['crop']
    fn = os.path.join(CACHE, f"{sh['name']}_{x0}_{y0}_{x1}_{y1}.jpg")
    if not os.path.exists(fn):
        base = IIIF.format(vol=sh['vol'], name=sh['name'])
        open(fn, 'wb').write(get(f'{base}/{x0},{y0},{x1 - x0},{y1 - y0}/pct:{int(K * 100)}/0/default.jpg'))
        time.sleep(2)
    return cv2.imread(fn)


# ------------------------------------------------------------------ streets of today
OSM = json.load(open(os.path.join(ROOT, 'gatech', 'data', 'osm.json')))
SC = OSM['scale']


def crossing(a, b):
    A = [[(x / SC, z / SC) for x, z in r['p']] for r in OSM['roads'] if r.get('name') == a]
    B = [[(x / SC, z / SC) for x, z in r['p']] for r in OSM['roads'] if r.get('name') == b]
    for P in A:
        for Q in B:
            for i in range(len(P) - 1):
                for j in range(len(Q) - 1):
                    (x1, y1), (x2, y2) = P[i], P[i + 1]
                    (x3, y3), (x4, y4) = Q[j], Q[j + 1]
                    d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
                    if abs(d) < 1e-9:
                        continue
                    t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d
                    u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / d
                    if 0 <= t <= 1 and 0 <= u <= 1:
                        return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))
    raise SystemExit(f'no crossing of {a} and {b}')


def affine(src, dst):
    """Least-squares affine [2x3] taking src (n, 2) to dst (n, 2)."""
    src, dst = np.asarray(src, float), np.asarray(dst, float)
    A = np.hstack([src, np.ones((len(src), 1))])
    M, *_ = np.linalg.lstsq(A, dst, rcond=None)
    return M.T


def apply(M, pts):
    pts = np.asarray(pts, float)
    return pts @ M[:, :2].T + M[:, 2]


# ------------------------------------------------------------------ outlines
def outlines(im, border=40):
    """[(class, ring in fetched px, area px)] of the coloured fills."""
    out = []
    H, W = im.shape[:2]
    for cls, m in masks(im).items():
        m = m.astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7)))
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5)))
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for c in cs:
            a = cv2.contourArea(c)
            if a < 500:              # under ~5 m2: privies, chimneys, lettering
                continue
            x, y, w, h = cv2.boundingRect(c)
            if x < border or y < border or x + w > W - border or y + h > H - border:
                continue             # the binding and the sheet's edge
            r = cv2.approxPolyDP(c, 2.5, True)[:, 0, :]
            if len(r) >= 3:
                out.append((cls, r.astype(float), a))
    return out


def boundary(rings, step=0.5):
    pts = []
    for r in rings:
        r = np.asarray(r, float)
        for a, b in zip(r, np.roll(r, -1, 0)):
            n = max(1, int(math.hypot(*(b - a)) / step))
            pts += [a + (b - a) * k / n for k in range(n)]
    return np.array(pts)


def similarity(src, dst):
    """Least-squares similarity (Umeyama) taking src to dst, as a 2x3 matrix."""
    ms, md = src.mean(0), dst.mean(0)
    A, B = src - ms, dst - md
    U, S, Vt = np.linalg.svd(B.T @ A)
    D = np.diag([1, np.sign(np.linalg.det(U @ Vt))])
    R = U @ D @ Vt
    sc = (S * np.diag(D)).sum() / (A ** 2).sum()
    M = np.zeros((2, 3)); M[:, :2] = sc * R; M[:, 2] = md - sc * R @ ms
    return M


def icp(M, src_rings, dst_rings, it=30, reject=(8, 3)):
    """Refine M (sheet px -> frame) so the src outlines sit on the dst outlines."""
    P, Q = boundary(src_rings, 4), boundary(dst_rings)
    tree = cKDTree(Q)
    for k in range(it):
        X = apply(M, P)
        d, j = tree.query(X)
        lim = reject[0] if k < it // 2 else reject[1]
        ok = d < lim
        if ok.sum() < 20:
            break
        # compose: a similarity in the frame applied after M
        S = similarity(X[ok], Q[j[ok]])
        M = np.vstack([S, [0, 0, 1]])[:2] @ np.vstack([M, [0, 0, 1]])
    X = apply(M, P); d, _ = tree.query(X)
    return M, float(np.median(d[d < reject[1]])) if (d < reject[1]).any() else None, float((d < reject[1]).mean())


def area(r):
    r = np.asarray(r); x, y = r[:, 0], r[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


class Grid:
    """Catalogue outlines rasterized at 0.5 m, to measure overlaps."""
    def __init__(self, recs, lo, hi, res=0.5):
        self.lo, self.res = np.asarray(lo, float), res
        self.W, self.H = int((hi[0] - lo[0]) / res) + 1, int((hi[1] - lo[1]) / res) + 1
        self.recs = recs
        self.lab = np.zeros((self.H, self.W), np.int32)       # one label per pixel: the smallest record wins
        for k in sorted(range(len(recs)), key=lambda k: -recs[k]['area']):
            cv2.fillPoly(self.lab, [self.px(recs[k]['ring'])], k + 1)

    def px(self, ring):
        return np.round((np.asarray(ring, float) - self.lo) / self.res).astype(np.int32)

    def mask(self, ring):
        m = np.zeros((self.H, self.W), np.uint8)
        cv2.fillPoly(m, [self.px(ring)], 1)
        return m.astype(bool)

    def overlaps(self, ring):
        """{record index: share of `ring` it covers}"""
        m = self.mask(ring); n = max(1, int(m.sum()))
        ids, cnt = np.unique(self.lab[m], return_counts=True)
        return {int(i) - 1: c / n for i, c in zip(ids, cnt) if i > 0}


TOPO, PROJECTS = [], []


def topo_at(ed, ring):
    """The share of an outline filled with building ink on a USGS edition, and of the tint round it."""
    H, W = ed['solid'].shape
    r = np.round(np.asarray(ring, float) - [ed['x0'], ed['z0']]).astype(np.int32)
    bx0, bz0 = np.maximum(r.min(0) - 25, 0); bx1, bz1 = np.minimum(r.max(0) + 26, [W, H])
    m = np.zeros((bz1 - bz0, bx1 - bx0), np.uint8)
    cv2.fillPoly(m, [r - [bx0, bz0]], 1)
    if m.sum() == 0:
        return 0.0, 1.0
    e = cv2.erode(m, np.ones((3, 3), np.uint8)) if m.sum() > 150 else m
    if e.sum() < 6:
        e = m
    ring_m = cv2.dilate(m, np.ones((41, 41), np.uint8)).astype(bool) & ~cv2.dilate(m, np.ones((13, 13), np.uint8)).astype(bool)
    win = (slice(bz0, bz1), slice(bx0, bx1))
    return float(ed['solid'][win][e.astype(bool)].mean()), float(ed['tint'][win][ring_m].mean())


def main():
    cat_fn = next((a for a in sys.argv[1:] if not a.startswith('--')), None)
    debug = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    if not cat_fn:
        sys.exit(__doc__)
    cat = json.load(open(cat_fn))
    global TOPO
    sys.path.insert(0, os.path.join(ROOT, 'tools'))
    import gen_topo
    T = gen_topo.load('gatech')
    TOPO = [dict(year=e['year'], solid=e['solid'], tint=e['tint'], x0=T['x0'], z0=T['z0']) for e in T['E']]
    # the housing projects' sites: the hull of their buildings (Techwood Homes, Clark Howell Homes)
    global PROJECTS
    PROJECTS = []
    for key, nm in (('Techwood Homes', 'Techwood Homes'), ('Clark Howell Homes', 'Clark Howell Homes')):
        P = [r for r in cat if (r['name'] or '').startswith(key) and r.get('ring')]
        if P:
            pts = np.vstack([np.asarray(r['ring'], np.float32) for r in P])
            PROJECTS.append((min(r['built'] for r in P), nm, cv2.convexHull(pts)))
    rep = ['# Sanborn fire-insurance maps: buildings of 1899 and 1911', '']
    done = {}
    for sh in SHEETS:
        im = fetch(sh)
        x0, y0 = sh['crop'][:2]
        src, dst = [], []
        for c in sh['ctrl']:
            px, py = (c[0] - x0) * K, (c[1] - y0) * K
            p = crossing(c[2], c[3]) if isinstance(c[2], str) else (c[2], c[3])
            src.append((px, py)); dst.append(p)
        M = similarity(np.asarray(src, float), np.asarray(dst, float)) if sh.get('sim') else affine(src, dst)
        res = np.hypot(*(apply(M, src) - np.asarray(dst)).T)
        O = outlines(im)
        line = f"{sh['ed']} {sh['name']}: control residuals {', '.join(f'{v:.1f}' for v in res)} m"
        if sh.get('fit_to'):
            ref = done[sh['fit_to']]
            M, med, share = icp(M, [r for c, r, _ in O if c == 'brick'],
                                [apply(ref['M'], r) for c, r, _ in ref['O'] if c == 'brick'])
            line += f"; fitted on {sh['fit_to']}'s brick outlines: median {med:.1f} m ({share:.0%} of the outline within 3 m)"
        line += f"; {len(O)} outlines ({', '.join(f'{k} {sum(1 for o in O if o[0] == k)}' for k in ('brick', 'frame', 'fireproof', 'stone'))})"
        print(line, file=sys.stderr); rep.append('- ' + line)
        sh['M'], sh['O'] = M, O
        done[sh['name']] = sh
        if debug:
            draw(sh, cat, os.path.join(debug, sh['name'] + '.png'))

    # the catalogue's outlines (not parts, not the schematic neighbourhoods)
    recs = [r for r in cat if not r['partOf'] and not r.get('hidden') and r.get('ring') and len(r['ring']) >= 3]
    for r in recs:
        r['area'] = area(r['ring'])
    allp = np.vstack([apply(sh['M'], o[1]) for sh in SHEETS for o in sh['O']])
    G = Grid(recs, allp.min(0) - 50, allp.max(0) + 50)

    eds = sorted({sh['ed'] for sh in SHEETS})
    seen, lost, conflicts, matched = {}, [], [], []
    for ed in eds:
        for sh in [s for s in SHEETS if s['ed'] == ed]:
            for cls, ring, a in sh['O']:
                R = apply(sh['M'], ring)
                A = area(R)
                if A < 6:
                    continue
                ov = G.overlaps(R)
                # a building of today (or a recorded lost one) under most of the outline, of
                # about its size: the same building
                best = max(ov, key=ov.get) if ov else None
                same = best is not None and ov[best] >= 0.5 and A >= 0.3 * recs[best]['area'] and recs[best]['area'] >= 0.3 * A
                if same:
                    r = recs[best]
                    if r['undated']:
                        seen[r['id']] = min(seen.get(r['id'], 9999), ed)
                        matched.append((ed, r['id'], r['name'], 'undated: stood by ' + str(ed)))
                        continue
                    if r['built'] <= ed + 1:
                        matched.append((ed, r['id'], r['name'], f"recorded {r['built']}"))
                        continue
                    # a recorded year after the map: the map's building is a predecessor
                    conflicts.append((ed, r['id'], r['name'], r['built'], r['src'][:60], round(A)))
                lost.append(dict(ed=ed, sheet=sh['name'], mat=cls, ring=[[round(x, 1), round(z, 1)] for x, z in R], area=round(A)))

    # one record per building across the editions: a 1911 outline on a 1899 one is the same
    for L in lost:
        L['eds'] = [L['ed']]
    by = {}
    for L in [l for l in lost if l['ed'] == 1899]:
        m = G.mask(L['ring']); n = m.sum()
        for M2 in [l for l in lost if l['ed'] == 1911]:
            m2 = G.mask(M2['ring']); inter = (m & m2).sum()
            if inter >= 0.5 * min(n, m2.sum()) and not M2.get('was'):
                M2['was'] = True; M2['eds'] = [1899, 1911]; L['dup'] = True
                break
    covered1911 = np.zeros((G.H, G.W), bool)
    for sh in [s for s in SHEETS if s['ed'] == 1911]:
        x0c, y0c, x1c, y1c = sh['crop']
        w, h = (x1c - x0c) * K, (y1c - y0c) * K
        covered1911 |= G.mask(apply(sh['M'], [(0, 0), (w, 0), (w, h), (0, h)]))
    out = []
    for L in lost:
        if L.get('dup'):
            continue
        last = L['eds'][-1]
        # gone: the first building recorded on its ground after the map (from its year), and
        # for a 1899 building on ground the 1911 map covers without it, by 1911
        ov = G.overlaps(L['ring'])
        later = [(recs[k]['built'], recs[k]['name'] or recs[k]['id']) for k, f in ov.items()
                 if f >= 0.2 and recs[k]['built'] > last and recs[k]['built'] < 9000 and not recs[k]['undated']]
        gone, why = (min(later)[0], min(later)[1]) if later else (None, '')
        if last == 1899:
            m = G.mask(L['ring'])
            if m.sum() and covered1911[m].mean() > 0.8 and (gone is None or gone > 1911):
                gone, why = 1911, 'not on the 1911 map'
        # a housing project cleared its whole site: a house within it was gone by the project's year
        if gone is None or gone > 1936:
            for yr, nm, hull in PROJECTS:
                c = np.asarray(L['ring']).mean(0)
                if yr > last and cv2.pointPolygonTest(hull, (float(c[0]), float(c[1])), True) > -10 and (gone is None or yr < gone):
                    gone, why = yr, f'its site was cleared for {nm} ({yr})'
        # the USGS maps (1954-1983): a building they draw in its place still stood then; blocks
        # they tint as built up still stood as a neighbourhood (the tint leaves out single houses)
        usgs, tinted = [], []
        if gone is None or gone > TOPO[0]['year']:
            for ed in TOPO:
                if gone is not None and ed['year'] >= gone:
                    break
                fill, tint = topo_at(ed, L['ring'])
                if fill >= 0.6:
                    usgs.append(ed['year'])
                elif tint >= 0.5 and ed is TOPO[0]:
                    # (only the 1954 survey: the photorevisions kept the old tint)
                    tinted.append(ed['year'])
                elif fill <= 0.12 and tint <= 0.15 and L['area'] >= 500:
                    gone, why = ed['year'], f"not on the USGS map of {ed['year']}"
                    break
                else:
                    break                    # a house on clear ground: the map may leave it out
        out.append(dict(id=f"sb{len(out) + 1}", ring=L['ring'], eds=L['eds'], mat=L['mat'], area=L['area'],
                        gone=gone, goneWhy=why, usgs=usgs, tint=tinted, sheet=L['sheet']))

    # ---------------------------------------------------------------- old streets
    # today's streets (to leave out an old street still there)
    today = []
    for r in OSM['roads']:
        if r.get('c') in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk', 'service', 'living_street') and not r.get('tunnel'):
            today.append(np.array([(x / SC, z / SC) for x, z in r['p']]))
    tq = cKDTree(np.vstack([boundary([t], 2) if len(t) > 1 else t for t in today]))
    ends = [(o, o['gone'] or max([o['eds'][-1]] + o['usgs'] + o['tint']) + 1) for o in out]
    centres = np.array([np.asarray(o['ring']).mean(0) for o, _ in ends]) if ends else np.zeros((0, 2))
    ctree = cKDTree(centres)
    streets, srep = [], []
    for sh in SHEETS:
        x0c, y0c = sh['crop'][:2]
        for name, k, pts in sh.get('streets', []):
            px = [((x / k - x0c) * K, (y / k - y0c) * K) for x, y in pts]
            P = apply(sh['M'], px)
            line = np.vstack([P[i] + (P[i + 1] - P[i]) * t for i in range(len(P) - 1) for t in np.linspace(0, 1, 40)])
            d, _ = tq.query(line)
            if (d < 7).mean() >= 0.7:
                srep.append(f"- {sh['ed']} {name}: still there ({(d < 7).mean():.0%} within 7 m of a street of today)")
                continue
            # gone: the first building recorded across it, or a housing project's site over most of it
            gone, why = None, ''
            for r in recs:
                if r['undated'] or r['built'] <= sh['ed'] or r['built'] > 9000:
                    continue
                ring = np.asarray(r['ring'], np.float32)
                if ring[:, 0].max() < line[:, 0].min() - 1 or ring[:, 0].min() > line[:, 0].max() + 1 or ring[:, 1].max() < line[:, 1].min() - 1 or ring[:, 1].min() > line[:, 1].max() + 1:
                    continue
                inside = sum(cv2.pointPolygonTest(ring, (float(x), float(z)), False) >= 0 for x, z in line)
                step = np.hypot(*(line[1] - line[0]))
                if inside * step >= 6 and (gone is None or r['built'] < gone):
                    gone, why = r['built'], r['name'] or 'a building'
            for yr, nm, hull in PROJECTS:
                inside = np.mean([cv2.pointPolygonTest(hull, (float(x), float(z)), True) > -10 for x, z in line])
                if inside >= 0.5 and yr > sh['ed'] and (gone is None or yr < gone):
                    gone, why = yr, nm
            # while the buildings along it stand, at least
            near = set(j for q in ctree.query_ball_point(line, 30) for j in q)
            along = max([ends[j][1] for j in near], default=sh['ed'] + 1)
            end = min(gone, along) if gone and along < gone and False else (gone or along)
            w = 5 if 'Alley' in name else 12 if 'Avenue' in name else 10
            # only the stretches away from today's streets (where it is still there, it is drawn)
            away = d >= 7
            runs, i = [], 0
            while i < len(line):
                if not away[i]:
                    i += 1; continue
                j = i
                while j + 1 < len(line) and away[j + 1]:
                    j += 1
                seg = line[i:j + 1]
                if np.hypot(*(seg[-1] - seg[0])) >= 15 or len(seg) > 1 and np.sum(np.hypot(*np.diff(seg, axis=0).T)) >= 15:
                    keep = [seg[0]] + [seg[q] for q in range(4, len(seg) - 1, 4)] + [seg[-1]]
                    runs.append(keep)
                i = j + 1
            for run in runs:
                streets.append(dict(name=name, p=[[round(float(x), 1), round(float(z), 1)] for x, z in run], w=w, ed=sh['ed'], gone=int(end), why=why))
            srep.append(f"- {sh['ed']} {name}: {'gone by ' + str(gone) + ' (' + why + ')' if gone else 'shown while the buildings along it stand, to ' + str(end - 1)}")

    json.dump(dict(source='Sanborn Fire Insurance Maps of Atlanta, 1899 and 1911 (volume 1), Library of Congress, Geography and Map Division. Made by tools/gen_sanborn.py.',
                   editions=eds, seen=seen, streets=streets,
                   lost=[{k: v for k, v in o.items() if k not in ('sheet', 'area')} for o in out]),
              open(OUT, 'w'), separators=(',', ':'))
    rep += ['', f'## Buildings of today on the maps ({len(seen)} undated now dated "standing by"; {len(matched)} matches in all)', '']
    rep += [f'- {ed}: {n or i} ({w})' for ed, i, n, w in matched]
    rep += ['', f'## On the map, but sources date the building there later ({len(conflicts)}; drawn as a predecessor)', '']
    rep += [f'- {ed}: {n or i}, recorded {b} ({s}); the map\'s outline {a} m²' for ed, i, n, b, s, a in conflicts]
    nog = sum(1 for o in out if o['gone'] is None)
    rep += ['', f'## Demolished buildings ({len(out)}; {nog} with no later building on their ground)', '']
    from collections import Counter
    rep += [f"- {k}: {v}" for k, v in Counter((o['eds'][0], o['mat']) for o in out).items()]
    rep += ['', 'Their ends: ' + ', '.join(f'{k}: {v}' for k, v in Counter(o['goneWhy'] or ('on a USGS map, then not recorded' if o['usgs'] else 'not recorded') for o in out).most_common(8)) + ' (and the buildings recorded on their ground)']
    rep += [f"On the USGS maps after 1911: {sum(1 for o in out if o['usgs'])}; in blocks still tinted built-up: {sum(1 for o in out if o['tint'] and not o['usgs'])}"]
    rep += ['', f'## Streets of 1911 ({len(streets)} gone since)', ''] + srep
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    open(REPORT, 'w').write('\n'.join(rep) + '\n')
    print(f'{len(seen)} dated by the maps, {len(out)} demolished ({nog} gone year unknown), {len(conflicts)} conflicts -> {os.path.relpath(OUT, ROOT)}', file=sys.stderr)


def draw(sh, cat, fn, ppm=3):
    M, O = sh['M'], sh['O']
    P = [apply(M, r) for _, r, _ in O]
    allp = np.vstack(P)
    lo, hi = allp.min(0) - 20, allp.max(0) + 20
    W, H = int((hi[0] - lo[0]) * ppm), int((hi[1] - lo[1]) * ppm)
    img = np.full((H, W, 3), 255, np.uint8)
    T = lambda pts: np.round((np.asarray(pts) - lo) * ppm).astype(np.int32)
    for r in OSM['roads']:
        if r.get('c') in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk'):
            cv2.polylines(img, [T([(x / SC, z / SC) for x, z in r['p']])], False, (200, 200, 200), 6)
    for r in cat:
        if r['partOf'] or r.get('hidden'):
            continue
        ring = np.asarray(r['ring'])
        if ring[:, 0].max() < lo[0] or ring[:, 0].min() > hi[0] or ring[:, 1].max() < lo[1] or ring[:, 1].min() > hi[1]:
            continue
        col = (60, 60, 200) if r['built'] <= sh['ed'] and not r['undated'] else (160, 160, 160)
        cv2.polylines(img, [T(ring)], True, col, 2)
    colr = dict(brick=(150, 120, 255), frame=(0, 200, 255), fireproof=(0, 90, 160), stone=(255, 120, 0))
    for (cls, _, _), p in zip(O, P):
        ov = img.copy(); cv2.fillPoly(ov, [T(p)], colr[cls]); img = cv2.addWeighted(ov, 0.45, img, 0.55, 0)
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    cv2.imwrite(fn, img)


if __name__ == '__main__':
    main()
