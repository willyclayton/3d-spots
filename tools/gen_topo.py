#!/usr/bin/env python3
"""Date a spot's buildings from the USGS historical topographic maps.

The 1:24,000 quadrangle maps (1954 and the photorevised editions of 1968,
1973 and 1983 for Georgia Tech) draw every building on the campus as a solid
black shape (purple for the ones a photorevision added). Built-up
neighbourhoods are a pink or purple tint with only landmark buildings
(schools, churches, big halls) drawn. So, for each edition:

  * a building of today whose outline is filled on the map, in the same
    shape, stood by that edition's year;
  * one whose ground is clear, outside the tint, did not stand then;
  * a filled shape that matches nothing standing now is a building since
    demolished: its outline comes from the map.

This tool:
  1. downloads each edition's GeoTIFF (tools/.topo-cache) and resamples it
     into the spot's frame at 1 m per pixel (x east, z south);
  2. shifts each edition (up to 40 m) to fit the outlines of buildings whose
     years are recorded in sources (from tools/dump_catalog.mjs);
  3. writes <site>/data/topo.json:
       seen:  { osm id: [first edition showing it, last edition clearly
                without it or 0] }  for buildings with evidence
       lost:  [ { id, ring, editions: [shown on], before: edition without it
                or 0, goneBy: next edition without it or 0 } ]
     and prints a report: map evidence against the recorded years (to check
     the sources), and the lost shapes (for review: add a point of each
     real one to `keep` in SITES; the shapes not kept are left out).

Needs numpy, pillow, pyproj and opencv-python-headless.
Map source: U.S. Geological Survey, Historical Topographic Map Collection.

Usage:  python3 tools/gen_topo.py gatech [--debug outdir]
"""
import json, math, os, subprocess, sys
import numpy as np
from PIL import Image
import cv2
from pyproj import CRS, Transformer

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUCKET = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Maps/HistoricalTopo/GeoTIFF/'

SITES = {
    'gatech': dict(
        lat0=33.77263, lon0=-84.39477,               # Tech Tower
        crop=(-2100, -2300, 1800, 2500),              # x0 z0 x1 z1 (m): the mapped area, to the quadrangle's south edge (33.75)
        editions=[
            (1954, 'GA/GA_Bolton_245093_1954_24000_geo.tif', 'Bolton, Ga. (1954)'),
            (1968, 'GA/GA_Northwest Atlanta_246559_1954_24000_geo.tif', 'Northwest Atlanta, Ga. (1954, photorevised 1968)'),
            (1973, 'GA/GA_Northwest Atlanta_246560_1954_24000_geo.tif', 'Northwest Atlanta, Ga. (1954, photorevised 1968 and 1973)'),
            (1983, 'GA/GA_Northwest Atlanta_246553_1954_24000_geo.tif', 'Northwest Atlanta, Ga. (1954, photorevised 1983)'),
        ],
        # the demolished buildings, checked one by one on the maps (a point inside each, and
        # what the map says it was: a cross on it marks a church); every other leftover shape
        # (lettering, railway ties, dashed road edges, slivers between buildings) is left out.
        # Run with --debug and look at sheet*.png to review a new site.
        keep=[
            (-552, -686, 'church'), (-1198, -518, 'church'), (-1043, 506, 'church'), (926, 165, 'church'), (870, -310, 'church'),
            (-1240, -369, ''), (-1237, -327, ''), (26, -111, ''), (70, -88, ''), (-178, -21, ''),
            (-138, 46, ''), (-118, 48, ''), (972, 169, ''), (-701, 581, ''),
            (290, -745, ''), (-225, -843, ''), (-322, -785, ''), (-299, -752, ''), (-650, -741, ''),
            (-135, -726, ''), (-708, -691, ''), (-91, -646, ''), (-131, -519, ''),
            # the lost buildings in the history (history.js LOST, `map:`)
            (-240, -215, 'Hightower'), (233, -96, 'Naval Armory'), (-39, -14, 'Shop'),
            (-345, -661, 'Neely'), (178, -100, 'Heisman'), (72, 9, 'Knowles'),
        ],
        # areas whose shapes are drawn another way (the stadium's stands, stand by stand)
        skip=[(95, -62, 268, 140)],
    ),
}
MLAT = 110857.0


# ------------------------------------------------------------------ the maps
def fetch(path, cache):
    os.makedirs(cache, exist_ok=True)
    fn = os.path.join(cache, os.path.basename(path))
    if not (os.path.exists(fn) and os.path.getsize(fn) > 100000):
        subprocess.run(['curl', '-sS', '--fail', '--max-time', '600', '-o', fn, BUCKET + path.replace(' ', '%20')], check=True)
    return fn


def geotiff(fn):
    """The map's projection from its GeoTIFF keys (polyconic NAD27 or UTM-like WGS84)."""
    im = Image.open(fn); t = im.tag_v2
    keys = list(t.get(34735)); dbl = list(t.get(34736, []))
    gk = {}
    for i in range(4, len(keys), 4):
        k, loc, cnt, off = keys[i:i + 4]
        gk[k] = off if loc == 0 else (dbl[off:off + cnt] if loc == 34736 else None)
    tie = t.get(33922); sc = t.get(33550)
    nad27 = gk.get(2048) == 4267
    datum = '+ellps=clrk66 +towgs84=-8,160,176,0,0,0,0' if nad27 else '+datum=WGS84'
    proj = 'poly' if gk.get(3075) == 22 else 'tmerc +k=1'
    crs = CRS.from_proj4(f'+proj={proj} +lat_0={gk[3081][0]} +lon_0={gk[3080][0]} +x_0=0 +y_0=0 {datum} +units=m +no_defs')
    return im, crs, tie[3], tie[4], sc[0], sc[1]


def resample(fn, S):
    """The map as an RGB array in the spot's frame, 1 m per pixel."""
    im, crs, tx, ty, sx, sy = geotiff(fn)
    x0, z0, x1, z1 = S['crop']
    mlon = 111319.5 * math.cos(math.radians(S['lat0']))
    X, Z = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(z0, z1) + 0.5)
    E, N = Transformer.from_crs('EPSG:4326', crs, always_xy=True).transform(S['lon0'] + X / mlon, S['lat0'] - Z / MLAT)
    a = np.asarray(im.convert('RGB'))
    ci = np.clip(np.round((E - tx) / sx).astype(int), 0, a.shape[1] - 1)
    ri = np.clip(np.round((ty - N) / sy).astype(int), 0, a.shape[0] - 1)
    return a[ri, ci]


def inks(a):
    """Building ink (black, or purple for photorevision) and the built-up tint."""
    a = a.astype(np.int16); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b)
    black = (mx < 120) & (mx - mn < 70)
    purple = (g < 120) & (r > 110) & (b > 80) & (r - g > 60) & (b - g > 30)
    tint = (r - g > 12) & (mx > 150)
    return black | purple, tint


def shifted(m, dx, dz):
    return np.roll(np.roll(m, -dz, 0), -dx, 1)


DISK = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


# -------------------------------------------------------------- footprints
def raster(rings_list, shape, x0, z0):
    """Fill outlines ([outer, *holes] per polygon) into a mask."""
    m = np.zeros(shape, np.uint8)
    for poly in rings_list:
        outer = np.round(np.array(poly[0]) - [x0, z0]).astype(np.int32)
        cv2.fillPoly(m, [outer], 1)
        for h in poly[1:]:
            cv2.fillPoly(m, [np.round(np.array(h) - [x0, z0]).astype(np.int32)], 0)
    return m.astype(bool)


def load(site):
    """Each edition resampled into the frame and shifted onto the outlines of buildings that
    sources say stood then: the catalogue, today's outlines and [{year, ink (solid), tint, ...}].
    (Also used by gen_sanborn.py, to see when a building of the Sanborn maps was gone.)"""
    S = SITES[site]
    x0, z0, x1, z1 = S['crop']; W, H = x1 - x0, z1 - z0
    cache = os.path.join(ROOT, 'tools', '.topo-cache')
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json'))); sc = osm['scale']
    cat = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'dump_catalog.mjs'), site], check=True, capture_output=True).stdout)
    byid = {r['id']: r for r in cat}

    # today's outlines in the frame (buildings; parts share their building's dates)
    blds = []
    for b in osm['buildings']:
        polys = [[[(x / sc, z / sc) for x, z in ring] for ring in p] for p in b['polys']]
        xs = [p[0] for poly in polys for p in poly[0]]; zs = [p[1] for poly in polys for p in poly[0]]
        bb = (int(min(xs)) - 30, int(min(zs)) - 30, int(max(xs)) + 31, int(max(zs)) + 31)
        if bb[0] < x0 or bb[1] < z0 or bb[2] > x1 or bb[3] > z1: continue
        blds.append(dict(id=b['id'], polys=polys, bb=bb, rec=byid.get(b['id'])))
    allfp = raster([p for b in blds for p in b['polys']], (H, W), x0, z0).astype(np.uint8)
    allfp_d = cv2.dilate(allfp, DISK(4)).astype(bool)
    # each outline in its window: the outline, eroded (for map misfit), dilated, and a ring round it
    for b in blds:
        bx0, bz0, bx1, bz1 = b['bb']
        m = raster(b['polys'], (bz1 - bz0, bx1 - bx0), bx0, bz0).astype(np.uint8)
        b['area'] = int(m.sum())
        e = cv2.erode(m, DISK(2)) if b['area'] > 150 else m
        if e.sum() < 6: e = m
        b['m'], b['e'], b['d'] = m.astype(bool), e.astype(bool), cv2.dilate(m, DISK(4)).astype(bool)
        b['ring'] = cv2.dilate(m, DISK(20)).astype(bool) & ~cv2.dilate(m, DISK(6)).astype(bool)
        b['win'] = (slice(bz0 - z0, bz1 - z0), slice(bx0 - x0, bx1 - x0))

    def sourced_standing(r, year):
        return r and not r['undated'] and not r['nbhd'] and not r['lost'] and r['built'] < year < r['gone']

    E = []
    for year, path, title in S['editions']:
        ink, tint = inks(resample(fetch(path, cache), S))
        # fit: the outlines of buildings that sources say stood then, first all of them,
        # then only those outside the tint (in the tint the map leaves most buildings out)
        def fit(ref):
            best = (-1, 0, 0)
            for dz in range(-40, 41, 2):
                for dx in range(-40, 41, 2):
                    v = shifted(ink, dx, dz)[ref].mean()
                    if v > best[0]: best = (v, dx, dz)
            b0 = best
            for dz in range(b0[2] - 2, b0[2] + 3):
                for dx in range(b0[1] - 2, b0[1] + 3):
                    v = shifted(ink, dx, dz)[ref].mean()
                    if v > best[0]: best = (v, dx, dz)
            return best
        refs = [b for b in blds if sourced_standing(b['rec'], year) and b['rec']['campus']]
        ref = np.zeros((H, W), bool)
        for b in refs: ref[b['win']] |= b['e']
        best = fit(ref)
        t1 = shifted(tint, best[1], best[2])
        ref = np.zeros((H, W), bool)
        for b in refs:
            if t1[b['win']][b['ring']].mean() <= 0.3: ref[b['win']] |= b['e']
        best = fit(ref)
        _, dx, dz = best
        ink = shifted(ink, dx, dz); tint = shifted(tint, dx, dz)
        # solid shapes only: lines, contours and small lettering are opened away
        solid = cv2.morphologyEx(ink.astype(np.uint8), cv2.MORPH_OPEN, DISK(2))
        n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, connectivity=8)
        outside = np.bincount(lab[~allfp_d], minlength=n)    # each shape's pixels off today's outlines
        outside[0] = 0
        print(f'{year}: shift {dx:+d} {dz:+d} m, fit {best[0]:.2f} on {int(ref.sum())} px', file=sys.stderr)
        E.append(dict(year=year, title=title, solid=solid.astype(bool), lab=lab, stats=stats, outside=outside, tint=tint, shift=(dx, dz)))
    return dict(S=S, x0=x0, z0=z0, W=W, H=H, cache=cache, osm=osm, cat=cat, byid=byid, blds=blds,
                allfp=allfp, allfp_d=allfp_d, sourced_standing=sourced_standing, E=E)


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else 'gatech'
    debug = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    L = load(site)
    S, x0, z0, W, H, cache, osm, cat, byid, blds, allfp, allfp_d, sourced_standing, E = (L[k] for k in (
        'S', 'x0', 'z0', 'W', 'H', 'cache', 'osm', 'cat', 'byid', 'blds', 'allfp', 'allfp_d', 'sourced_standing', 'E'))

    # ---------------------------------------------------- today's buildings
    for b in blds:
        b['st'] = []
        for ed in E:
            w = b['win']
            sol = ed['solid'][w]; lab = ed['lab'][w]
            fill = float(sol[b['e']].mean())
            tint = float(ed['tint'][w][b['ring']].mean())
            ids = np.unique(lab[b['e'] & sol]); ids = ids[ids > 0]
            spill = float(ed['outside'][ids].sum()) / max(1, int((np.isin(lab, ids) & b['d']).sum())) if len(ids) else 0
            # absent only where the map draws everything: well clear of the tint, and not a
            # house-sized building (the 1954 map leaves out the Chi Phi house of 1929 by campus)
            st = 'P' if (fill >= 0.6 and spill <= 0.35) or (fill >= 0.85 and spill <= 0.5) else 'A' if fill <= 0.12 and tint <= 0.15 and b['area'] >= 500 else '?'
            b['st'].append(st); b.setdefault('dbg', []).append((round(fill, 2), round(spill, 2), round(tint, 2)))
    seen, report = {}, []
    for b in blds:
        st = b['st']; r = b['rec']
        if 'P' not in st: continue
        i = st.index('P')
        if 'A' in st[i:]: report.append(('gone again', b['id'], r and r['name'], st)); continue
        before = next((E[j]['year'] for j in range(i - 1, -1, -1) if st[j] == 'A'), 0)
        if r and not r['undated'] and not r['nbhd']:
            # check the sources against the maps
            if r['built'] >= E[i]['year'] and r['built'] < 9000:
                report.append(('on the map before its recorded year', b['id'], r['name'], r['built'], E[i]['year'], b['dbg'][i]))
            if before and r['built'] < before:
                report.append(('missing from a map after its recorded year', b['id'], r['name'], r['built'], before))
            continue
        seen[b['id']] = [E[i]['year'], before]

    # --------------------------------------------------- demolished buildings
    shapes = []
    for k, ed in enumerate(E):
        year = ed['year']
        stand = np.zeros((H, W), np.uint8)
        for b in blds:
            r = b['rec']
            # ink on the ground of a building that sources date later is its predecessor, not it
            later = r and not r['undated'] and not r['nbhd'] and not r['lost'] and r['built'] >= year
            if (b['st'][k] == 'P' and not later) or sourced_standing(r, year): stand[b['win']] |= b['m'].astype(np.uint8)
        stand = cv2.dilate(stand, DISK(4)).astype(bool)
        left = (ed['solid'] & ~stand).astype(np.uint8)
        left = cv2.morphologyEx(left, cv2.MORPH_OPEN, DISK(2))
        n, lab, stats, _ = cv2.connectedComponentsWithStats(left, connectivity=8)
        dist = cv2.distanceTransform(left, cv2.DIST_L2, 3)
        thick = np.zeros(n); np.maximum.at(thick, lab.ravel(), dist.ravel())
        for c in range(1, n):
            a = stats[c, cv2.CC_STAT_AREA]
            if a < 100 or thick[c] < 4: continue            # at least 8 m across: no lettering
            bx, bz, bw, bh = stats[c, :4]
            m = lab[bz:bz + bh, bx:bx + bw] == c
            cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            (_, _), (rw, rh), _ = cv2.minAreaRect(max(cs, key=cv2.contourArea))
            if a / max(1, rw * rh) < 0.55 or max(rw, rh) > 6 * max(1, min(rw, rh)): continue   # boxy, not a road
            cx, cz = bx + bw / 2 + x0, bz + bh / 2 + z0
            if any(q[0] < cx < q[2] and q[1] < cz < q[3] for q in S.get('skip', [])): continue
            if bx <= 1 or bz <= 1 or bx + bw >= W - 1 or bz + bh >= H - 1: continue
            shapes.append(dict(ed=k, bb=(bx, bz, bw, bh), m=m, area=int(a)))
    # chain each shape with the same one on the next edition
    def overlap(s, t):
        ax, az, aw, ah = s['bb']; bx, bz, bw, bh = t['bb']
        ix0, iz0, ix1, iz1 = max(ax, bx), max(az, bz), min(ax + aw, bx + bw), min(az + ah, bz + bh)
        if ix0 >= ix1 or iz0 >= iz1: return 0
        a = s['m'][iz0 - az:iz1 - az, ix0 - ax:ix1 - ax]; b = t['m'][iz0 - bz:iz1 - bz, ix0 - bx:ix1 - bx]
        return (a & b).sum() / min(s['area'], t['area'])
    for s in shapes: s['next'] = None; s['prev'] = None
    for gap in (1, 2):      # the next edition, else the one after (a shape missed once)
        for s in shapes:
            if s['next'] is not None: continue
            for t in shapes:
                if t['ed'] == s['ed'] + gap and t['prev'] is None and overlap(s, t) > 0.4:
                    s['next'] = t; t['prev'] = s; break
    lost, cands = [], []
    keep = S.get('keep', [])
    # today's buildings with no date from sources or maps
    unexplained = np.zeros((H, W), bool)
    for b in blds:
        r = b['rec']
        if b['id'] not in seen and (not r or r['undated']): unexplained[b['win']] |= b['m']
    for s in shapes:
        if s['prev'] is not None: continue
        chain = [s]
        while chain[-1]['next'] is not None: chain.append(chain[-1]['next'])
        first = chain[0]
        bx, bz, bw, bh = first['bb']
        # outline from the earliest edition
        cs, _ = cv2.findContours(first['m'].astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea)
        rect = cv2.minAreaRect(c)
        if cv2.contourArea(c) / max(1, rect[1][0] * rect[1][1]) > 0.85: pts = cv2.boxPoints(rect)
        else: pts = cv2.approxPolyDP(c, 1.2, True)[:, 0, :].astype(float)
        ring = [[round(float(px) + bx + x0, 1), round(float(pz) + bz + z0, 1)] for px, pz in np.array(pts).reshape(-1, 2)]
        cx = sum(p[0] for p in ring) / len(ring); cz = sum(p[1] for p in ring) / len(ring)
        eds = [E[t['ed']]['year'] for t in chain]
        kept = [k for k in keep if cv2.pointPolygonTest(np.array(ring, np.float32), (float(k[0]), float(k[1])), False) >= 0
                or math.hypot(k[0] - cx, k[1] - cz) < 8]
        k0, k1 = chain[0]['ed'], chain[-1]['ed']
        w = (slice(bz, bz + bh), slice(bx, bx + bw))
        pad = np.pad(first['m'], 16).astype(np.uint8)
        # the editions either side: was the ground clear (and drawn, not tinted)?
        def clear(k):
            if k < 0 or k >= len(E): return False
            fill = E[k]['solid'][w][first['m']].mean()
            rg = cv2.dilate(pad, DISK(12)).astype(bool) & ~pad.astype(bool)
            return fill <= 0.12 and np.pad(E[k]['tint'], 16)[bz:bz + bh + 32, bx:bx + bw + 32][rg].mean() <= 0.3
        if not kept:
            # a candidate to review: landmark-sized in the tint, and not on today's undated
            # buildings (it may be one of them, drawn a little differently)
            rg = cv2.dilate(pad, DISK(14)).astype(bool) & ~cv2.dilate(pad, DISK(4)).astype(bool)
            tinted = np.pad(E[k0]['tint'], 16)[bz:bz + bh + 32, bx:bx + bw + 32][rg].mean() > 0.3
            if first['area'] >= (300 if tinted else 150) and (unexplained[w] & first['m']).sum() <= 0.15 * first['area']:
                cands.append(dict(id=f'c{len(cands) + 1}', ring=ring, cx=round(cx), cz=round(cz), area=first['area'], editions=eds))
            continue
        # a later building on its ground (its year from the sources or the maps): it was gone by then
        cleared = None
        for b in blds:
            r = b['rec']
            yr = seen[b['id']][0] if b['id'] in seen else r['built'] if r and not r['undated'] and not r['lost'] and not r['nbhd'] else None
            if yr is None or yr <= eds[0]: continue
            ox0, oz0 = max(b['bb'][0] - x0, bx), max(b['bb'][1] - z0, bz)
            ox1, oz1 = min(b['bb'][2] - x0, bx + bw), min(b['bb'][3] - z0, bz + bh)
            if ox0 >= ox1 or oz0 >= oz1: continue
            mb = b['m'][oz0 - (b['bb'][1] - z0):oz1 - (b['bb'][1] - z0), ox0 - (b['bb'][0] - x0):ox1 - (b['bb'][0] - x0)]
            ml = first['m'][oz0 - bz:oz1 - bz, ox0 - bx:ox1 - bx]
            if (mb & ml).sum() > 0.2 * first['area'] and (cleared is None or yr < cleared[2]):
                cleared = [b['id'], r['name'] if r else '', yr]
        lost.append(dict(id=f't{len(lost) + 1}', ring=ring, cx=round(cx), cz=round(cz), area=first['area'], editions=eds, kind=kept[0][2],
                         before=E[k0 - 1]['year'] if clear(k0 - 1) else 0, goneBy=E[k1 + 1]['year'] if k1 + 1 < len(E) and clear(k1 + 1) else 0,
                         cleared=cleared))

    # the lost buildings already in the history: which map shape is each?
    for r in cat:
        if not r['lost'] or not r['ring']: continue
        near = sorted((math.hypot(L['cx'] - r['cx'], L['cz'] - r['cz']), L['id'], L['editions'], L['area']) for L in lost)
        report.append(('recorded lost building', r['id'], r['name'], r['built'], r['gone'], [n for n in near[:3] if n[0] < 90]))

    out = dict(
        source='U.S. Geological Survey, Historical Topographic Map Collection: ' + '; '.join(t for _, _, t in S['editions']),
        editions=[e['year'] for e in E], seen=seen, lost=lost)
    fn = os.path.join(ROOT, site, 'data', 'topo.json')
    json.dump(out, open(fn, 'w'), separators=(',', ':'))
    print(f'wrote {fn}: {len(seen)} buildings dated, {len(lost)} lost buildings ({len(cands)} other shapes left out)', file=sys.stderr)
    for r in report: print(*r)

    if debug:
        os.makedirs(debug, exist_ok=True)
        with open(os.path.join(debug, 'buildings.tsv'), 'w') as f:
            for b in blds:
                r = b['rec'] or {}
                f.write('\t'.join(map(str, [b['id'], r.get('name', ''), r.get('num', ''), r.get('built', ''), int(bool(r.get('undated'))), r.get('nbhd', ''), int(bool(r.get('campus'))), b['area'], ''.join(b['st'])] + b['dbg'])) + '\n')
        raw = {E[k]['year']: shifted(resample(fetch(path, cache), S), *E[k]['shift']) for k, (_, path, _) in enumerate(S['editions'])}
        from PIL import ImageDraw
        json.dump(cands, open(os.path.join(debug, 'candidates.json'), 'w'))
        for name, items in (('kept', lost), ('candidates', cands)):
            for sh in range(0, len(items), 36):
                C, P, R = 6, 200, 75
                im = Image.new('RGB', (C * P, 6 * (P + 14)), 'white'); dr = ImageDraw.Draw(im)
                for i, L in enumerate(items[sh:sh + 36]):
                    a = raw[L['editions'][0]].copy()
                    cv2.polylines(a, [(np.array(L['ring']) - [x0, z0]).astype(np.int32)], True, (0, 200, 0), 1)
                    cx, cz = L['cx'] - x0, L['cz'] - z0
                    cr = Image.fromarray(a[max(0, cz - R):cz + R, max(0, cx - R):cx + R]).resize((P, P))
                    px, pz = (i % C) * P, (i // C) * (P + 14)
                    im.paste(cr, (px, pz + 14)); dr.text((px + 2, pz), f"{L['id']} {L['editions'][0]}-{L['editions'][-1]} ({L['cx']}, {L['cz']})", fill=(0, 0, 0))
                im.save(os.path.join(debug, f'sheet_{name}_{sh // 36}.png'))
        for k, (year, path, _) in enumerate(S['editions']):
            a = raw[year]
            v = (a // 2 + 110).astype(np.uint8)
            for b in blds:
                col = {'P': (0, 0, 230), 'A': (230, 0, 0), '?': (240, 160, 0)}[b['st'][k]]
                cs, _ = cv2.findContours(b['m'].astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                cv2.drawContours(v, [c + [b['bb'][0] - x0, b['bb'][1] - z0] for c in cs], -1, col, 1)
            for L in lost:
                if year in L['editions']:
                    pts = (np.array(L['ring']) - [x0, z0]).astype(np.int32)
                    cv2.polylines(v, [pts], True, (0, 170, 0), 2)
                    cv2.putText(v, L['id'], (int(L['cx'] - x0) - 8, int(L['cz'] - z0) + 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 120, 0), 1)
            Image.fromarray(v).save(os.path.join(debug, f'topo_{year}.png'))


if __name__ == '__main__':
    main()
