#!/usr/bin/env python3
"""Building dates from the City of Atlanta's survey of historic buildings.

The city's open data (gis.atlantaga.gov, OpenDataService1 layer 17, "Historic
Building") holds the survey of historic resources (2005-2006): a point per
building with its address, name, date, storeys and material. This matches each
dated point to the footprint it stands in (or the nearest within 12 m) and
writes gatech/data/atlsurvey.json: { osm id: [year, name, address] }.

Usage:  python3 tools/gen_atlsurvey.py gatech
"""
import json, math, os, subprocess, sys, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_osm import SITES  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'https://gis.atlantaga.gov/dpcd/rest/services/OpenDataService1/MapServer/17/query'
MLAT = 110857.0


def inring(r, x, z):
    c = False
    for i in range(len(r)):
        (xi, zi), (xj, zj) = r[i], r[i - 1]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
    return c


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else 'gatech'
    S = SITES[site]; W, So, E, N = S['bbox']
    mlon = 111319.5 * math.cos(math.radians(S['lat0']))
    q = dict(where='1=1', geometry=f'{W},{So},{E},{N}', geometryType='esriGeometryEnvelope', inSR='4326',
             spatialRel='esriSpatialRelIntersects', outFields='NAME,ADDRESS,DATE_,OF_STORI,CONSTR_MAT,SURVEY', returnGeometry='true', outSR='4326', f='json')
    d = json.loads(subprocess.run(['curl', '-sS', '--fail', '--max-time', '120', URL + '?' + urllib.parse.urlencode(q)], check=True, capture_output=True).stdout)
    osm = json.load(open(os.path.join(ROOT, site, 'data', 'osm.json'))); sc = osm['scale']
    blds = [(b['id'], [(x / sc, z / sc) for x, z in b['polys'][0][0]]) for b in osm['buildings']]
    out = {}
    for f in d['features']:
        a, g = f['attributes'], f['geometry']
        y = int(a['DATE_'] or 0)
        if y < 1800: continue
        x, z = (g['x'] - S['lon0']) * mlon, (S['lat0'] - g['y']) * MLAT
        hit = next((i for i, r in blds if inring(r, x, z)), None)
        if not hit:
            best = min(((min(math.hypot(px - x, pz - z) for px, pz in r), i) for i, r in blds), default=(99, None))
            hit = best[1] if best[0] < 12 else None
        if hit and (hit not in out or y < out[hit][0]):
            nm = (a['NAME'] or '').strip()
            if nm.lower() in ('vacant', 'unknown', 'n/a', 'none', 'house', 'residence', 'apartments'): nm = ''
            out[hit] = [y, nm, (a['ADDRESS'] or '').strip()]
    fn = os.path.join(ROOT, site, 'data', 'atlsurvey.json')
    json.dump(out, open(fn, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'wrote {fn}: {len(out)} buildings dated of {len(d["features"])} survey points')


if __name__ == '__main__':
    main()
