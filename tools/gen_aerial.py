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
    'gatech': dict(lat0=33.77263, lon0=-84.39477, area=(-2100, -2300, 1800, 1600),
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


def grads(a):
    import cv2, numpy as np
    f = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.0)
    return cv2.Sobel(f, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(f, cv2.CV_32F, 0, 1, ksize=3)


def analyse(site, debug=None):
    import cv2, numpy as np
    S = SITES[site]
    x0, z0 = S['area'][:2]
    years = sorted(y for y in S['years'] + [2018] if os.path.exists(os.path.join(ROOT, 'tools', '.aerial-cache', f'{y}_0_0.jpg')))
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
    # 2. for each footprint: how well each year's patch matches the reference, edge for edge
    out, table = {}, []
    for b in blds:
        u0, v0, u1, v1 = b['bb']
        m = np.zeros((v1 - v0, u1 - u0), np.uint8)
        cv2.fillPoly(m, [np.round(b['ring'] - [u0, v0]).astype(np.int32)], 1)
        area_px = int(m.sum())
        if area_px < 60: continue                        # < ~20 m2
        mk = cv2.dilate(m, np.ones((7, 7), np.uint8)).astype(bool)       # the roof and 2 m round it
        # the outline: a band 1 px each side of the footprint's edge, with the edge's normal
        edge = (cv2.dilate(m, np.ones((3, 3), np.uint8)) - cv2.erode(m, np.ones((3, 3), np.uint8))).astype(bool)
        mf = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5)
        nx_, ny_ = cv2.Sobel(mf, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(mf, cv2.CV_32F, 0, 1, ksize=3)
        nl = np.sqrt(nx_ ** 2 + ny_ ** 2) + 1e-6; nx_, ny_ = nx_ / nl, ny_ / nl
        ring = (cv2.dilate(m, np.ones((19, 19), np.uint8)) - cv2.dilate(m, np.ones((7, 7), np.uint8))).astype(bool)
        inner = cv2.erode(m, np.ones((7, 7), np.uint8)).astype(bool)
        def patch(y, su, sv):
            if su < 0 or sv < 0 or su + (u1 - u0) > W or sv + (v1 - v0) > H: return None
            t = np.asarray(imgs[y][sv:sv + (v1 - v0), su:su + (u1 - u0)]).astype(np.float32)
            return None if t.std() < 2 else t
        r = np.asarray(imgs[ref_year][v0:v1, u0:u1]).astype(np.float32)
        rgx, rgy = grads(r)
        rn = math.sqrt(float((rgx[mk] ** 2 + rgy[mk] ** 2).sum())) + 1e-3
        sims, edges = {}, {}
        for y in years:
            du, dv = (0.0, 0.0) if y == ref_year else shift_at(y, (u0 + u1) / 2, (v0 + v1) / 2)
            best, bestE = -1, 0
            for ddv in (-2, -1, 0, 1, 2):
                for ddu in (-2, -1, 0, 1, 2):
                    t = patch(y, int(round(u0 + du + ddu)), int(round(v0 + dv + ddv)))
                    if t is None: continue
                    tgx, tgy = grads(t)
                    if y != ref_year:
                        tn = math.sqrt(float((tgx[mk] ** 2 + tgy[mk] ** 2).sum())) + 1e-3
                        best = max(best, float((rgx[mk] * tgx[mk] + rgy[mk] * tgy[mk]).sum()) / (rn * tn))
                    # a roof edge on the outline, either way round, against the ground round it
                    across = np.abs(tgx[edge] * nx_[edge] + tgy[edge] * ny_[edge]).mean()
                    bg = np.sqrt(tgx[ring] ** 2 + tgy[ring] ** 2).mean() if ring.any() else 1
                    ins = np.sqrt(tgx[inner] ** 2 + tgy[inner] ** 2).mean() if inner.any() else bg
                    bestE = max(bestE, float(across / (0.5 * (bg + ins) + 2.0)))
            sims[y] = 1.0 if y == ref_year else round(best, 3)
            edges[y] = round(bestE, 3)
        b['sims'], b['edges'] = sims, edges
        table.append(b)
    json.dump([dict(id=b['id'], area=float(cv2.contourArea(b['ring'])) * RES * RES, sims=b['sims'], edges=b['edges'],
                    built=(b['rec'] or {}).get('built'), undated=(b['rec'] or {}).get('undated'), name=(b['rec'] or {}).get('name'))
               for b in table], open(os.path.join(debug or os.path.join(ROOT, 'tools', '.aerial-cache'), 'aerial_sims.json'), 'w'))
    print('footprints compared', len(table))


if __name__ == '__main__':
    site, cmd = sys.argv[1], sys.argv[2]
    if cmd == 'fetch':
        fetch(site, [int(a) for a in sys.argv[3:]] or SITES[site]['years'])
    elif cmd == 'analyse':
        analyse(site, sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None)
