#!/usr/bin/env python3
"""Build a spot's map data (<site>/data/osm.json) from OpenStreetMap.

Downloads the area in small tiles from the OSM API (cached in
tools/.osm-cache) and keeps what the 3D map draws:

  buildings  footprints (outer rings and holes) with name, type, levels,
             height, roof shape, Georgia Tech's building number and any year
             the map data gives; building parts with their own heights
  roads      centre lines by class (motorway ... footway, steps), with
             bridge / tunnel flags
  areas      grass, parks, pitches, parking, water, woods, plazas, tracks
  trees      single trees
  seen       for each building, the year it was first mapped as a building
             (version 1 of the way or relation, counting Georgia Tech's own
             building data imported in 2009): proof that it stood by then,
             used for buildings with no recorded construction date

Coordinates are metres in the spot's world frame (x = east, z = south),
rounded to decimetres and stored as integers (divide by 10).
Map data © OpenStreetMap contributors, ODbL.

Usage:  python3 tools/gen_osm.py gatech
"""
import json, math, os, subprocess, sys, time
import xml.etree.ElementTree as ET

SITES = {
    "gatech": dict(
        lat0=33.77263, lon0=-84.39477,              # Tech Tower
        # campus and the city round it (x -2100..1800, z -2300..2800 m): Midtown to Piedmont
        # Avenue, Downtown to Five Points and the Capitol, Atlantic Station, Home Park, English
        # Avenue, Vine City
        bbox=(-84.41746, 33.74737, -84.37532, 33.79338),  # W S E N
        tiles=(10, 12),
    ),
}
M_PER_DEG_LAT = 110857.0

ROAD = {   # class: drawn width (m)
    "motorway": 22, "motorway_link": 8, "trunk": 16, "trunk_link": 7, "primary": 14, "primary_link": 7,
    "secondary": 12, "secondary_link": 6, "tertiary": 10, "tertiary_link": 6, "residential": 8,
    "unclassified": 7, "living_street": 6, "service": 5, "pedestrian": 6, "footway": 2.4,
    "path": 2.0, "cycleway": 2.6, "steps": 2.6, "track": 3,
}


# surfaces, simplified
SURF = {"concrete": "concrete", "concrete:plates": "concrete", "paved": "concrete", "paving_stones": "pavers", "sett": "pavers",
        "bricks": "brick", "brick": "brick", "cobblestone": "pavers", "asphalt": "asphalt", "gravel": "gravel", "fine_gravel": "gravel",
        "compacted": "gravel", "pebblestone": "gravel", "ground": "dirt", "dirt": "dirt", "earth": "dirt", "unpaved": "dirt",
        "grass": "grass", "wood": "wood", "metal": "metal", "rubber": "rubber"}
FURN = {("amenity", "bench"): "bench", ("amenity", "waste_basket"): "bin", ("amenity", "recycling"): "bin",
        ("amenity", "bicycle_parking"): "bike", ("highway", "street_lamp"): "lamp", ("amenity", "fountain"): "fountain",
        ("amenity", "drinking_water"): "water", ("man_made", "flagpole"): "flag", ("tourism", "artwork"): "art"}


def fetch(S, cache, site):
    os.makedirs(cache, exist_ok=True)
    W, Sx, E, N = S["bbox"]
    nx, ny = S["tiles"]
    files = []
    for i in range(nx):
        for j in range(ny):
            a, b = W + (E - W) * i / nx, W + (E - W) * (i + 1) / nx
            c, d = Sx + (N - Sx) * j / ny, Sx + (N - Sx) * (j + 1) / ny
            fn = os.path.join(cache, f"{'gt' if site == 'gatech' else site}_{nx}x{ny}_{i}_{j}.osm")   # (gatech's were the first: gt_)
            if not (os.path.exists(fn) and os.path.getsize(fn) > 1000):
                url = f"https://api.openstreetmap.org/api/0.6/map?bbox={a:.5f},{c:.5f},{b:.5f},{d:.5f}"
                subprocess.run(["curl", "-sS", "--fail", "--max-time", "180", "-o", fn, url], check=True)
                time.sleep(1.5)
            files.append(fn)
    return files


def load(files):
    nodes, ways, rels = {}, {}, {}
    for fn in files:
        for el in ET.parse(fn).getroot():
            t = {x.get("k"): x.get("v") for x in el.findall("tag")}
            i = int(el.get("id", 0))
            if el.tag == "node":
                nodes[i] = (float(el.get("lat")), float(el.get("lon")), t)
            elif el.tag == "way":
                ways[i] = ([int(n.get("ref")) for n in el.findall("nd")], t)
            elif el.tag == "relation":
                rels[i] = ([(m.get("type"), int(m.get("ref")), m.get("role")) for m in el.findall("member")], t)
    return nodes, ways, rels


def first_seen(kind_ids, cache):
    """Year each way / relation was first mapped, if its first version was
    already a building (fetched in batches, cached)."""
    path = os.path.join(cache, "first_seen.json")
    seen = json.load(open(path)) if os.path.exists(path) else {}
    # 0: cached by an older version that did not count imported campus data; ask again
    todo = [k for k in kind_ids if k not in seen or seen[k] == 0]
    for kind, word in (("w", "ways"), ("r", "relations")):
        ids = [k[1:] for k in todo if k[0] == kind]
        for i in range(0, len(ids), 120):
            batch = ids[i:i + 120]
            url = f"https://api.openstreetmap.org/api/0.6/{word}?{word}=" + ",".join(f"{x}v1" for x in batch)
            r = subprocess.run(["curl", "-sS", "--fail", "--max-time", "120", url], capture_output=True, text=True)
            if r.returncode != 0:
                continue
            for el in ET.fromstring(r.stdout):
                t = {x.get("k"): x.get("v") for x in el.findall("tag")}
                key = kind + el.get("id")
                # a building, or Georgia Tech's building data (imported with only gatech:* tags)
                ok = "building" in t or "building:part" in t or any(k.startswith("gatech:BLDG") for k in t)
                seen[key] = int(el.get("timestamp")[:4]) if ok else -1
            time.sleep(1.0)
    json.dump(seen, open(path, "w"))
    return seen


def join_rings(segs):
    """Join way node lists into closed rings."""
    segs = [list(s) for s in segs if len(s) > 1]
    rings = []
    while segs:
        r = segs.pop(0)
        changed = True
        while r[0] != r[-1] and changed:
            changed = False
            for k, s in enumerate(segs):
                if s[0] == r[-1]: r += s[1:]
                elif s[-1] == r[-1]: r += s[::-1][1:]
                elif s[-1] == r[0]: r = s[:-1] + r
                elif s[0] == r[0]: r = s[::-1][:-1] + r
                else: continue
                segs.pop(k); changed = True; break
        if r[0] == r[-1] and len(r) > 3:
            rings.append(r)
    return rings


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in SITES:
        sys.exit("usage: gen_osm.py <%s>" % "|".join(SITES))
    name = sys.argv[1]
    S = SITES[name]
    cache = os.path.join(os.path.dirname(__file__), ".osm-cache")
    nodes, ways, rels = load(fetch(S, cache, name))
    lat0, lon0 = S["lat0"], S["lon0"]
    mlon = 111319.5 * math.cos(math.radians(lat0))

    def xy(n):
        la, lo, _ = nodes[n]
        return [round((lo - lon0) * mlon * 10), round(-(la - lat0) * M_PER_DEG_LAT * 10)]

    def ring(nd):
        if any(n not in nodes for n in nd): return None
        pts = [xy(n) for n in nd]
        if pts[0] == pts[-1]: pts = pts[:-1]
        out = []
        for p in pts:
            if not out or p != out[-1]: out.append(p)
        return out if len(out) >= 3 else None

    def line(nd):
        pts = [xy(n) for n in nd if n in nodes]
        return pts if len(pts) >= 2 else None

    def num(v):
        try: return float(str(v).replace("m", "").strip().split(";")[0])
        except (TypeError, ValueError): return None

    def year(t):
        for k in ("building:year_built", "start_date", "construction_date", "year_built", "year_of_construction", "opening_date"):
            v = t.get(k)
            if v and v[:4].isdigit(): return int(v[:4])
        return None

    used_in_rel = set()
    for rid, (mem, t) in rels.items():
        if t.get("type") == "multipolygon":
            for typ, ref, role in mem:
                if typ == "way": used_in_rel.add(ref)

    def polys_of(kind, i):
        """[[outer, hole, ...], ...] for a way or multipolygon relation."""
        if kind == "w":
            r = ring(ways[i][0]) if ways[i][0][0] == ways[i][0][-1] else None
            return [[r]] if r else []
        mem = rels[i][0]
        outer = join_rings([ways[ref][0] for typ, ref, role in mem if typ == "way" and ref in ways and role != "inner"])
        inner = join_rings([ways[ref][0] for typ, ref, role in mem if typ == "way" and ref in ways and role == "inner"])
        out = []
        for o in outer:
            ro = ring(o)
            if not ro: continue
            holes = [ring(h) for h in inner]
            out.append([ro] + [h for h in holes if h])
        return out

    def btags(t):
        b = {}
        for k, kk in (("name", "name"), ("short_name", "short"), ("gatech:BLDG_NUM", "num"), ("building", "type"),
                      ("roof:shape", "roof"), ("amenity", "amenity"), ("leisure", "leisure"), ("wikipedia", "wp"),
                      ("wikidata", "wd"), ("building:material", "material"), ("roof:colour", "roofColour"),
                      ("building:colour", "colour")):
            if t.get(k): b[kk] = t[k]
        lv, h, mh, rl = num(t.get("building:levels")), num(t.get("height")), num(t.get("min_height")), num(t.get("roof:levels"))
        ml = num(t.get("building:min_level"))
        if lv is not None: b["levels"] = lv
        if h is not None: b["h"] = h
        if mh is not None: b["minH"] = mh
        if ml is not None: b["minLevel"] = ml
        if rl is not None: b["roofLevels"] = rl
        if t.get("roof:height"): b["roofH"] = num(t.get("roof:height"))
        if t.get("building:colour"): b["colour"] = t["building:colour"]
        if t.get("building:material"): b["material"] = t["building:material"]
        if t.get("layer"): b["layer"] = t["layer"]
        y = year(t)
        if y: b["year"] = y
        return b

    buildings, parts = [], []
    for kind, coll in (("w", ways), ("r", rels)):
        for i, v in coll.items():
            t = v[1]
            if kind == "w" and i in used_in_rel and "building" not in t and "building:part" not in t: continue
            if "building" in t or "building:part" in t:
                if kind == "r" and t.get("type") != "multipolygon": continue
                ps = polys_of(kind, i)
                if not ps: continue
                b = btags(t); b["id"] = f"{kind}{i}"; b["polys"] = ps
                if "building:part" in t and "building" not in t:
                    b["part"] = t["building:part"]; parts.append(b)
                else:
                    buildings.append(b)

    roads, areas, trees = [], [], []
    for i, (nd, t) in ways.items():
        hw = t.get("highway")
        closed = nd[0] == nd[-1]
        if hw in ROAD and not (closed and t.get("area") == "yes"):
            pts = line(nd)
            if pts:
                r = {"c": hw, "p": pts}
                if t.get("bridge") and t["bridge"] != "no": r["bridge"] = 1
                if t.get("tunnel") and t["tunnel"] != "no": r["tunnel"] = 1
                if t.get("layer"): r["layer"] = int(num(t["layer"]) or 0)
                if t.get("name"): r["name"] = t["name"]
                if t.get("lanes"): r["lanes"] = num(t["lanes"])
                if t.get("footway") in ("sidewalk", "crossing"): r["fw"] = t["footway"]
                # what the walk is made of (concrete, brick pavers, asphalt, gravel, bare ground)
                if t.get("surface"): r["s"] = SURF.get(t["surface"], "")
                if t.get("width"): r["w"] = num(t["width"])
                roads.append(r)
            continue
        if t.get("railway") in ("rail", "abandoned", "disused") and not closed:
            pts = line(nd)
            if pts: roads.append({"c": "rail", "p": pts, **({"tunnel": 1} if t.get("tunnel") else {})})
            continue

    def area_class(t):
        lu, le, am, na = t.get("landuse"), t.get("leisure"), t.get("amenity"), t.get("natural")
        if t.get("building") or t.get("building:part"): return None
        if le == "pitch": return "turf" if t.get("surface") in ("artificial_turf", "turf") else ("court" if t.get("surface") in ("asphalt", "concrete", "acrylic", "clay", "hard", "sand") else "pitch")
        if le == "track": return "track"
        if le == "swimming_pool": return "pool"
        if le in ("park", "garden", "dog_park", "Private Greenspace") or lu in ("grass", "greenery", "recreation_ground", "village_green", "meadow", "flowerbed", "cemetery") or na in ("grassland",): return "grass"
        if na in ("wood", "scrub") or lu == "forest": return "wood"
        if na == "shrubbery": return "shrub"
        if na == "water" or lu in ("basin", "reservoir"): return "water"
        if am == "parking" and t.get("parking") not in ("multi-storey", "underground"): return "parking"
        if t.get("area:highway") or t.get("highway") in ("pedestrian", "footway") and t.get("area") == "yes": return "plaza"
        if t.get("man_made") == "courtyard" or le in ("outdoor_seating", "Private Urban Plaza"): return "plaza"
        if lu == "construction": return "construction"
        if le == "stadium": return "stadium"
        return None

    for kind, coll in (("w", ways), ("r", rels)):
        for i, v in coll.items():
            t = v[1]
            c = area_class(t)
            if not c: continue
            if kind == "w" and v[0][0] != v[0][-1]: continue
            if kind == "r" and t.get("type") != "multipolygon": continue
            for p in polys_of(kind, i):
                a = {"c": c, "p": p}
                if t.get("name"): a["name"] = t["name"]
                if t.get("surface") and SURF.get(t["surface"]): a["s"] = SURF[t["surface"]]
                areas.append(a)

    furn = []
    for i, (la, lo, t) in nodes.items():
        if t.get("natural") == "tree":
            trees.append(xy(i))
        # street furniture where it is mapped: benches, bins, bicycle racks, lamps, fountains,
        # drinking fountains, flagpoles, artworks
        k = FURN.get(("amenity", t.get("amenity"))) or FURN.get(("highway", t.get("highway"))) or FURN.get(("man_made", t.get("man_made"))) or FURN.get(("tourism", t.get("tourism")))
        if k: furn.append(xy(i) + [k])

    seen = first_seen([b["id"] for b in buildings + parts], cache)
    for b in buildings + parts:
        y = seen.get(b["id"])
        if y and y > 0: b["seen"] = y
    # measured heights (USGS 3DEP lidar, via Overture: tools/gen_overture.py) for buildings that
    # OSM gives neither a height nor levels; "hl" is the top of the roof
    ov = os.path.join(cache, f"{name}_overture.json")
    if os.path.exists(ov):
        hts = json.load(open(ov))["heights"]
        for b in buildings:
            v = hts.get(b["id"])
            if v and v[1] == "USGS Lidar" and "h" not in b and "levels" not in b and v[0] >= 2.5:
                b["hl"] = v[0]

    out = {
        "attribution": "© OpenStreetMap contributors (ODbL)",
        "origin": [lat0, lon0], "scale": 10,
        "buildings": buildings, "parts": parts, "roads": roads, "areas": areas, "trees": trees, "furn": furn,
    }
    dst = os.path.join(os.path.dirname(__file__), "..", name, "data", "osm.json")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, "w") as f:
        json.dump(out, f, separators=(",", ":"), ensure_ascii=False)
    print("wrote", dst, len(buildings), "buildings", len(parts), "parts", len(roads), "roads", len(areas), "areas", len(trees), "trees", os.path.getsize(dst) // 1024, "KB")


if __name__ == "__main__":
    main()
