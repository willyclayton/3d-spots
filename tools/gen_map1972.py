"""Georgia Tech's campus map of 1972 (Georgia Tech Archives, Campus Map Collection VAC355, item
"Campus Map", 1972: building footprints only, no labels or key; Georgia Tech's buildings filled,
everyone else's in outline), fitted to the spot's frame, for dating buildings by eye.

    python3 tools/gen_map1972.py fetch            # the 210 MB TIFF from SMARTech, cached
    python3 -I tools/gen_map1972.py fit           # fits the map on the campus buildings standing in 1972
    python3 -I tools/gen_map1972.py sheet <ids>   # contact sheets: each footprint on the map, plain and outlined
    python3 -I tools/gen_map1972.py local <ids>   # the map's local offset round those footprints (metres)

`fit` turns the map round (south is at its top), then searches scale (map px per metre at quarter
size) and a small rotation with template matching of the filled buildings against Georgia Tech's
buildings standing in 1972 (from dump_catalog --full). At Georgia Tech: 1.11 px/m, 1.0 degrees,
correlation 0.49; locally out by about 6 m (on the fraternity row the map's content sits 5.8 m
east and 4.5 m south of the footprints: `local`). An automatic score (share of a footprint's
outline on a drawn line) did not separate old buildings from new ones (the map is busy with
contours, lot lines and hatching), so the map is read by eye from the sheets: a building counts as
standing in 1972 only where the map draws the same shape in the same place.
Results and decisions: tools/data/map1972_report.md; the dates go into history.js (`by: 1972`).

Needs numpy, pillow, opencv-python-headless. The download is untrusted: run with python3 -I.
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.map1972-cache')
TIF = os.path.join(CACHE, 'map1972.tif')
URL = 'https://repository.gatech.edu/server/api/core/bitstreams/c172fc3e-04b8-4931-9293-0b2b5c6a34ff/content'
UA = '3d-spots-history-tool/1.0 (static map research; generic client)'
FIT = os.path.join(CACHE, 'fit.json')


def catalog():
    out = subprocess.run(['node', os.path.join(ROOT, 'tools', 'dump_catalog.mjs'), 'gatech', '--full', '--inventory'], check=True, capture_output=True).stdout
    return json.loads(out)


def fetch():
    os.makedirs(CACHE, exist_ok=True)
    if not os.path.exists(TIF):
        subprocess.run(['curl', '-sS', '--fail', '-L', '-m', '900', '-A', UA, '-o', TIF, URL], check=True)
    print(TIF, os.path.getsize(TIF))


def load_quarter():
    import numpy as np
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    im = Image.open(TIF).convert('RGB')
    return np.asarray(im.resize((im.width // 4, im.height // 4), Image.BILINEAR)).astype(np.int16)


def fit():
    import numpy as np, cv2
    a = load_quarter()[::-1, ::-1]                          # south was up
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = (r + g + b) / 3
    fm = ((lum < 150) & (lum > 45) & (b - g > 12)).astype(np.float32)   # the filled (Georgia Tech) buildings
    X0, Z0, X1, Z1 = -1000, -1100, 250, 200
    ref = np.zeros((Z1 - Z0, X1 - X0), np.float32)
    for q in catalog():
        G = q['gone'] if q['gone'] is not None else 9999
        if not q['campus'] or q['hidden'] or q['undated'] or q['built'] > 1971 or G <= 1973: continue
        cv2.fillPoly(ref, [np.array([[x - X0, z - Z0] for x, z in q['ring']], np.int32)], 1.0)
    best = None
    h, w = fm.shape
    for s in np.arange(0.95, 1.35, 0.01):
        for rot in np.arange(-2, 2.01, 0.5):
            M = cv2.getRotationMatrix2D((w / 2, h / 2), rot, 1.0 / s)
            mm = cv2.warpAffine(fm, M, (int(w / s) + 2, int(h / s) + 2))
            if mm.shape[0] < ref.shape[0] or mm.shape[1] < ref.shape[1]: continue
            _, v, _, loc = cv2.minMaxLoc(cv2.matchTemplate(mm, ref, cv2.TM_CCORR_NORMED))
            if not best or v > best[0]: best = (v, s, rot, loc)
    F = {'v': float(best[0]), 's': float(best[1]), 'rot': float(best[2]), 'loc': [int(best[3][0]), int(best[3][1])], 'X0': X0, 'Z0': Z0, 'shape': [h, w]}
    json.dump(F, open(FIT, 'w'))
    print(F)


def sampler():
    """(x, z) arrays in the frame -> the full-size map's grey values"""
    import numpy as np, cv2
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    F = json.load(open(FIT)); H, W = F['shape']
    Mi = cv2.invertAffineTransform(cv2.getRotationMatrix2D((W / 2, H / 2), F['rot'], 1.0 / F['s']))
    full = np.asarray(Image.open(TIF).convert('L'))
    def at(XX, ZZ):
        u = XX - F['X0'] + F['loc'][0]; v = ZZ - F['Z0'] + F['loc'][1]
        px = Mi[0, 0] * u + Mi[0, 1] * v + Mi[0, 2]; py = Mi[1, 0] * u + Mi[1, 1] * v + Mi[1, 2]
        return cv2.remap(full, ((W - 1 - px) * 4).astype(np.float32), ((H - 1 - py) * 4).astype(np.float32), cv2.INTER_LINEAR)
    return at


def sheet(ids, out=os.path.join(ROOT, 'tools', 'data', 'map1972_sheet')):
    import numpy as np, cv2
    from PIL import Image, ImageDraw
    at = sampler(); R = {q['id']: q for q in catalog()}
    clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(4, 4))
    PPM, HALF = 5.0, 40
    tiles = []
    for k, i in enumerate(ids):
        q = R[i]; x0, z0 = q['cx'] - HALF, q['cz'] - HALF; n = int(2 * HALF * PPM)
        XX, ZZ = np.meshgrid(x0 + (np.arange(n) + 0.5) / PPM, z0 + (np.arange(n) + 0.5) / PPM)
        a = Image.fromarray(clahe.apply(at(XX, ZZ))).convert('RGB'); b = a.copy()
        ImageDraw.Draw(b).line([((x - x0) * PPM, (z - z0) * PPM) for x, z in q['ring'] + q['ring'][:1]], fill=(230, 0, 0), width=2)
        t = Image.new('RGB', (2 * n + 6, n + 22), 'white'); t.paste(a, (0, 22)); t.paste(b, (n + 6, 22))
        ImageDraw.Draw(t).text((4, 4), f"{k}: {i} {q['name']} {q['built']}{' U' if q['undated'] else ''}", fill='black')
        tiles.append(t)
    for s in range(0, len(tiles), 6):
        grp = tiles[s:s + 6]; tw, th = grp[0].size
        im = Image.new('RGB', (tw * 2 + 10, th * ((len(grp) + 1) // 2)), (200, 200, 200))
        for j, t in enumerate(grp): im.paste(t, ((j % 2) * (tw + 10), (j // 2) * th))
        im.save(f'{out}_{s // 6}.png'); print(f'{out}_{s // 6}.png')


def local(ids):
    import numpy as np, cv2
    at = sampler(); R = {q['id']: q for q in catalog()}
    xs = [R[i]['cx'] for i in ids]; zs = [R[i]['cz'] for i in ids]
    PPM = 4.0; x0, z0, x1, z1 = min(xs) - 60, min(zs) - 60, max(xs) + 60, max(zs) + 60
    n, m = int((x1 - x0) * PPM), int((z1 - z0) * PPM)
    XX, ZZ = np.meshgrid(x0 + (np.arange(n) + 0.5) / PPM, z0 + (np.arange(m) + 0.5) / PPM)
    img = at(XX, ZZ).astype(np.float32)
    dark = np.clip(cv2.GaussianBlur(img, (0, 0), 5) - img, 0, 60)
    ref = np.zeros((m, n), np.float32)
    for i in ids:
        cv2.polylines(ref, [np.array([[(x - x0) * PPM, (z - z0) * PPM] for x, z in R[i]['ring']], np.int32)], True, 1.0, 3)
    pad = int(16 * PPM)
    _, v, _, loc = cv2.minMaxLoc(cv2.matchTemplate(dark, ref[pad:-pad, pad:-pad], cv2.TM_CCORR_NORMED))
    print('the map sits at dx %+.1f, dz %+.1f m from the footprints (ncc %.3f)' % ((loc[0] - pad) / PPM, (loc[1] - pad) / PPM, v))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'fetch': fetch()
    elif cmd == 'fit': fit()
    elif cmd == 'sheet': sheet(sys.argv[2].split(','))
    elif cmd == 'local': local(sys.argv[2].split(','))
    else: sys.exit(__doc__)
