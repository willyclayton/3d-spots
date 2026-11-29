#!/usr/bin/env python3
"""Date buildings by Fulton County's aerial photographs (2000-2022).

Fulton County publishes an orthophoto of the whole county for 2000, 2003,
2005-2008, 2010, 2012 and every year 2015-2022 (gismaps.fultoncountyga.gov,
Imagery/Pictometry<year>_NAIP). A building of today shows on a photograph from
the year it was finished: its roof, in the same place and shape. So for each
footprint we compare its patch on every photograph with the latest one where
it plainly stands, and the first year from which it matches without a break
is the year it stood by ("standing by 2000" for anything already there).

  fetch:   tools/.aerial-cache/<year>_<i>_<j>.jpg, 0.6 m per pixel, exported in
           lon/lat so pixels line up with the spot's frame (x east, z south);
  analyse: gatech/data/aerial.json  { years: [...], seen: { osm id: year } }
           and a report against the buildings whose years are sourced.

Needs numpy, pillow, opencv-python-headless.
Usage:  python3 tools/gen_aerial.py gatech fetch [years...]
        python3 tools/gen_aerial.py gatech analyse [--debug dir]
"""
import json, math, os, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITES = {
    'gatech': dict(lat0=33.77263, lon0=-84.39477, area=(-2100, -2300, 1800, 2800),
                   years=[2000, 2003, 2005, 2007, 2008, 2010, 2012, 2015, 2017, 2020, 2022],
                   url='https://gismaps.fultoncountyga.gov/arcgispub/rest/services/Imagery/Pictometry{y}_NAIP/MapServer/export'),
}
RES, TILE = 0.6, 2400          # metres per pixel; pixels per tile (1,440 m)
MLAT = 110857.0


def frame(S):
    mlon = 111319.5 * math.cos(math.radians(S['lat0']))
    return mlon


def tiles(S):
    x0, z0, x1, z1 = S['area']
    nx, nz = math.ceil((x1 - x0) / (TILE * RES)), math.ceil((z1 - z0) / (TILE * RES))
    return [(i, j) for j in range(nz) for i in range(nx)]


def fetch(site, years):
    S = SITES[site]; mlon = frame(S)
    cache = os.path.join(ROOT, 'tools', '.aerial-cache')
    os.makedirs(cache, exist_ok=True)
    x0, z0 = S['area'][:2]
    for y in years:
        for i, j in tiles(S):
            fn = os.path.join(cache, f'{y}_{i}_{j}.jpg')
            if os.path.exists(fn) and os.path.getsize(fn) > 10000: continue
            ax, az = x0 + i * TILE * RES, z0 + j * TILE * RES
            lon0, lon1 = S['lon0'] + ax / mlon, S['lon0'] + (ax + TILE * RES) / mlon
            lat1, lat0 = S['lat0'] - az / MLAT, S['lat0'] - (az + TILE * RES) / MLAT
            url = S['url'].format(y=y) + f'?bbox={lon0},{lat0},{lon1},{lat1}&bboxSR=4326&imageSR=4326&size={TILE},{TILE}&format=jpg&f=image'
            for attempt in range(4):
                part = f'{fn}.{os.getpid()}.part'
                r = subprocess.run(['curl', '-sS', '--fail', '--max-time', '400', '-o', part, url])
                if r.returncode == 0: os.replace(part, fn); break
                time.sleep(5 * (attempt + 1))
            print(y, i, j, os.path.getsize(fn) if os.path.exists(fn) else 'failed', flush=True)
            time.sleep(1)


# ------------------------------------------------------------------ analyse
def mosaic(site, year):
    """The year's photograph over the area, grey, 0.6 m per pixel (cached as .npy)."""
    import numpy as np
    from PIL import Image
    S = SITES[site]
    cache = os.path.join(ROOT, 'tools', '.aerial-cache')
    fn = os.path.join(cache, f'{year}.npy')
    if os.path.exists(fn): return np.load(fn, mmap_mode='r')
    ts = tiles(S)
    nx = max(i for i, _ in ts) + 1; nz = max(j for _, j in ts) + 1
    a = np.zeros((nz * TILE, nx * TILE), np.uint8)
    have = 0
    for i, j in ts:
        t = os.path.join(cache, f'{year}_{i}_{j}.jpg')
        if os.path.exists(t):
            a[j * TILE:(j + 1) * TILE, i * TILE:(i + 1) * TILE] = np.asarray(Image.open(t).convert('L')); have += 1
    if have < len(ts): return a                         # not all fetched yet: do not cache
    np.save(fn, a)
    return np.load(fn, mmap_mode='r')


def greenery(site, year):
    """Leafy canopy on the year's photograph (excess green, 2G - R - B > 20), at 1.2 m per pixel:
    a roof under leaves cannot be seen, so that year says nothing about it."""
    import numpy as np
    from PIL import Image
    S = SITES[site]
    cache = os.path.join(ROOT, 'tools', '.aerial-cache')
    fn = os.path.join(cache, f'{year}_green.npy')
    if os.path.exists(fn): return np.load(fn)
    ts = tiles(S)
    nx = max(i for i, _ in ts) + 1; nz = max(j for _, j in ts) + 1
    h = TILE // 2
    g = np.zeros((nz * h, nx * h), bool)
    for i, j in ts:
        t = os.path.join(cache, f'{year}_{i}_{j}.jpg')
        if not os.path.exists(t): return g
        a = np.asarray(Image.open(t).convert('RGB').resize((h, h), Image.BILINEAR)).astype(np.int16)
        g[j * h:(j + 1) * h, i * h:(i + 1) * h] = (2 * a[..., 1] - a[..., 0] - a[..., 2]) > 20
    np.save(fn, g)
    return g


def grads(a):
    """Edges as doubled-angle vectors (|g| cos 2t, |g| sin 2t): an edge counts the same whichever
    side is lighter, as a roof's sunny side changes with the sun between photographs."""
    import cv2, numpy as np
    f = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.5)
    gx, gy = cv2.Sobel(f, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(f, cv2.CV_32F, 0, 1, ksize=3)
    m = cv2.magnitude(gx, gy) + 1e-3
    return (gx * gx - gy * gy) / m, (2 * gx * gy) / m


def analyse(site, debug=None):
    import cv2, numpy as np
    S = SITES[site]
    x0, z0 = S['area'][:2]
    have = lambda y: all(os.path.exists(os.path.join(ROOT, 'tools', '.aerial-cache', f'{y}_{i}_{j}.jpg')) for i, j in tiles(S))
    years = sorted(y for y in set(S['years'] + [2018]) if have(y))
    print('photographs', years, flush=True)
    ref_year = years[-1]
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json'))); sc = osm['scale']
    cat = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'dump_catalog.mjs'), site], check=True, capture_output=True).stdout)
    byid = {r['id']: r for r in cat}
    P = lambda x, z: ((x - x0) / RES, (z - z0) / RES)
    imgs = {y: mosaic(site, y) for y in years}
    H, W = imgs[ref_year].shape
    # outlines of today's buildings, in pixels
    blds = []
    for b in osm['buildings']:
        ring = np.array([P(x / sc, z / sc) for x, z in b['polys'][0][0]], np.float32)
        u0, v0 = ring.min(0) - 12; u1, v1 = ring.max(0) + 12
        if u0 < 0 or v0 < 0 or u1 >= W or v1 >= H: continue
        blds.append(dict(id=b['id'], ring=ring, bb=(int(u0), int(v0), int(u1) + 1, int(v1) + 1), rec=byid.get(b['id'])))
    # outlines that only Microsoft's model traced (tools/gen_overture.py): checked here too, and drawn
    # only if they plainly stand on the latest photograph and are clear of OSM's buildings
    ov = os.path.join(ROOT, 'tools', '.osm-cache', f'{site}_overture.json')
    if os.path.exists(ov):
        allfp = np.zeros((H, W), np.uint8)
        for b in blds: cv2.fillPoly(allfp, [np.round(b['ring']).astype(np.int32)], 1)
        for e in json.load(open(ov)).get('extra', []):
            ring = np.array([P(x, z) for x, z in e['ring']], np.float32)
            u0, v0 = ring.min(0) - 12; u1, v1 = ring.max(0) + 12
            if u0 < 0 or v0 < 0 or u1 >= W or v1 >= H: continue
            mm = np.zeros((int(v1) - int(v0) + 1, int(u1) - int(u0) + 1), np.uint8)
            cv2.fillPoly(mm, [np.round(ring - [int(u0), int(v0)]).astype(np.int32)], 1)
            ovl = (allfp[int(v0):int(v1) + 1, int(u0):int(u1) + 1] & mm).sum() / max(1, mm.sum())
            if ovl > 0.2: continue
            blds.append(dict(id=e['id'], ring=ring, bb=(int(u0), int(v0), int(u1) + 1, int(v1) + 1), rec=None, extra=e))
    # 1. line each year up with the reference photo, block by block (phase correlation of edges)
    B = 800                                               # 480 m blocks
    def mag(a):
        gx, gy = grads(a); return cv2.magnitude(gx, gy)
    ref_mag = None
    shifts = {}
    for y in years:
        shifts[y] = {}
        if y == ref_year: continue
        for bv in range(0, H, B):
            for bu in range(0, W, B):
                r = np.asarray(imgs[ref_year][bv:bv + B, bu:bu + B]); t = np.asarray(imgs[y][bv:bv + B, bu:bu + B])
                if r.shape != (B, B) or r.std() < 5 or t.std() < 5: continue
                m1, m2 = mag(r), mag(t)
                win = cv2.createHanningWindow((B, B), cv2.CV_32F)
                (du, dv), resp = cv2.phaseCorrelate(m1 / (m1.mean() + 1e-3), m2 / (m2.mean() + 1e-3), win)
                if resp > 0.05 and abs(du) < 25 and abs(dv) < 25: shifts[y][(bu // B, bv // B)] = (du, dv, resp)
        print(y, 'aligned blocks', len(shifts[y]), 'median shift', np.median([s[0] for s in shifts[y].values()] or [0]).round(1), np.median([s[1] for s in shifts[y].values()] or [0]).round(1), flush=True)
    def shift_at(y, u, v):
        s = shifts[y].get((int(u) // B, int(v) // B))
        if s: return s[0], s[1]
        if not shifts[y]: return 0.0, 0.0
        return float(np.median([q[0] for q in shifts[y].values()])), float(np.median([q[1] for q in shifts[y].values()]))
    # 2. for each footprint: how well each year's patch matches the reference, edge for edge,
    #    and whether a roof edge lies on its outline (each year's gradients computed once)
    table = []
    for b in blds:
        u0, v0, u1, v1 = b['bb']
        m = np.zeros((v1 - v0, u1 - u0), np.uint8)
        cv2.fillPoly(m, [np.round(b['ring'] - [u0, v0]).astype(np.int32)], 1)
        if int(m.sum()) < 60: continue                   # < ~20 m2
        b['mk'] = cv2.dilate(m, np.ones((11, 11), np.uint8)).astype(bool)        # the roof and 3 m round it
        b['edge'] = (cv2.dilate(m, np.ones((3, 3), np.uint8)) - cv2.erode(m, np.ones((3, 3), np.uint8))).astype(bool)
        mf = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5)
        nx_, ny_ = cv2.Sobel(mf, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(mf, cv2.CV_32F, 0, 1, ksize=3)
        nl = np.sqrt(nx_ ** 2 + ny_ ** 2) + 1e-6
        b['nx'], b['ny'] = (nx_ / nl)[b['edge']], (ny_ / nl)[b['edge']]
        b['ringm'] = (cv2.dilate(m, np.ones((19, 19), np.uint8)) - cv2.dilate(m, np.ones((7, 7), np.uint8))).astype(bool)
        b['inner'] = cv2.erode(m, np.ones((7, 7), np.uint8)).astype(bool)
        b['sims'], b['edges'], b['green'] = {}, {}, {}
        table.append(b)
    RGX, RGY = grads(np.asarray(imgs[ref_year]))
    for b in table:
        u0, v0, u1, v1 = b['bb']
        gx, gy = RGX[v0:v1, u0:u1][b['mk']], RGY[v0:v1, u0:u1][b['mk']]
        b['rg'] = (gx, gy, math.sqrt(float((gx ** 2 + gy ** 2).sum())) + 1e-3)
    for y in years:
        GR = greenery(site, y)
        for b in table:
            u0, v0, u1, v1 = b['bb']
            gm = GR[v0 // 2:v1 // 2, u0 // 2:u1 // 2]
            mm = (b['inner'] if b['inner'].any() else b['mk'])[::2, ::2][:gm.shape[0], :gm.shape[1]]
            b['green'][y] = round(float(gm[mm].mean()) if mm.any() else 0.0, 2)
        TGX, TGY = (RGX, RGY) if y == ref_year else grads(np.asarray(imgs[y]))
        for b in table:
            u0, v0, u1, v1 = b['bb']; h, w = v1 - v0, u1 - u0
            du, dv = (0.0, 0.0) if y == ref_year else shift_at(y, (u0 + u1) / 2, (v0 + v1) / 2)
            best, bestE = -1.0, 0.0
            rgx, rgy, rn = b['rg']
            def sim_at(su, sv):
                if su < 0 or sv < 0 or su + w > W or sv + h > H: return None
                kx, ky = TGX[sv:sv + h, su:su + w][b['mk']], TGY[sv:sv + h, su:su + w][b['mk']]
                tn = math.sqrt(float((kx ** 2 + ky ** 2).sum())) + 1e-3
                return float((rgx * kx + rgy * ky).sum()) / (rn * tn)
            for ddv in (-4, -3, -2, -1, 0, 1, 2, 3, 4):
                for ddu in (-4, -3, -2, -1, 0, 1, 2, 3, 4):
                    if y == ref_year and (ddu or ddv): continue
                    su, sv = int(round(u0 + du + ddu)), int(round(v0 + dv + ddv))
                    if su < 0 or sv < 0 or su + w > W or sv + h > H: continue
                    tgx, tgy = TGX[sv:sv + h, su:su + w], TGY[sv:sv + h, su:su + w]
                    kx, ky = tgx[b['mk']], tgy[b['mk']]
                    if y != ref_year:
                        tn = math.sqrt(float((kx ** 2 + ky ** 2).sum())) + 1e-3
                        best = max(best, float((rgx * kx + rgy * ky).sum()) / (rn * tn))
                    bestE = 0.0
            b['sims'][y] = 1.0 if y == ref_year else round(best, 3)
            # how much the match stands above the same comparison 7 m off: a building matches
            # in one place; street grids and parking stripes match about as well anywhere
            if y != ref_year and best > -1:
                c0u, c0v = int(round(u0 + du)), int(round(v0 + dv))
                ring = [sim_at(c0u + a, c0v + c) for a, c in ((12, 0), (-12, 0), (0, 12), (0, -12), (9, 9), (-9, 9), (9, -9), (-9, -9))]
                ring = sorted(x for x in ring if x is not None)
                b['edges'][y] = round(best - (ring[len(ring) // 2] if ring else best), 3)
            else:
                b['edges'][y] = 1.0 if y == ref_year else 0.0
        print(y, 'compared', flush=True)
        del TGX, TGY
    json.dump([dict(id=b['id'], area=float(cv2.contourArea(b['ring'])) * RES * RES, sims=b['sims'], edges=b['edges'], green=b['green'], extra=b.get('extra'),
                    built=(b['rec'] or {}).get('built'), undated=(b['rec'] or {}).get('undated'), name=(b['rec'] or {}).get('name'))
               for b in table], open(os.path.join(debug or os.path.join(ROOT, 'tools', '.aerial-cache'), 'aerial_sims.json'), 'w'))
    print('footprints compared', len(table))


def states(b, sim_t, edge_t, green_t=0.4):
    """Per photograph: 'P' it is there (the patch matches the latest photograph and a roof edge
    lies on the outline), 'H' hidden under leaves (says nothing), 'A' not seen."""
    ys = sorted(int(y) for y in b['sims'])
    st = []
    for y in ys:
        k = str(y)
        if b['sims'][k] >= sim_t: st.append('P')
        elif b['green'].get(k, 0) >= green_t: st.append('H')
        else: st.append('A')
    return ys, st


def heights(site):
    """Height of each OSM building (m): OSM's own, its levels, or the lidar height."""
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json')))
    return {b['id']: b.get('h') or (b['levels'] * 3.5 if b.get('levels') else None) or b.get('hl') or 8 for b in osm['buildings']}


def decide(site, sims_path, step_t=0.4, after_t=0.5, flat_t=0.5, green_t=0.4, max_h=22, key='sims'):
    """Each building's first year on the photographs, from the comparison table.

    Similarity to the latest photograph falls with the years between (other cameras, seasons), so
    each footprint's similarity is turned into its rank among all footprints on the same photograph
    (0 lowest, 1 highest): an unchanged building keeps a steady rank, a new one rises from low ranks
    to ordinary ones the year it is built. Leaving out the latest photograph (the reference) and
    those where leaves hide the footprint: the split that best divides the series into a low
    "before" and an ordinary "after" (two photographs after at least) dates it, when the rise is
    clear (after - before >= step_t, after >= after_t); a series ordinary throughout (mean rank
    >= flat_t, three in four above flat_t / 2) means it stood by the first photograph; anything
    else gets no date here. Returns { id: [first year, the photograph before it or 0] }, the
    machine-traced outlines confirmed, and [] (demolitions are not detected yet).
    """
    import bisect
    T = json.load(open(sims_path))
    ys_all = sorted({int(y) for b in T for y in b['sims']})[:-1]       # the reference is the last
    dist = {y: sorted(b[key][str(y)] for b in T if b['green'].get(str(y), 0) < green_t and b['sims'][str(y)] > -1) for y in ys_all}
    rank = lambda y, v: bisect.bisect_left(dist[y], v) / max(1, len(dist[y]))
    seen = {}
    # tall buildings lean on these photographs (the roof drawn off the footprint, long shadows): too
    # unlike themselves from one photograph to the next, and too like the street grid, to be dated
    hts = heights(site)
    for b in T:
        if not b.get('extra') and (hts.get(b['id']) or 8) > max_h: continue
        pts = [(y, rank(y, b[key][str(y)])) for y in ys_all
               if b['green'].get(str(y), 0) < green_t and b['sims'][str(y)] > -1 and len(dist[y]) > 1000]
        if len(pts) < 4: continue
        v = [p[1] for p in pts]
        best = None
        for k in range(1, len(v) - 1):
            bef, aft = v[:k], v[k:]
            d = sum(aft) / len(aft) - sum(bef) / len(bef)
            if best is None or d > best[0]: best = (d, k)
        d, k = best
        aft = v[k:]
        if d >= step_t and sum(aft) / len(aft) >= after_t and min(aft) >= after_t / 2:
            # (the photograph before shows the place differently: perhaps open ground, perhaps an
            # earlier building or a re-roofing, so no claim is made about it)
            seen[b['id']] = [pts[k][0], 0]
        elif sum(v) / len(v) >= flat_t and sum(1 for x in v if x >= flat_t / 2) >= 0.75 * len(v):
            seen[b['id']] = [pts[0][0], 0]
    extra = [dict(id=b['id'], ring=b['extra']['ring'], h=b['extra']['h'], seen=seen.pop(b['id']))
             for b in T if b.get('extra') and b['id'] in seen]
    return seen, extra, []


if __name__ == '__main__':
    site, cmd = sys.argv[1], sys.argv[2]
    if cmd == 'fetch':
        fetch(site, [int(a) for a in sys.argv[3:]] or SITES[site]['years'])
    elif cmd == 'analyse':
        analyse(site, sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None)
    elif cmd == 'decide':
        sims = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ROOT, 'tools', '.aerial-cache', 'aerial_sims.json')
        seen, extra, gone = decide(site, sims)
        # how it does on the buildings whose years are sourced
        cat = {r['id']: r for r in json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'dump_catalog.mjs'), site], check=True, capture_output=True).stdout)}
        T = json.load(open(sims))
        ys = sorted({int(y) for b in T for y in b['sims']})
        right = early = late = 0
        for i, (f, _) in seen.items():
            r = cat.get(i)
            if not r or r['undated'] or r['lost'] or r['nbhd'] or r['built'] >= ys[-1]: continue
            exp = min([y for y in ys if y >= r['built'] - 1] or [ys[-1]]) if r['built'] > ys[0] else ys[0]
            if f < exp: early += 1
            elif f > exp: late += 1
            else: right += 1
        print(f'against sourced years: {right} right, {early} too early, {late} too late')
        fn = os.path.join(ROOT, site, 'data', 'aerial.json')
        json.dump({'years': sorted(set(SITES[site]['years'] + [2018])), 'seen': seen, 'extra': extra, 'gone': gone}, open(fn, 'w'), separators=(',', ':'))
        print(f'wrote {fn}: {len(seen)} buildings dated, {len(extra)} more outlines confirmed, {len(gone)} demolished since')
