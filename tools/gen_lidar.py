#!/usr/bin/env python3
"""Building shapes measured by lidar: the real heights of each part of each roof.

OpenStreetMap gives most buildings one outline and (at best) one height, so
they are drawn as single blocks. The USGS 3D Elevation Program's airborne
lidar (Georgia statewide survey, 2018; public, in Entwine Point Tile form on
AWS) measured the roofs every metre or so, and classifies the returns from
buildings. From it this tool works out, for each building outline:

  * its zones: the parts of the roof at different heights (a tower over a
    podium, wings of different heights, a penthouse, a stepped setback),
    each with its own outline and the elevation of its top;
  * whether a zone has a pitched roof (gabled or hipped), its eaves and ridge.

Steps (each cached under tools/.osm-cache/lidar/):

  python3 tools/gen_lidar.py fetch gatech    # download the point tiles over the site
  python3 tools/gen_lidar.py grid gatech     # 1 m grids: building roof tops, bare ground
  python3 tools/gen_lidar.py zones gatech    # zones per building -> gatech/data/lidar.json

Output gatech/data/lidar.json:
  { source, year, b: { osm id: {
      t: height of the roof (dm), or
      r: [shape ('gable' | 'hip'), eaves, ridge] for a pitched roof, or
      z: [[ring (x, z, x, z, ... in dm), top, (shape, ridge)], ...] for a roof at several levels,
      m: [[x, z, width, depth, angle (mrad), top], ...] rooftop plant } } }
Heights are above the building's base as the renderer stands it (the ground
along its walls, from the lidar's own ground returns), so each part of the
building rises as high above the ground as it was measured.

Buildings built after the survey (or missing from it) are left as they are.
Needs numpy, scipy, opencv-python, shapely and laspy[lazrs].
"""
import json, math, os, sys, subprocess, concurrent.futures as cf
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_osm import SITES  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.osm-cache', 'lidar')
BUCKET = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public'
R = 6378137.0
MLAT = 110857.0
# the collections over each site, and the site's area (local metres: x0, z0, x1, z1)
LIDAR = {
    'gatech': {'res': ['GA_Statewide_B3_2018', 'GA_Statewide_B2_2018'], 'year': 2018,
               'area': (-2100, -2300, 1800, 2800), 'datum': 298.0},
}


def merc(lon, lat):
    return lon * math.pi / 180 * R, math.log(math.tan(math.pi / 4 + lat * math.pi / 360)) * R


def get(url, out=None):
    for attempt in range(5):
        args = ['curl', '-sS', '--fail', '-m', '300', url]
        if out: args += ['-o', out + '.part']
        r = subprocess.run(args, capture_output=True, text=not out)
        if r.returncode == 0:
            if out: os.replace(out + '.part', out); return out
            return r.stdout
        import time; time.sleep(2 * (attempt + 1))
    raise RuntimeError(f'download failed: {url}: {r.stderr}')


def site_frame(site):
    S = SITES[site]; L = LIDAR[site]
    lat0, lon0 = S['lat0'], S['lon0']
    mlon = 111319.5 * math.cos(math.radians(lat0))
    x0, z0, x1, z1 = L['area']
    W, N = lon0 + x0 / mlon, lat0 - z0 / MLAT
    E, Sth = lon0 + x1 / mlon, lat0 - z1 / MLAT
    mx0, my0 = merc(W, Sth); mx1, my1 = merc(E, N)
    return S, L, lat0, lon0, mlon, (mx0, my0, mx1, my1)


def hierarchy(res, box):
    """Every node of the octree that holds points inside box (web mercator x0, y0, x1, y1)."""
    ept = json.loads(get(f'{BUCKET}/{res}/ept.json'))
    b = ept['bounds']
    def nb(key):
        d, x, y, z = map(int, key.split('-'))
        s = (b[3] - b[0]) / 2 ** d
        return b[0] + x * s, b[1] + y * s, b[0] + (x + 1) * s, b[1] + (y + 1) * s
    def hits(key):
        x0, y0, x1, y1 = nb(key)
        return x0 < box[2] and x1 > box[0] and y0 < box[3] and y1 > box[1]
    out, todo = {}, ['0-0-0-0']
    while todo:
        h = json.loads(get(f'{BUCKET}/{res}/ept-hierarchy/{todo.pop()}.json'))
        for k, n in h.items():
            if not hits(k): continue
            if n == -1: todo.append(k)
            elif n > 0: out[k] = n
    return ept, out


def fetch(site):
    S, L, lat0, lon0, mlon, box = site_frame(site)
    os.makedirs(CACHE, exist_ok=True)
    jobs = []
    for res in L['res']:
        ept, nodes = hierarchy(res, box)
        tot = sum(nodes.values())
        print(res, len(nodes), 'nodes', tot, 'points (whole nodes)', flush=True)
        d = os.path.join(CACHE, res); os.makedirs(d, exist_ok=True)
        json.dump(ept, open(os.path.join(d, 'ept.json'), 'w'))
        json.dump(nodes, open(os.path.join(d, 'nodes.json'), 'w'))
        for k in nodes:
            f = os.path.join(d, k + '.laz')
            if not os.path.exists(f): jobs.append((f'{BUCKET}/{res}/ept-data/{k}.laz', f))
    print('to download', len(jobs), flush=True)
    done = 0
    with cf.ThreadPoolExecutor(6) as ex:
        for _ in ex.map(lambda j: get(*j), jobs):
            done += 1
            if done % 50 == 0: print('  ', done, '/', len(jobs), flush=True)
    print('fetched')


def grid(site):
    """1 m grids over the site: the highest building return and the lowest ground return in
    each cell (local y), from every collection (the first that has points in a cell wins)."""
    import laspy
    S, L, lat0, lon0, mlon, box = site_frame(site)
    x0, z0, x1, z1 = L['area']
    nx, nz = x1 - x0, z1 - z0
    roof = np.full((nz, nx), -1e4, np.float32)      # highest return classed as building
    solid = np.full((nz, nx), -1e4, np.float32)     # highest single return (a hard surface), any class but ground
    under = np.full((nz, nx), 1e4, np.float32)      # lowest last return that is not ground (a roof under trees)
    ground = np.full((nz, nx), 1e4, np.float32)
    nroof = np.zeros((nz, nx), np.uint16)
    hasdata = np.zeros((nz, nx), bool)
    for res in L['res']:
        d = os.path.join(CACHE, res)
        nodes = json.load(open(os.path.join(d, 'nodes.json')))
        cov = np.zeros((nz, nx), bool)
        for i, k in enumerate(sorted(nodes)):
            f = os.path.join(d, k + '.laz')
            if not os.path.exists(f): continue
            las = laspy.read(f)
            mx, my, z = np.asarray(las.x), np.asarray(las.y), np.asarray(las.z)
            cl = np.asarray(las.classification)
            nret = np.asarray(las.number_of_returns)
            single = nret == 1
            last = np.asarray(las.return_number) == nret
            lon = mx / R * 180 / math.pi
            lat = (2 * np.arctan(np.exp(my / R)) - math.pi / 2) * 180 / math.pi
            X = (lon - lon0) * mlon; Z = (lat0 - lat) * MLAT
            ix = np.floor(X - x0).astype(np.int64); iz = np.floor(Z - z0).astype(np.int64)
            ok = (ix >= 0) & (ix < nx) & (iz >= 0) & (iz < nz) & ~hasdata[np.clip(iz, 0, nz - 1), np.clip(ix, 0, nx - 1)]
            ix, iz, z, cl, single, last = ix[ok], iz[ok], z[ok] - L['datum'], cl[ok], single[ok], last[ok]
            cov[iz, ix] = True
            b = cl == 6
            np.maximum.at(roof, (iz[b], ix[b]), z[b].astype(np.float32))
            np.add.at(nroof, (iz[b], ix[b]), 1)
            sd = single & ((cl == 1) | (cl == 6))
            np.maximum.at(solid, (iz[sd], ix[sd]), z[sd].astype(np.float32))
            ls = last & ~single & ((cl == 1) | (cl == 6))
            np.minimum.at(under, (iz[ls], ix[ls]), z[ls].astype(np.float32))
            g = cl == 2
            np.minimum.at(ground, (iz[g], ix[g]), z[g].astype(np.float32))
            if i == 0: print('classes', np.unique(cl, return_counts=True), flush=True)
            if i % 100 == 0: print(res, i, '/', len(nodes), flush=True)
        hasdata |= cov
        print(res, 'covers', round(cov.mean() * 100, 1), '% of the site', flush=True)
    out = os.path.join(CACHE, f'{site}_grid.npz')
    np.savez_compressed(out, roof=roof, solid=solid, under=under, ground=ground, nroof=nroof, hasdata=hasdata, area=np.array(L['area']))
    print('wrote', out)


# ------------------------------------------------------------------ zones --
CELL = 0.5          # sampling step across each building, in its own axes (m)
STEP = 1.4          # neighbouring roof cells more than this apart (m) are different roofs


def fit_pitch(u, v, h):
    """Fit flat, gabled and hipped roofs to the heights h at (u, v) in the zone's own axes (u the
    longer). Returns (shape, eaves, ridge) for a clear pitched roof, else None."""
    uc, vc = (u.min() + u.max()) / 2, (v.min() + v.max()) / 2
    hu, hv = (u.max() - u.min()) / 2 + CELL / 2, (v.max() - v.min()) / 2 + CELL / 2
    if hu < hv: return None
    du, dv = np.abs(u - uc), np.abs(v - vc)
    rms0 = h.std()
    if rms0 < 0.35: return None
    best = None
    for shape, f, half in (('gable', dv, hv), ('hip', np.maximum(dv, du - (hu - hv)), hv)):
        A = np.stack([np.ones_like(f), -f], 1)
        (a, b), *_ = np.linalg.lstsq(A, h, rcond=None)
        rms = np.sqrt(np.mean((A @ np.array([a, b]) - h) ** 2))
        if best is None or rms < best[0]: best = (rms, shape, a, b, half)
    rms, shape, a, b, half = best
    rise = b * half
    if rms < 0.5 * rms0 and 0.2 <= b <= 2.6 and rise >= 1.0 and len(h) * CELL * CELL <= 3000:
        return shape, a - rise, a
    return None


def zones(site):
    import cv2
    from scipy import ndimage
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    from shapely.geometry import Polygon, MultiPolygon, box as sbox
    from shapely import affinity
    S, L, lat0, lon0, mlon, mbox = site_frame(site)
    g = np.load(os.path.join(CACHE, f'{site}_grid.npz'))
    x0, z0, x1, z1 = [int(v) for v in g['area']]
    # where the survey classed returns as buildings (class 6, in the deeper tiles) the grid uses
    # them; elsewhere a roof is the highest single return (a hard surface; leaves and branches
    # mostly give several returns per pulse)
    nroof = g['nroof']
    # under trees, the roof is the last return of a pulse that went through the leaves (where
    # the cell has no ground return)
    under = np.where((g['under'] < 9e3) & (g['ground'] > 9e3), g['under'], np.nan)
    roof = np.where(nroof > 0, g['roof'], np.where(g['solid'] > -1e3, g['solid'], under)).astype(np.float32)
    gr = g['ground']
    # the bare ground everywhere (under buildings: the nearest ground return)
    miss = gr > 9e3
    ii = ndimage.distance_transform_edt(miss, return_distances=False, return_indices=True)
    groundf = gr[ii[0], ii[1]]
    del ii
    NZ, NX = roof.shape
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json')))
    sc = osm['scale']
    conv = lambda polys: [[[(x / sc, z / sc) for x, z in r] for r in p] for p in polys]
    def geom_of(polys):
        ps = []
        for p in polys:
            try:
                q = Polygon(p[0], p[1:]).buffer(0)
            except Exception:
                continue
            if not q.is_empty: ps.append(q)
        if not ps: return None
        u = ps[0]
        for q in ps[1:]: u = u.union(q)
        return u
    # buildings whose parts OpenStreetMap already models are left to their parts
    parts = [geom_of(conv(p['polys'])) for p in osm['parts']]
    hosts = set()
    blds = []
    for b in osm['buildings']:
        G = geom_of(conv(b['polys']))
        if G is None or G.area < 12: continue
        blds.append((b['id'], G))
    from shapely.strtree import STRtree
    tree = STRtree([G for _, G in blds])
    for P in parts:
        if P is None: continue
        c = P.representative_point()
        for k in tree.query(c):
            if blds[k][1].contains(c): hosts.add(blds[k][0])
    aer = os.path.join(ROOT, site, 'data', 'aerial.json')
    if os.path.exists(aer):
        for e in json.load(open(aer)).get('extra', []):
            G = geom_of([[e['ring']]])
            if G is not None and G.area >= 12: blds.append((e['id'], G))
    out, why, miss = {}, {}, []
    dm = lambda v: int(round(v * 10))
    only = set(os.environ.get('LIDAR_ONLY', '').split(',')) - {''}
    if only: blds = [x for x in blds if x[0] in only]
    for n_b, (bid, G) in enumerate(blds):
        # (buildings OpenStreetMap models in parts are measured too: the renderer uses the
        # parts where they give heights, the lidar where they give only storeys)
        # the building's own axes: the long side of its smallest enclosing rectangle
        rr = list(G.minimum_rotated_rectangle.exterior.coords)
        e1 = (rr[1][0] - rr[0][0], rr[1][1] - rr[0][1]); e2 = (rr[2][0] - rr[1][0], rr[2][1] - rr[1][1])
        ax = e1 if math.hypot(*e1) >= math.hypot(*e2) else e2
        ang = math.atan2(ax[1], ax[0]); ca, sa = math.cos(ang), math.sin(ang)
        cx, cz = G.centroid.x, G.centroid.y
        # local: u = (x-cx) ca + (z-cz) sa, v = -(x-cx) sa + (z-cz) ca
        loc = affinity.affine_transform(G, [ca, sa, -sa, ca, -(cx * ca + cz * sa), cx * sa - cz * ca])
        u0, v0, u1, v1 = loc.bounds
        u0 -= 1; v0 -= 1; u1 += 1; v1 += 1
        nu, nv = int(math.ceil((u1 - u0) / CELL)), int(math.ceil((v1 - v0) / CELL))
        if nu * nv > 4_000_000: why['huge'] = why.get('huge', 0) + 1; continue
        U, V = np.meshgrid(u0 + (np.arange(nu) + 0.5) * CELL, v0 + (np.arange(nv) + 0.5) * CELL)
        X = cx + U * ca - V * sa; Z = cz + U * sa + V * ca
        ix = np.floor(X - x0).astype(np.int64); iz = np.floor(Z - z0).astype(np.int64)
        if ix.min() < 0 or iz.min() < 0 or ix.max() >= NX or iz.max() >= NZ: why['edge'] = why.get('edge', 0) + 1; continue
        Hc = roof[iz, ix]; Gc = groundf[iz, ix]
        mask = np.zeros((nv, nu), np.uint8)
        polys = [loc] if loc.geom_type == 'Polygon' else list(loc.geoms)
        tr = lambda cs: (np.array([[(x - u0) / CELL - 0.5, (y - v0) / CELL - 0.5] for x, y in cs]) * 16).round().astype(np.int32)
        for q in polys:
            if q.geom_type != 'Polygon': continue
            cv2.fillPoly(mask, [tr(q.exterior.coords)], 1, shift=4)
            for hole in q.interiors: cv2.fillPoly(mask, [tr(hole.coords)], 0, shift=4)
        M = mask.astype(bool)
        if M.sum() < 20: continue
        inner = cv2.erode(mask, np.ones((3, 3), np.uint8)).astype(bool)
        if inner.sum() < M.sum() * 0.4: inner = M
        vals = Hc[inner]; have = ~np.isnan(vals)
        gl = float(np.median(Gc[M]))
        tall = float(np.mean(vals[have] - gl > 2.0)) if have.any() else 0.0
        # the survey is sparse (a hard-surface return in about every other square metre): enough
        # returns, most of them well above the ground (else the building is newer than the survey)
        cover = 1.0 if have.mean() >= 0.2 and tall >= 0.6 else 0.0
        if only: print(bid, 'cells', int(M.sum()), 'have', round(float(have.mean()), 2), 'tall', round(tall, 2), 'ground', round(gl, 1), 'roof median', round(float(np.nanmedian(vals)), 1) if have.any() else None)
        if cover < 0.55:
            why['not in the survey'] = why.get('not in the survey', 0) + 1
            miss.append([bid, round(G.area), round(float(have.mean()), 2), round(tall, 2)])
            continue
        # heights are kept above the building's base as the renderer stands it: the ground along
        # its walls (every 3 m), at the top of a slope less at most 0.6 m
        gs = []
        for q in ([G] if G.geom_type == 'Polygon' else list(G.geoms)):
            ext = q.exterior
            for k in range(max(4, int(ext.length / 3))):
                pt = ext.interpolate(k * ext.length / max(4, int(ext.length / 3)))
                jx, jz = int(pt.x - x0), int(pt.y - z0)
                if 0 <= jx < NX and 0 <= jz < NZ: gs.append(groundf[jz, jx])
        B0 = max(min(gs), max(gs) - 0.6) if gs else gl
        dmh = lambda v: dm(v - B0)
        # fill the gaps inside (the returns are sparse): a weighted mean of the returns nearby,
        # so a steep roof stays a slope rather than plateaus; then smooth the speckle
        nanm = np.isnan(Hc)
        if nanm.any():
            w = (~nanm).astype(np.float32)
            num = ndimage.gaussian_filter(np.where(nanm, 0, Hc), 1.6); den = ndimage.gaussian_filter(w, 1.6)
            interp = np.where(den > 0.02, num / np.maximum(den, 1e-6), np.nan)
            Hc = np.where(nanm, interp, Hc)
            nanm = np.isnan(Hc)
            if nanm.any():
                # wider gaps (a steep or shiny roof can return nothing over metres): the smoothest
                # surface over them that meets the returns round their edges
                jj = ndimage.distance_transform_edt(nanm, return_distances=False, return_indices=True)
                Hc = Hc[jj[0], jj[1]]
                for _ in range(160):
                    P = np.pad(Hc, 1, mode='edge')
                    Hc = np.where(nanm, (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) / 4, Hc)
        Hs = ndimage.median_filter(Hc, size=3)
        # roofs: cells joined where neighbouring roof cells differ by less than STEP; a metre in
        # from the walls, so that a neighbour's roof seen past a slightly misplaced outline (or a
        # parapet, or the wall's own returns) is not taken for a roof level
        M0 = M
        M2 = cv2.erode(mask, np.ones((5, 5), np.uint8)).astype(bool)
        if M2.sum() >= M.sum() * 0.35: M = M2
        N = int(M.sum())
        idx = -np.ones(M.shape, np.int64); idx[M] = np.arange(N)
        a = M[:, :-1] & M[:, 1:] & (np.abs(Hs[:, :-1] - Hs[:, 1:]) <= STEP)
        b2 = M[:-1, :] & M[1:, :] & (np.abs(Hs[:-1, :] - Hs[1:, :]) <= STEP)
        rows = np.concatenate([idx[:, :-1][a], idx[:-1, :][b2]]); cols = np.concatenate([idx[:, 1:][a], idx[1:, :][b2]])
        nc, lab = connected_components(coo_matrix((np.ones(len(rows), np.int8), (rows, cols)), shape=(N, N)), directed=False)
        LB = -np.ones(M.shape, np.int64); LB[M] = lab
        area = np.bincount(lab, minlength=nc) * CELL * CELL
        med = np.array(ndimage.median(Hs, LB, np.arange(nc))) if nc > 1 else np.array([np.median(Hs[M])])
        # small pieces: rooftop plant (higher than the roof round it) or speckle (joined to that roof)
        plant = []
        def neighbour(k):
            ring = cv2.dilate((LB == k).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & (LB != k) & (LB >= 0)
            if not ring.any(): return -1
            c = np.bincount(LB[ring]); return int(np.argmax(c))
        order = np.argsort(area)
        for k in order:
            if area[k] >= 20: break
            nb = neighbour(k)
            if nb < 0: continue
            up = med[k] - med[nb]
            if 2.0 <= area[k] <= 60 and 0.8 <= up <= 7 and len(plant) < 14:
                ys, xs = np.nonzero(LB == k)
                pu, pv = u0 + (xs + 0.5) * CELL, v0 + (ys + 0.5) * CELL
                plant.append([float(pu.min() - CELL / 2), float(pu.max() + CELL / 2), float(pv.min() - CELL / 2), float(pv.max() + CELL / 2), float(np.percentile(Hs[LB == k], 80))])
            LB[LB == k] = nb; area[nb] += area[k]; area[k] = 0
        # thin pieces (no point more than 1.25 m inside them) are edges, not roof levels
        for k in np.argsort(area):
            if area[k] < 20: continue
            sel = LB == k
            if ndimage.distance_transform_edt(np.pad(sel, 1)).max() * CELL >= 1.25: continue
            nb = neighbour(k)
            if nb < 0: continue
            LB[sel] = nb; area[nb] += area[k]; area[k] = 0
        ks = [k for k in range(nc) if area[k] >= 20]
        if not ks: why['speckle'] = why.get('speckle', 0) + 1; continue
        def heights(k):
            sel = LB == k
            er = cv2.erode(sel.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
            if er.sum() >= 8: sel = er
            return sel, Hs[sel]
        def pitch(k):
            sel, h = heights(k)
            ys, xs = np.nonzero(sel)
            pu, pv = u0 + (xs + 0.5) * CELL, v0 + (ys + 0.5) * CELL
            if np.ptp(pu) >= np.ptp(pv): return fit_pitch(pu, pv, h)
            return fit_pitch(pv, pu, h)
        def ring_of(k):
            sel = (LB == k).astype(np.uint8)
            sel = cv2.morphologyEx(sel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
            sel = cv2.morphologyEx(sel, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
            cs, hier = cv2.findContours(sel, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
            if hier is None: return []
            res = []
            for i, c in enumerate(cs):
                if hier[0][i][3] != -1 or len(c) < 3: continue
                outer = [(u0 + (p[0][0] + 0.5) * CELL, v0 + (p[0][1] + 0.5) * CELL) for p in c]
                holes = [[(u0 + (p[0][0] + 0.5) * CELL, v0 + (p[0][1] + 0.5) * CELL) for p in cs[j]] for j in range(len(cs)) if hier[0][j][3] == i and len(cs[j]) >= 3]
                q = Polygon(outer, holes).buffer(0)
                if q.is_empty: continue
                # back out to the walls (the levels were found a metre in from them)
                q = q.buffer(CELL / 2 + (1.0 if M is not M0 else 0), join_style=2).simplify(0.45)
                q = affinity.affine_transform(q, [ca, -sa, sa, ca, cx, cz]).intersection(G)
                for r in ([q] if q.geom_type == 'Polygon' else [x for x in getattr(q, 'geoms', []) if x.geom_type == 'Polygon']):
                    if r.area >= 8: res.append(r)
            return res
        rec = {}
        if plant:
            rec['m'] = []
            for pu0, pu1, pv0, pv1, top in plant:
                uc, vc = (pu0 + pu1) / 2, (pv0 + pv1) / 2
                rec['m'].append([dm(cx + uc * ca - vc * sa), dm(cz + uc * sa + vc * ca), dm(pu1 - pu0), dm(pv1 - pv0), int(round(ang * 1000)), dmh(top)])
        if len(ks) == 1:
            k = ks[0]
            p = pitch(k)
            if p: rec['r'] = [p[0], dmh(p[1]), dmh(p[2])]
            else: rec['t'] = dmh(np.median(heights(k)[1]))
        else:
            zs = []
            for k in ks:
                p = pitch(k)
                top = float(np.median(heights(k)[1]))
                for r in ring_of(k):
                    ring = [c for xy in list(r.exterior.coords)[:-1] for c in (dm(xy[0]), dm(xy[1]))]
                    z = [ring, dmh(p[1]) if p else dmh(top)]
                    if p: z += [p[0], dmh(p[2])]
                    zs.append(z)
            if not zs: why['no rings'] = why.get('no rings', 0) + 1; continue
            if len(zs) == 1:
                z = zs[0]
                if len(z) > 2: rec['r'] = [z[2], z[1], z[3]]
                else: rec['t'] = z[1]
            else: rec['z'] = zs
        if bid in hosts: rec['p'] = 1
        out[bid] = rec
        if n_b % 500 == 0: print(n_b, '/', len(blds), len(out), flush=True)
    fn = os.path.join(ROOT, site, 'data', 'lidar.json')
    json.dump({'source': 'USGS 3D Elevation Program lidar, Georgia statewide survey (2018), via the USGS Entwine point tiles on AWS',
               'year': LIDAR[site]['year'], 'b': out}, open(fn, 'w'), separators=(',', ':'))
    json.dump(miss, open(os.path.join(CACHE, f'{site}_missed.json'), 'w'))
    nz_ = sum(1 for v in out.values() if 'z' in v); npit = sum(1 for v in out.values() if 'r' in v) + sum(1 for v in out.values() for z in v.get('z', []) if len(z) > 2)
    print(f'wrote {fn} ({os.path.getsize(fn) // 1024} KB): {len(out)} of {len(blds)} buildings measured; {nz_} with several roof levels; {npit} pitched roofs; '
          f'{sum(len(v.get("m", [])) for v in out.values())} rooftop units; left alone: {why}')


# ----------------------------------------------------------------- trees --
def canopy(site):
    """1 m grid of the highest vegetation return (classes 4 and 5, medium and high vegetation:
    the tree tops) over the site."""
    import laspy
    S, L, lat0, lon0, mlon, box = site_frame(site)
    x0, z0, x1, z1 = L['area']
    nx, nz = x1 - x0, z1 - z0
    top = np.full((nz, nx), -1e4, np.float32)
    for res in L['res']:
        d = os.path.join(CACHE, res)
        nodes = json.load(open(os.path.join(d, 'nodes.json')))
        for i, k in enumerate(sorted(nodes)):
            f = os.path.join(d, k + '.laz')
            if not os.path.exists(f): continue
            las = laspy.read(f)
            cl = np.asarray(las.classification)
            sel = (cl == 4) | (cl == 5)
            if not sel.any(): continue
            mx, my, z = np.asarray(las.x)[sel], np.asarray(las.y)[sel], np.asarray(las.z)[sel]
            lon = mx / R * 180 / math.pi
            lat = (2 * np.arctan(np.exp(my / R)) - math.pi / 2) * 180 / math.pi
            ix = np.floor((lon - lon0) * mlon - x0).astype(np.int64); iz = np.floor((lat0 - lat) * MLAT - z0).astype(np.int64)
            ok = (ix >= 0) & (ix < nx) & (iz >= 0) & (iz < nz)
            np.maximum.at(top, (iz[ok], ix[ok]), (z[ok] - L['datum']).astype(np.float32))
            if i % 300 == 0: print(res, i, '/', len(nodes), flush=True)
    np.savez_compressed(os.path.join(CACHE, f'{site}_canopy.npz'), top=top)
    print('wrote canopy grid')


def trees(site):
    """The trees standing in 2018: tops of the canopy (outside building outlines) with their
    heights and crown widths. Writes <site>/data/canopy.json: [x, z, height, radius, ...] in
    half metres."""
    import cv2
    from scipy import ndimage
    g = np.load(os.path.join(CACHE, f'{site}_grid.npz'))
    x0, z0 = [int(v) for v in g['area'][:2]]
    top = np.load(os.path.join(CACHE, f'{site}_canopy.npz'))['top']
    gr = g['ground']; miss = gr > 9e3
    ii = ndimage.distance_transform_edt(miss, return_distances=False, return_indices=True)
    groundf = gr[ii[0], ii[1]]; del ii
    chm = np.where(top > -1e3, top - groundf, 0).astype(np.float32)
    # not on buildings: every outline, a metre wider
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json'))); sc = osm['scale']
    bm = np.zeros(chm.shape, np.uint8)
    for b in osm['buildings'] + osm['parts']:
        for p in b['polys']:
            pts = (np.array([[x / sc - x0, z / sc - z0] for x, z in p[0]]) * 16).round().astype(np.int32)
            cv2.fillPoly(bm, [pts], 1, shift=4)
    aer = os.path.join(ROOT, site, 'data', 'aerial.json')
    if os.path.exists(aer):
        for e in json.load(open(aer)).get('extra', []):
            pts = (np.array([[x - x0, z - z0] for x, z in e['ring']]) * 16).round().astype(np.int32)
            cv2.fillPoly(bm, [pts], 1, shift=4)
    # (3 m wider: returns off a tower's walls are sometimes classed as vegetation)
    bm = cv2.dilate(bm, np.ones((7, 7), np.uint8)).astype(bool)
    chm[bm] = 0
    sm = ndimage.gaussian_filter(chm, 1.0)
    peaks = (sm == ndimage.maximum_filter(sm, size=5)) & (sm >= 5.0)
    zs, xs = np.nonzero(peaks)
    hs = sm[zs, xs]
    order = np.argsort(-hs)
    taken = np.zeros(chm.shape, bool)
    out = []
    dirs = [(math.cos(a), math.sin(a)) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)]
    for k in order:
        z, x, h = zs[k], xs[k], float(hs[k])
        if taken[z, x]: continue
        # the crown: out from the top until the canopy drops below 55% of it
        rs = []
        for dx, dz in dirs:
            r = 1
            while r < 12:
                xx, zz = int(round(x + dx * r)), int(round(z + dz * r))
                if not (0 <= xx < chm.shape[1] and 0 <= zz < chm.shape[0]) or sm[zz, xx] < 0.55 * h: break
                r += 1
            rs.append(r)
        rad = float(np.clip(np.median(rs), 1.5, 11))
        # a 'tree' taller than Atlanta's tallest, or tall and pencil-thin, is a wall or a mast
        if h > 40 or (h > 20 and rad < 2.5): continue
        # a smaller top inside this crown is part of it
        rr = max(2, int(rad * 0.7))
        taken[max(0, z - rr):z + rr + 1, max(0, x - rr):x + rr + 1] = True
        out += [int(round((x + x0 + 0.5) * 2)), int(round((z + z0 + 0.5) * 2)), int(round(min(h, 45) * 2)), int(round(rad * 2))]
    fn = os.path.join(ROOT, site, 'data', 'canopy.json')
    json.dump({'source': 'USGS 3D Elevation Program lidar (2018): tops of the tree canopy', 'year': LIDAR[site]['year'], 'unit': 0.5, 't': out}, open(fn, 'w'), separators=(',', ':'))
    print(f'wrote {fn} ({os.path.getsize(fn) // 1024} KB): {len(out) // 4} trees')


# --------------------------------------------------------------- stadium --
STADIA = {'gatech': ('Bobby Dodd Stadium', 'Hyundai Field')}


def stadium(site, step=1.5):
    """The stadium's bowl as measured: a grid of the stands' surface (local y, dm) over the
    stadium's outline, the field left out. Added to <site>/data/lidar.json as `stadium`."""
    from scipy import ndimage
    from shapely.geometry import Polygon, Point
    g = np.load(os.path.join(CACHE, f'{site}_grid.npz'))
    x0, z0 = [int(v) for v in g['area'][:2]]
    solid = np.where(g['solid'] > -1e3, g['solid'], np.where((g['under'] < 9e3) & (g['ground'] > 9e3), g['under'], np.nan))
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json'))); sc = osm['scale']
    sname, fname = STADIA[site]
    poly = lambda a: Polygon([(x / sc, z / sc) for x, z in a['p'][0]])
    S = next(poly(a) for a in osm['areas'] if a.get('name') == sname)
    F = next(poly(a) for a in osm['areas'] if a.get('name', '').startswith(fname))
    fx0, fz0, fx1, fz1 = F.bounds
    field = np.nanmedian(np.where(g['ground'][int(fz0 - z0):int(fz1 - z0), int(fx0 - x0):int(fx1 - x0)] < 9e3, g['ground'][int(fz0 - z0):int(fz1 - z0), int(fx0 - x0):int(fx1 - x0)], np.nan))
    bx0, bz0, bx1, bz1 = S.buffer(4).bounds
    nx, nz = int((bx1 - bx0) / step) + 1, int((bz1 - bz0) / step) + 1
    H = np.full((nz, nx), np.nan)
    for j in range(nz):
        for i in range(nx):
            x, z = bx0 + i * step, bz0 + j * step
            w = solid[int(z - z0) - 1:int(z - z0) + 1, int(x - x0) - 1:int(x - x0) + 1]
            if np.isfinite(w).any(): H[j, i] = np.nanmax(w)
    nanm = np.isnan(H)
    jj = ndimage.distance_transform_edt(nanm, return_distances=False, return_indices=True)
    H = H[jj[0], jj[1]]
    for _ in range(80):
        P = np.pad(H, 1, mode='edge'); H = np.where(nanm, (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) / 4, H)
    # stands are plain slopes: take out the survey's speckle (a wider median, then a light blur)
    H = ndimage.gaussian_filter(ndimage.median_filter(H, size=5), 1.3)
    inner = F.buffer(-1.5); outer = S.buffer(2)
    out = []
    for j in range(nz):
        for i in range(nx):
            x, z = bx0 + i * step, bz0 + j * step
            p = Point(x, z)
            keep = outer.contains(p) and not inner.contains(p) and H[j, i] > field + 0.6
            out.append(int(round(H[j, i] * 10)) if keep else -9999)
    fn = os.path.join(ROOT, site, 'data', 'lidar.json')
    d = json.load(open(fn))
    d['stadium'] = {'x0': round(bx0, 1), 'z0': round(bz0, 1), 'step': step, 'nx': nx, 'nz': nz, 'field': round(float(field), 2), 'h': out}
    json.dump(d, open(fn, 'w'), separators=(',', ':'))
    print(f'stadium grid {nx} x {nz}, field at {field:.1f}, {sum(1 for v in out if v != -9999)} cells of stands')


if __name__ == '__main__':
    cmd, site = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'gatech')
    {'fetch': fetch, 'grid': grid, 'zones': zones, 'stadium': stadium, 'canopy': canopy, 'trees': trees}[cmd](site)
