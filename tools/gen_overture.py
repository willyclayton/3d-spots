#!/usr/bin/env python3
"""Measured building heights from Overture Maps, for tools/gen_osm.py.

Overture's buildings theme carries OpenStreetMap's buildings (with the OSM way
or relation id in `sources`) and, for many in the US, a height measured by USGS
3DEP lidar. This writes tools/.osm-cache/<site>_overture.json:

    { "heights": { "w123": [height_m, "USGS Lidar"], ... },
      "release": "2026-11-18.0" }

gen_osm.py uses a height from here only when OSM gives the building neither
a height nor a number of levels.

Needs pyarrow (reads the public GeoParquet on S3 anonymously, bbox-filtered).
Data: Overture Maps Foundation (ODbL for the OSM-derived buildings).

Usage:  python3 tools/gen_overture.py gatech [release]
"""
import json, os, sys
import pyarrow.dataset as ds, pyarrow.fs as pfs, pyarrow.compute as pc

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_osm import SITES  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else 'gatech'
    release = sys.argv[2] if len(sys.argv) > 2 else '2026-11-18.0'
    W, S, E, N = SITES[site]['bbox']
    fs = pfs.S3FileSystem(anonymous=True, region='us-west-2')
    d = ds.dataset(f'overturemaps-us-west-2/release/{release}/theme=buildings/type=building/', filesystem=fs, format='parquet')
    f = (pc.field('bbox', 'xmin') < E) & (pc.field('bbox', 'xmax') > W) & (pc.field('bbox', 'ymin') < N) & (pc.field('bbox', 'ymax') > S)
    t = d.to_table(filter=f, columns=['id', 'height', 'sources'])
    heights = {}
    for r in t.to_pylist():
        if not r['height']: continue
        srcs = r['sources'] or []
        osm = [s['record_id'].split('@')[0] for s in srcs if s.get('dataset') == 'OpenStreetMap' and s.get('record_id')]
        hsrc = next((s['dataset'] for s in srcs if s.get('property') and 'height' in s['property']), None)
        hsrc = hsrc or next((s['dataset'] for s in srcs if s.get('dataset') != 'OpenStreetMap'), 'OpenStreetMap')
        for k in osm:
            if k[0] in 'wr': heights[k] = [round(float(r['height']), 1), hsrc]
    out = os.path.join(ROOT, 'tools', '.osm-cache', f'{site}_overture.json')
    json.dump({'release': release, 'heights': heights}, open(out, 'w'))
    print(f'wrote {out}: {len(heights)} heights of {t.num_rows} buildings')


if __name__ == '__main__':
    main()
