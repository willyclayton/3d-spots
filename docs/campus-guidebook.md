# Campus guidebook: rebuilding a campus through time

How to build an explorable 3D model of a university campus in any year, the way
**Georgia Tech, year by year** (`gatech/`) was built, for another campus and another range of
years, end to end and much faster.

- This guide is the how-to. [campus-history-playbook.md](campus-history-playbook.md) is the
  raw log of lessons it was written from; every lesson there is here too, in the step where it
  applies.
- Commands, file names, thresholds and numbers are taken from the code as of commit `4cce2b2`
  (29 November 2026), updated through 1 December 2026 (see the changelog). Georgia Tech numbers are given as worked examples, so you know what a good
  result looks like.
- Section numbers and headings are meant to stay stable: add new material as new subsections
  (4.12, 4.13, ...) rather than renumbering.

Contents

1. [What you are building, and the one rule](#1-what-you-are-building-and-the-one-rule)
2. [Architecture on one page](#2-architecture-on-one-page)
3. [Setup](#3-setup)
4. [The pipeline for a new campus, step by step](#4-the-pipeline-for-a-new-campus-step-by-step)
5. [Rendering realism](#5-rendering-realism)
6. [Navigation and UX](#6-navigation-and-ux)
7. [Testing](#7-testing)
8. [Performance and memory on phones](#8-performance-and-memory-on-phones)
9. [Verification](#9-verification)
10. [Checklist and pitfalls](#10-checklist-and-pitfalls)
11. [Open items and changelog](#11-open-items-and-changelog)

---

## 1. What you are building, and the one rule

### 1.1 The product

A static web page (plain ES modules, three.js r170 vendored in `vendor/three`, no build step)
that shows the campus and the city round it in any year between the founding and today:

- every building footprint in the map data, drawn on one mesh, standing only in the years it
  stood, going up floor by floor in the year before it was finished and coming down floor by
  floor before it was pulled down;
- the lost buildings, in the outlines the old maps give where they show them;
- streets, walks, lawns, car parks, trees, street furniture and parked cars that change with
  the years;
- a year clock (slider, play, milestones), a guided tour, one-tap views, a 2D blueprint plan,
  street view at eye level, and a card for every building saying when it was built **and how
  we know**.

### 1.2 The one rule: never show a guessed date

The first version filled every gap with an estimate ("built about 1960") and showed it on the
card. Readers who knew the campus spotted the wrong ones at once (a sorority house "about 1960"
for a chapter founded in 2008; a student tower "about 2008" that opened in 2018), and after that
they trusted nothing on the map. So:

1. **A building gets a year only from a source, and the source is recorded.** In `history.js`
   it is the `src:` field; on the card it is "Date from". `history.js` says it at the top:
   "Never put a guessed year here: a wrong date on the map reads as a fact."
2. **A date less exact than a year is said in words** (`yt: 'the 1970s'`, `yt: 'begun 1935'`,
   `yt: 'after 1985'`) and placed in the middle of the range.
3. **An undated building appears only from the first source that shows it standing**, and the
   card says which. That is a fact ("it stood by then"), not a guess at when it was built. The
   evidence, earliest wins (`catalog.js`, `push()`):
   - the USGS historical topographic maps ("standing by 1954", or "between 1954 and 1968" when
     the earlier edition clearly leaves it out);
   - the county's aerial photographs ("standing by 2000 (aerial photograph)");
   - a record that it stood by a year (`by:` in `history.js`, e.g. renovation drawings dated
     1992 in the archives);
   - OpenStreetMap's first mapping of it (version 1 of the way: "standing by 2014");
   - otherwise it shows only today ("not confirmed").
4. **Things whose dates are not recorded at all** (walks, car parks, street furniture, lamps,
   parked cars) get no dates of their own: they appear with the dated buildings near them
   (`nearYear()` in `main.js`).
5. **Descriptions carry no flourishes that are not in a source** ("one of the first in the
   South", "its bells ring the hours"). If a fact is from memory and you cannot find it, leave
   it out.
6. **Visual facts need sources too.** Tech Tower's TECH signs run *across* each face, not
   stacked; the Kessler Campanile is a spiralling obelisk of 244 plates, not a blade. Search for
   a description of how a landmark looks before modelling it, and say in the code where it came
   from.

The clock follows the rule as well: the "what went up this year" list in `clock.js` counts only
campus buildings with sourced years ("estimates are not news").

### 1.3 How the card says it

`yearText()` and `placeFor()` in `gatech/js/data/places.js` turn a record into words. Keep these
forms for a new campus:

| Evidence | "Built" fact on the card |
|---|---|
| sourced year | `1931`, or the `yt` words (`the mid-1930s`) |
| USGS map, earlier edition clear | `not recorded; between 1954 and 1968 (USGS maps)` |
| USGS map only | `not recorded; standing by 1954 (USGS map)` |
| aerial photograph | `not recorded; standing by 2000 (aerial photograph)` |
| a campus map (Archives) | `not recorded; standing by 1972 (campus map)` |
| OSM first mapping, or a record | `not recorded; standing by 2014` |
| nothing | `not confirmed` (shown only today) |
| a whole neighbourhood with a known history but no house dates (Home Park) | `not recorded (Home Park was built up from 1901; shown from 1925)` |

The aerial wording is deliberately "on the county's photograph of 2000", never "built between":
see 4.7.2 for why.

### 1.4 Check each era against what people remember

Someone who knew the campus in 1920, 1959 or 1984 will judge those years first. What they
noticed at Georgia Tech, and what fixed it:

- **Surroundings matter as much as the campus.** In 1959 a working-class neighbourhood stood
  west of Hemphill Avenue; Georgia Tech's urban renewal projects (R-85, R-111, 1960s) cleared it
  for West Campus. Home Park, north of Tenth Street, was built up from 1901 for the Atlantic
  Steel workers. Showing those (schematically, labelled) made 1959 recognisable; an empty green
  field round the campus did not. Search for "<campus> urban renewal" and the history of each
  neighbourhood round the campus.
- **The edge of the map counts as a missing building.** "I still see missing buildings" turned
  out to be the edge: the first map was the campus plus a street or two (2.3 × 1.8 km), and from
  any height Midtown's towers, Downtown and Atlantic Station were empty hills. Map the whole
  terrain square and thin the street life outside the campus to keep it fast (5.10).
- **Mixed-up identities.** The 1911 YMCA is today's Alumni/Faculty House, not the Bradley
  Building (1951). Match old names to today's buildings through the preservation plan, not by
  guess.
- **Conflicting dates.** The Coon Building is 1912 in one source and 1920 in the preservation
  plan: prefer the plan and note the conflict.
- **Modern streets and walks in old years** give it away at once: walks, service roads and
  West Campus's streets come with the buildings they serve.
- **Fraternity and sorority houses** ("frat houses on Fowler before 2003"). The chapters own
  them, so the university's lists leave them out, and the USGS maps leave out houses even beside
  the campus (the 1929 Chi Phi house is missing from the 1954 map). What worked: the National
  Register nomination of any listed house (it describes its neighbours too: "the Phi Delta Theta
  house to its north, built in the 1940s"), chapter and housing-corporation histories,
  architects' and builders' portfolios, the local Jewish paper for AEPi, the archives' finding
  aids ("house renovation drawings, 1992" = it stood by 1992). Search by street address. Many
  chapters rebuilt before 1996, so record "a chapter house here since 1956" when the source
  does not say the present building is that one.
- **Imported campus data is evidence too.** Georgia Tech's own building outlines were imported
  into OSM in 2009 with only `gatech:*` tags (no `building=*`), so the first-mapped check skipped
  them and 137 buildings showed only today. Count such imports (4.2).
- What the map still cannot show: buildings that stood and are gone with no record of where
  (WWI barracks, shacks), the houses east and south of campus in the early years, and the older,
  smaller shapes of buildings later enlarged (footprints are today's).

---

## 2. Architecture on one page

### 2.1 Files

```
<site>/index.html             the page (markup the shared UI expects; import map to ../vendor/three)
<site>/style.css, thumb.jpg
<site>/textures/              procedural textures (tools/gen_textures.py <site>)
<site>/data/                  generated data, loaded by main.js
  osm.json                    footprints, parts, roads, areas, trees, furniture   (gen_osm.py)
  terrain.png                 elevation, 16 bits in R and G                      (gen_terrain.py)
  topo.json                   USGS maps: first edition showing each building, lost outlines (gen_topo.py)
  aerial.json                 first aerial photograph showing each building; extra outlines (gen_aerial.py decide)
  atlsurvey.json              city historic survey dates                         (gen_atlsurvey.py)
  wiki.json                   Wikipedia infobox years                            (gen_wiki.py)
  lidar.json                  measured roofs, plant, the stadium bowl            (gen_lidar.py zones, stadium)
  canopy.json                 measured trees                                     (gen_lidar.py trees)
  roofs.json                  roof colours from the latest orthophoto            (gen_aerial.py roofs)
  photos.json                 card photographs with credits                      (gen_photos.py)
<site>/js/data/
  site.js                     frame, heightmap, year range, school name, milestones
  history.js                  sourced years by building number / name; LOST; neighbourhoods; STADIUM
  gtplan.js                   preservation-plan catalogue (generated by gen_gtplan.py; do not edit)
  towers.js                   towers described by sources (material, crown, year)
  places.js                   stories, groups, card text (yearText, placeFor)
<site>/js/
  main.js                     SpotApp subclass: loads data, builds the scene, picking, walking, views
  catalog.js                  osm.json + history + evidence -> dated building records
  buildings.js                all buildings on one mesh, drawn by the clock; facades in the shader
  ground.js                   terrain, painted land cover, platforms (addFlat)
  roads.js                    streets, walks, steps, crosswalks as geometry
  trees.js, grass.js          lidar trees with leaf cards and bark; grass blades near the camera
  cars.js, furniture.js       period cars and lamps; benches, bins, racks, fountains, flagpoles
  landmarks.js                the stadium stand by stand, signs, domes, crowns
  clouds.js                   a cumulus layer
  clock.js, tour.js           the year clock and dock; the guided tour
  blueprint.js, streetview.js the 2D plan; street view with the mascot and the mini map
shared/app/shell.js           SpotApp: renderer, camera, Explore / Fly / Walk, flights, places, labels, loop
shared/app/ui.js, tour.js     toolbar, cards, settings, walk hints; the tour engine
shared/engine/                sky, atmosphere, labels, walk (WalkController), walkworld, fly, heightfield
tools/                        the generators (Python) and dump_catalog.mjs
```

### 2.2 The frame

- World axes: **x = east, y = up, z = south**, in metres. Origin at the campus's oldest building
  (Georgia Tech: Tech Tower, 33.77263 N, 84.39477 W). `y = 0` is `SITE.baseASL` metres above sea
  level (298 m, the ground at Tech Tower).
- Every tool converts lon/lat the same way: `x = (lon - lon0) * 111319.5 * cos(lat0)`,
  `z = -(lat - lat0) * 110857.0`. All data files share this frame, so pixels, outlines and lidar
  cells line up without reprojection in the browser.
- Units in the files: `osm.json` coordinates are decimetres stored as integers (`scale: 10`);
  `lidar.json` heights and rings are decimetres; `canopy.json` is half metres (`unit: 0.5`).

### 2.3 The catalog

`buildCatalog(osm, terrain, topo, more)` in `catalog.js` makes one record per footprint or part:

```
{ id, name, num, campus, built, gone, undated, seenBy, seenHow, mapBy, mapAfter, yt, src,
  polys, h, minH, levels, storey, look, roof, base, low, cx, cz, area, note, arch, ... }
```

- Where a year comes from, in the code's order: `BY_ID` (by OSM id) / `TOWERS` (only when it
  gives `y`) / `BY_NAME` / `BY_NUM` in `history.js`, with the preservation plan (`PLAN`, by
  building number) overriding the table's year, and the Fact Books (`factbook.json`, by number)
  where neither gives one; then OSM's own date tags; then Wikipedia; then the city survey. No year: `undated`, and `built` becomes the earliest evidence (1.2, rule 3) or
  `TODAY`.
- `gone` defaults to `FOREVER` (99999). Lost buildings, map-only lost shapes, schematic
  neighbourhoods and aerial-only demolitions are added as records of their own (4.8).
- A building whose OSM `building:part`s cover at least 60% of its outline is drawn by its parts
  and its outline is hidden. Where lidar measured the building, the measured roofs replace the
  hand-mapped parts unless `history.js` gives a height or keeps the parts (`parts: true`).
- `groundOf()` samples the terrain every 3 m along the walls: `base = max(lowest, highest - 0.6)`
  and `low = lowest` (5.3).
- `applyLidar()` then applies the measured roofs (4.5.6).
- `tools/dump_catalog.mjs <site>` prints the records as JSON with **source dates only** (no map
  evidence), for the tools that check evidence against sources (`gen_topo.py`, `gen_aerial.py`).

### 2.4 The building renderer

`buildBuildings(records, terrain)` in `buildings.js` extrudes every record into **one mesh**
(about 4 million vertices at Georgia Tech, not indexed). A vertex carries only what differs
within a building, 11 floats, built in typed arrays (`Float32Array`s that double when full):

| Attribute | Floats | What |
|---|---|---|
| `position` | 3 | |
| `aWall` | 4 | position along the wall's run, height above the base, the run's length, kind (wall, door, flat, pitched, under, green, solar) |
| `aGround` | 1 | ground height under the vertex (plinth, doors, lower floors) |
| `aMisc` | 2 | the top of its part; a style override (rooftop plant), else −1 |
| `aRec` | 1 | the record's index |

Everything that is the same for a whole building is in a small float texture (`DataTexture`,
1,024 texels wide, four texels per record), read in the vertex shader with `texelFetch`:

| Texel | What |
|---|---|
| 0 | `built` (negative when undated), `gone`, base, the whole building's height (its parts included) |
| 1 | style index, seed, storey height, highlight index (the host building's, so parts light up together) |
| 2 | roof colour from the photograph (w = 1 when known) |
| 3 | facade colour from a source (w = 1) or glass tint (w = 2) |

There is no normal attribute: the material uses flat shading (normals from screen derivatives)
and draws both sides. Once uploaded, the browser's copies of `aWall`, `aGround`, `aMisc` and
`aRec` are dropped (`freeAfterUpload`); positions stay, for picking. (Before commit `4cce2b2`
every vertex carried 27 floats, built in plain arrays; see 8.2.)

The year is one uniform, `BUILD.uYear`. Changing the year changes the uniform; nothing is
rebuilt. The vertex shader (`GROW`) computes:

- `gk = clamp((uYear - (built - 0.85)) / 0.85)`: the building goes up through the 0.85 years
  before completion;
- undated buildings (negative `built`) use 0.0005 instead of 0.85: they appear at once, with no
  construction phase;
- `vis = min(gk, (gone - uYear) / 0.35)`: it comes down in the 0.35 years before demolition;
- **floor by floor**: the number of floors is the whole height over the storey (at least
  2.8 m), and fragments above the floor reached (`vLevel`) are discarded, so a building under
  construction is cut off at a floor. Its back faces show as the cut concrete floor slab. It is a
  bare concrete frame first and gets its facade when finished;
- out of its years it is moved 60 m below its base, out of sight;
- a glow for the first year after completion.

Picking uses `triRec` (triangle index to record index) and checks `standing(r, year)`.
`BUILD` also holds `uSel` (selected record), `uDim` and `uNight` (lit windows at dusk).

### 2.5 Everything else on the clock

All of these read `BUILD.uYear` in their own shaders:

- **Ground** (`ground.js`): the heightmap under three painted land-cover canvases (road / lawn /
  paving; water / track / freeway; lot paving year and walks). Streets are dirt before about
  1925, car parks are yards until they are paved (with the first dated building within 60 m, not
  before 1945), the freeway's footprint is red clay before 1951.
- **Roads** (`roads.js`): ribbons with the year in `aYr` from `nearYear()`; paint after 1950.
- **Trees** (`trees.js`): each tree has a year spread between 1885 and 1960 (not a record, and
  never shown on a card) and grows for 15 years.
- **Cars, lamps, furniture**: appear with `nearYear()`; furniture never before 1925.
- **Landmarks** (`landmarks.js`): a list of timed objects (`add(obj, from, to)`), updated from
  `onYear()`.
- **Grass blades**: only from 1925.

### 2.6 The shared app shell

`shared/app/shell.js` (`SpotApp`) owns the renderer, camera, OrbitControls, the three ways to
move (Explore = orbit, Fly, Walk), camera flights, places and labels, the frame loop and the
test hooks (`window.__app`, `__ready`, `__stillDone`, `__error`). A spot subclasses it, passes a
config (`id`, `site`, `bounds`, `fly`, `views`, `hour`, `fogDensity`, `walkFallback`, `walkHint`,
`reserved`, `welcome`, `toggles`, ...: the full list is the comment at the top of `shell.js`),
builds its scene in `build(progress)` and fills in the hooks it needs (`configureWorld`,
`keepOutOfStone`, `solidAt`, `labelVisible`, `onFrame`, `tourStops`, ...).

### 2.7 How the year slider works

`YearClock` in `clock.js`:

- `set(year)` writes `BUILD.uYear.value` and calls `onYear(year)` (landmarks, blueprint);
  years are fractional, so a building can be half built.
- Play runs at 2.2 years per second (3×: 7, ⅓×: 0.7); `animateTo(year, secs)` is what the tour
  uses; `step(±1)` for [ and ]; P or Space toggles play (Space not while walking or flying).
- The dock shows the school's name for the year (`schoolName()` in `site.js`), the milestones
  (`MILESTONES`), the number of campus buildings standing, and what went up or came down.
- The range is `YEAR0`..`YEAR1` in `site.js` (1885..2026). `TODAY` in `catalog.js` (2026) is the
  year undated buildings appear: keep both current.
- Off-campus buildings can be hidden ("Show the city round the campus"): `setCityVisible()`
  sets their `built` to 99990 in the per-building texture, again without a rebuild.

### 2.8 The load sequence (`main.js`, `build()`)

Textures; `osm.json` (required) and the optional data files (`topo`, `atlsurvey`, `aerial`,
`lidar`, `roofs`, `wiki`, `photos`, `canopy`: a missing one is `null`, not an error); terrain;
`terrain.addFlat()` for the stadium **before anything is placed**; `buildCatalog`; the spatial
index (30 m cells) behind `recordsAt()`, `standingAt()` and `nearYear()`; ground painting and
mesh; buildings and contact skirts; roads; landmarks; trees, cars, lamps, furniture, grass,
clouds; places; the clock; views, picking and aim; the blueprint.

---

## 3. Setup

### 3.1 Python

The build machine used Python 3.13 with a virtual environment that sees the system packages
(numpy and pillow were system-wide):

```
python3 -m venv --system-site-packages <venv>
<venv>/bin/pip install numpy scipy opencv-python-headless shapely pyproj pillow pyarrow "laspy[lazrs]"
```

Versions that worked: numpy 2.5.3, pillow 13.0.0, scipy 1.18.1, opencv-python-headless
5.1.0.95, shapely 2.2.0, pyproj 3.8.0, pyarrow 26.0.1, laspy 2.7.0, lazrs 0.8.2. (DuckDB was
tried for Overture and dropped: its extension server was blocked.)

| Tool | Needs |
|---|---|
| `gen_osm.py`, `gen_wiki.py`, `gen_photos.py`, `gen_atlsurvey.py` | standard library + `curl` |
| `gen_terrain.py`, `gen_textures.py` | numpy, pillow |
| `gen_overture.py` | pyarrow, shapely |
| `gen_topo.py` | numpy, pillow, pyproj, opencv |
| `gen_aerial.py` | numpy, pillow, opencv; `node` (runs `dump_catalog.mjs`) |
| `gen_lidar.py` | numpy, scipy, opencv, shapely, laspy with lazrs |
| `gen_gtplan.py` | `pdftotext` (poppler-utils) + `curl` |

Run the tools with the venv's interpreter from the repository root, e.g.
`<venv>/bin/python3 tools/gen_lidar.py grid <site>`.

### 3.2 Node and Playwright

- Node 22 (v22.23.5 here) for `tools/dump_catalog.mjs` and the test scripts.
- Playwright (1.63.0 here) with Chromium for headless renders. On the build machine it was
  installed globally and found through `NODE_PATH`, with browsers under
  `PLAYWRIGHT_BROWSERS_PATH`; elsewhere `npm i playwright && npx playwright install chromium`.
- Headless Chromium renders with software GL: slow, so tests use still mode (7.1).
- Any static server works for viewing (`python3 -m http.server`, then
  `http://localhost:8000/<site>/`). If a local server is not allowed, serve files from the test
  script (7.2).

### 3.3 Network hosts each tool needs

| Tool | Hosts |
|---|---|
| `gen_osm.py` | `api.openstreetmap.org` (`/api/0.6/map`, and `/api/0.6/ways?ways=IDv1,...` / `relations` for first mapping). Overpass was blocked from the build machine; the API was not |
| `gen_terrain.py` | `s3.amazonaws.com` (`elevation-tiles-prod/terrarium/15/...`) |
| `gen_overture.py` | the public S3 bucket `overturemaps-us-west-2` (region us-west-2, anonymous, through pyarrow's S3 client) |
| `gen_lidar.py` | `s3-us-west-2.amazonaws.com` (`usgs-lidar-public`) |
| `gen_aerial.py` | the county's ArcGIS server (Georgia Tech: `gismaps.fultoncountyga.gov`) |
| `gen_topo.py` | `prd-tnm.s3.amazonaws.com` (the TNM API itself was blocked; the bucket was not) |
| `gen_atlsurvey.py` | the city's ArcGIS server (`gis.atlantaga.gov`) |
| `gen_gtplan.py` | the university facilities site (`facilities.gatech.edu`) |
| `gen_factbook.py`, `gen_map1972.py` | the university repository (`repository.gatech.edu`, DSpace REST API) |
| `gen_sanborn.py` | `tile.loc.gov` (IIIF images), `www.loc.gov` (item JSON, to find sheets) |
| `gen_wiki.py`, `gen_photos.py` | `en.wikipedia.org` (it answers for Commons files too) |
| `gen_commons.py` | `commons.wikimedia.org` (API), `upload.wikimedia.org` (thumbnails; standard widths only) |
| `gen_openverse.py` | `api.openverse.org` (anonymous), `live.staticflickr.com` (the page hotlinks Flickr thumbnails) |
| photographs by hand (4.9g) | `dlg.usg.edu`, `album.atlantahistorycenter.com`, `digitalcollections.library.gsu.edu`, `www.loc.gov`, `tile.loc.gov`, `repository.gatech.edu` |
| the page itself, for viewers | `thumb.wikimedia.org` (card photo thumbnails are hot-linked from `photos.json`) |

The city's open-data Building Footprints layer (`gis.atlantaga.gov`, `OpenDataService1`, layer
10) has a `YEARBUILT` field, but it is empty for all 104,598 footprints (December 2026).

Blocked from the build machine and worth trying first elsewhere: the county assessor's site
(year built for every parcel), the 2009 and 2023 preservation-plan
pages other than the one PDF that downloaded, DuckDB's extension server.

### 3.4 Caches

Everything downloaded is cached under `tools/` (all git-ignored). Sizes for Georgia Tech:

| Directory | What | Size | Keyed by site? |
|---|---|---|---|
| `tools/.osm-cache/gt_<nx>x<ny>_<i>_<j>.osm` | OSM API tiles | 186 MB | yes (`gt_` for gatech, else the site's name) |
| `tools/.osm-cache/first_seen.json` | year of version 1 per OSM id | | ids are global: fine |
| `tools/.osm-cache/<site>_overture.json` | Overture heights and extra outlines | | yes |
| `tools/.osm-cache/wiki_cache.json`, `<site>_wiki_picks.json` | Wikipedia answers; article per building | | cache by query: fine |
| `tools/.osm-cache/lidar/<collection>/` | EPT tiles (`.laz`), `ept.json`, `nodes.json` | 395 MB (479 MB with the grids) | by collection |
| `tools/.osm-cache/lidar/<site>_grid.npz`, `_canopy.npz`, `_missed.json` | 1 m grids | 70 MB, 17 MB | yes |
| `tools/.aerial-cache/<year>_<i>_<j>.jpg`, `<year>.npy`, `<year>_green.npy`, `aerial_sims.json` | photographs and mosaics | 1.3 GB | yes (other sites in `<site>/`) |
| `tools/.topo-cache/` | USGS GeoTIFFs | 143 MB | by file name: fine |
| `tools/.dem-cache/` | terrain tiles | 4 MB | by tile: fine |
| `tools/.gt-cache/` | the preservation-plan PDF | 40 MB | Georgia Tech only |

The OSM tiles carry the site's name (`gt_` for Georgia Tech) and the aerial files of any other
site go in `.aerial-cache/<site>/`, so a second campus does not reuse Atlanta's.

---

## 4. The pipeline for a new campus, step by step

### 4.0 Order at a glance

```
4.1 site constants (every tool's SITES + site.js)
4.2 gen_osm (first pass)  ->  4.4 gen_overture  ->  gen_osm again (picks up measured heights)
4.3 gen_terrain
4.7.9 history.js research starts now (it feeds dump_catalog, which the next steps check against)
4.7.4 gen_topo                      (osm.json, dump_catalog)
4.7.2 gen_aerial fetch / analyse / decide   (osm.json, Overture extras, dump_catalog)
4.5 gen_lidar fetch / grid / zones / stadium / canopy / trees   (osm.json, aerial.json extras)
4.6 gen_aerial roofs                (needs aerial.json; uses lidar.json for heights)
4.7.3 / 4.7.5 / 4.7.6 plan, city survey, Wikipedia   (osm.json)
4.9 gen_photos                      (Wikipedia picks from gen_wiki)
4.11 gen_textures
```

Every data file is keyed by OSM id. When you download OSM again, run everything downstream
again: new buildings have no lidar, colour or evidence until you do.

### 4.1 Site constants and the frame

Choose:

- **Origin**: the campus's oldest building (its centre's lat/lon). Everything is relative to it.
- **Datum**: the ground's elevation at the origin, in metres above sea level. It is
  `SITE.baseASL` in `site.js` and `LIDAR[site]['datum']` in `gen_lidar.py`: they must be equal,
  or every measured roof is off by the difference.
- **Mapped area**: the campus, every neighbourhood round it, and any skyline visible from it, out
  to the edge of the terrain square. Georgia Tech: x −2100..1800, z −2300..2800 (3.9 × 5.1 km),
  7,144 OSM buildings. Do not stop 300 m past the campus (1.4).
- **Year range**: the founding (charter) to today.

Then enter them in every place that has its own copy (all are dicts keyed by site name unless
noted):

| File | Constant | Georgia Tech |
|---|---|---|
| `tools/gen_osm.py` | `SITES[site]`: `lat0`, `lon0`, `bbox` (W, S, E, N), `tiles` | bbox (−84.41746, 33.74737, −84.37532, 33.79338), tiles (10, 12). Also used by `gen_overture`, `gen_lidar`, `gen_wiki`, `gen_atlsurvey` |
| `tools/gen_terrain.py` | `SITES[site]`: `cx`, `cz`, `size`, `res`, `open`, `smooth`, `enc` | cx −150, cz 250, size 5632, res 704, open 55, enc (−200, 300) |
| `tools/gen_lidar.py` | `LIDAR[site]`: `res` (collections), `year`, `area`, `datum`; `STADIA[site]` | GA_Statewide_B3_2018 and GA_Statewide_B2_2018, 2018, (−2100, −2300, 1800, 2800), 298.0; ('Bobby Dodd Stadium', 'Hyundai Field') |
| `tools/gen_aerial.py` | `SITES[site]`: `area`, `years`, `url` | see 4.7.2 |
| `tools/gen_topo.py` | `SITES[site]`: `crop`, `editions`, `keep`, `skip` | see 4.7.4 |
| `tools/gen_photos.py` | `MANUAL`, `ALSO`, `GENERIC` words | see 4.9 |
| `<site>/js/data/site.js` | `SITE` (lat, lon, utcOffset, timeZone, baseASL), `HEIGHTMAP` (url, cx, cz, size, enc), `YEAR0`, `YEAR1`, `schoolName`, `MILESTONES` | must match gen_terrain's `cx`, `cz`, `size`, `enc` |
| `<site>/js/ground.js` | `MAPPED`, `LAND`, `CORE` (full street life), terrain grid extents in `build()` | MAPPED = the area; CORE x −1450..1050, z −1450..650 |
| `<site>/js/main.js` | `CONFIG.bounds`, `views`, `walkFallback`, `fly`, `hour`, `fogDensity` | bounds = the area |

The area rectangle appears in at least five files (gen_lidar, gen_aerial, ground.js MAPPED,
main.js bounds, and the bbox in gen_osm); keep them in step.

Then copy `gatech/` to `<site>/` and replace what is Georgia Tech's own (10.1 lists it). Add
the spot to the hub `index.html`. `main.js` loads some textures from `../colosseum/textures/`
(grass, soil, cobble, asphalt, brick): keep that folder or generate those textures for the new
site.

### 4.2 OpenStreetMap: footprints, streets, lawns, trees, furniture (`gen_osm.py`)

```
python3 tools/gen_osm.py <site>          # writes <site>/data/osm.json
```

- **Inputs**: `SITES[site]` in `gen_osm.py`; optional `tools/.osm-cache/<site>_overture.json`
  (4.4).
- **What it does**: downloads the bbox in `tiles` small boxes from the OSM API's `map` call
  (`curl --max-time 180`, 1.5 s between tiles, cached), and keeps: buildings (outer rings and
  holes; name, short name, `gatech:BLDG_NUM` as `num`, type, levels, height, min height, roof
  shape and levels, colour, material, `wikipedia` / `wikidata` tags, and any year from
  `building:year_built`, `start_date`, `construction_date`, `year_built`, `year_of_construction`,
  `opening_date`); building parts; roads by class (motorway ... footway, steps, rail) with bridge,
  tunnel, layer, lanes, sidewalk / crossing, surface and width; areas (grass, parks, pitches,
  courts, track, pools, water, woods, shrubs, parking, plazas, construction, stadium); single
  trees; street furniture (benches, bins, bicycle parking, street lamps, fountains, drinking
  water, flagpoles, artworks).
- **First mapping** (`seen`): for every building and part, version 1 of the way or relation, in
  batches of 120 (`/api/0.6/ways?ways=123v1,...`, 1 s between batches, cached in
  `first_seen.json`). It counts as a building if version 1 had `building`, `building:part` or a
  `gatech:BLDG*` tag. **For a new campus, change that test to the campus's own import tags**
  (look at the version 1 of a few campus buildings): Georgia Tech's 2009 import had only
  `gatech:*` tags, and 137 buildings showed only today until the test counted them.
- **Measured heights**: where OSM has neither `height` nor `building:levels` and Overture's
  height source is `USGS Lidar` and at least 2.5 m, the building gets `hl` (the top of the
  roof).
- **Time**: 120 tiles took about five minutes here, plus the first-mapping batches.
- **Check**: the printout (Georgia Tech: `7144 buildings 1365 parts 19069 roads 1839 areas 1320
  trees`, about 4 MB). Look for building numbers and names on the campus buildings: if the
  university's GIS was imported into OSM (check for tags like `gatech:BLDG_NUM`), matching names
  to records becomes trivial. Only about 2% of buildings had OSM date tags here.

### 4.3 Terrain (`gen_terrain.py`)

```
python3 tools/gen_terrain.py <site>      # writes <site>/data/terrain.png
```

- **Source**: AWS Terrain Tiles (Terrarium encoding, zoom 15, from SRTM, ~30 m).
- **Output**: an 8-bit RGB PNG, `res × res`, covering `[cx ± size/2] × [cz ± size/2]`;
  `v = round((elevation + off) * scale)`, `R = v >> 8`, `G = v & 255`. Georgia Tech:
  704 px over 5632 m (8 m per pixel), `enc = (−200, 300)`: 200..418 m ASL in 3.3 mm steps.
- **In a city, use `open=`**: a morphological opening with a disc wider than a block (55 m here)
  removes the roofs and tree canopies the radar saw as ground. Then `smooth` (26 m here).
- `footprints` in-paints monuments the app models itself (used at Giza; empty here).
- **Check**: it prints the range (Georgia Tech: 250.4..326.8 m). It must sit inside what `enc`
  can hold, and `HEIGHTMAP` in `site.js` must repeat `cx`, `cz`, `size` and `enc`.

### 4.4 Building heights from Overture Maps (`gen_overture.py`)

```
python3 tools/gen_overture.py <site> [release]     # writes tools/.osm-cache/<site>_overture.json
python3 tools/gen_osm.py <site>                    # again, to use the heights
```

- Reads Overture's buildings theme (public GeoParquet on S3, anonymous, bbox-filtered with
  pyarrow). The default release is `2026-11-18.0`; pass a current one, as old releases are
  removed.
- Writes `heights` (OSM id -> [height, source]) and `extra`: outlines only Microsoft's model
  traced (no OSM building there). `gen_aerial.py` checks the extras on the photographs before
  any is drawn (4.7.2).
- Georgia Tech: `6042 heights of 7404 buildings; 259 machine-traced outlines`. Of the heights,
  2,236 filled buildings OSM had no height for.
- Use it to **check what is missing**: inside the first (campus) area, OSM had all but 50 of
  1,212 Overture buildings, 47 of them small machine-traced shapes that may be out of date.
- Lidar measures the top of the roof: take a pitched roof's rise off it (the catalog subtracts
  2.5 m for a house, 3.2 m for another pitched roof, 0.8 m for a flat one).

### 4.5 Lidar: every roof and every tree measured (`gen_lidar.py`)

A map outline with one height is a box. Real buildings have wings, setbacks, penthouses,
pitched roofs and rooftop plant, and the USGS 3D Elevation Program's airborne lidar measured
them all. It is public as Entwine Point Tiles on AWS (`usgs-lidar-public`).

#### 4.5.1 Find the collection

List the bucket's collections and read each candidate's `ept.json`: its `bounds` (web
mercator) must hold the site. Georgia Tech: `GA_Statewide_B2_2018` (1,894 nodes, 84.7 M points);
`GA_Statewide_B3_2018` touched the area with 11 nodes and 65,052 points and covered 0.0% after
gridding. List every collection that overlaps in `LIDAR[site]['res']`: in `grid` the first
collection with points in a cell wins. Set `year` to the survey's year.

#### 4.5.2 Fetch and grid

```
python3 tools/gen_lidar.py fetch <site>    # EPT tiles over the area (6 parallel downloads, cached)
python3 tools/gen_lidar.py grid <site>     # 1 m grids -> tools/.osm-cache/lidar/<site>_grid.npz
```

- `fetch` walks the octree hierarchy and downloads every node that touches the area: 1,905
  tiles, 395 MB, about three minutes here.
- `grid` keeps, per 1 m cell: the highest return classed as building (6), the highest **single**
  return of class 1 or 6 (a hard surface: leaves give several returns per pulse), the lowest
  **last** return of a multi-return pulse (a roof under trees), and the lowest ground return
  (2). It subtracts `datum`. Check its printout: the classes it saw and the coverage
  (`GA_Statewide_B2_2018 covers 97.2 % of the site`).
- **Check the classes on a deep tile, not the root.** The root of the point tiles is a sparse
  sample: here it held only classes 1, 2 and 7 (unclassified, ground, noise), and I wrongly
  concluded the survey had no building class. The full data has buildings (6) and low, medium
  and high vegetation (3–5). The code uses the building class where it has points and falls back
  to the single and last returns elsewhere, so it works either way.

#### 4.5.3 Roof levels (`zones`)

```
python3 tools/gen_lidar.py zones <site>    # writes <site>/data/lidar.json
```

For each OSM outline (and each confirmed Overture extra), sampled every 0.5 m **in the
building's own axes** (the long side of its smallest enclosing rectangle, so boundaries come out
straight):

1. **Is it in the survey?** At least 20% of cells with returns and at least 60% of those more
   than 2 m above the ground; else "not in the survey" (built after the survey, or under trees
   with no roof seen). A building finished after the survey shows as bare ground or a
   construction site, so this matters.
2. **Heights above the base as the renderer stands it**, not elevations: the ground along the
   walls every 3 m, `base = max(lowest, highest − 0.6)`, the same rule as `catalog.js`. The
   scene's terrain (8 m) is far coarser than the lidar's own ground, so elevations would not
   match.
3. **Fill the gaps.** Returns are sparse (a hard-surface hit in about every other square metre)
   and steep or shiny roofs return little (One Atlantic Center's copper pyramid only on its
   north faces). Fill with a weighted mean of nearby returns (Gaussian, σ = 1.6 cells), then the
   smoothest surface over wide gaps (160 relaxation passes), then a 3×3 median. **Never "nearest
   value"**: it turns slopes into terraces.
4. **Split the roof** where neighbouring cells differ by more than 1.4 m (`STEP`), looking a
   metre in from the walls (so a neighbour's roof seen past a slightly misplaced outline, a
   parapet, or the wall's own returns is not taken for a roof level).
5. **Small pieces** (under 20 m²): 2–60 m² standing 0.8–7 m above the roof round them are
   rooftop plant (up to 14 per building); the rest is speckle, merged into its neighbour.
6. **Thin pieces** with no point 1.25 m inside them are edges, merged: before this rule a
   neighbour's roof became a 100 m sliver on a 16-storey building.
7. **Pitched roofs**: fit flat, gabled and hipped planes; a pitch counts when it halves the
   error (and the roof varies by at least 0.35 m), slope 0.2–2.6, rise at least 1 m, area at
   most 3,000 m².
8. Output per building (decimetres): `t` one roof height; `r` [shape, eaves, ridge]; `z` several
   levels [[ring, top, (shape, ridge)], ...]; `m` rooftop plant; `p: 1` when OSM also has parts.

Georgia Tech, current run: `5162 of 7125 buildings measured; 1233 with several roof levels; 236
pitched roofs; 2464 rooftop units; left alone: not in the survey 1744, edge 130, speckle 89`.
Missed buildings are listed in `tools/.osm-cache/lidar/<site>_missed.json`.

To debug a few buildings: `LIDAR_ONLY=w123,w456 python3 tools/gen_lidar.py zones <site>` prints
each one's cells, coverage, ground and roof median. **It also rewrites `lidar.json` with only
those buildings**: run `zones` again without it afterwards.

#### 4.5.4 The stadium bowl (`stadium`)

```
python3 tools/gen_lidar.py stadium <site>  # adds `stadium` to lidar.json
```

Names the stadium's OSM area and the field's (`STADIA[site]`). It grids the stands at 1.5 m
(the highest hard return in each 2 × 2 m window), fills gaps, then smooths (a 5×5 median, then
a light blur, σ = 1.3), or the seat rows wobble; it keeps cells inside the stadium outline, off
the field, and more than 0.6 m above it. Georgia Tech: `stadium grid 113 x 165, 10495 cells of
stands`. The renderer draws it from the year of the last rebuilding (5.11).

#### 4.5.5 Trees (`canopy`, `trees`)

```
python3 tools/gen_lidar.py canopy <site>   # 1 m grid of the highest vegetation return (classes 4, 5)
python3 tools/gen_lidar.py trees <site>    # writes <site>/data/canopy.json
```

`trees` takes the canopy height above the ground, blanks every building outline grown by 3 m
(returns off a tower's walls are sometimes classed as vegetation), smooths it (σ = 1 m) and
finds local tops (5 × 5 maximum) at least 5 m high. Each tree is as tall as measured and as wide
as the canopy stays above 55% of its top (eight directions, median, 1.5–11 m). A "tree" taller
than 40 m, or taller than 20 m and thinner than 2.5 m in radius, is a wall or a mast and is
dropped. Smaller tops inside a crown are part of it. Georgia Tech: 37,811 trees.

#### 4.5.6 How the catalog uses the measurements

`applyLidar()` in `catalog.js`:

- skips buildings built after the survey year (an undated building first seen after the survey
  counts as newer too) and hidden outlines;
- **treetops over small houses**: under a full canopy the highest returns over a small house can
  be the trees. A house, or any building under 260 m², measured taller than
  `max(12.5, levels × 3.6 + 5)` m keeps the map's height (Home Park's bungalows had come out as
  15 m towers);
- `r`: the eaves become the wall height and the ridge the roof's rise; `t` on a building the map
  says is pitched keeps its pitch, with eaves 1.6 m (house) or 2.4 m below the measured mean;
- `z`: the whole outline rises to the lowest level, and each higher level is a part (`zone`)
  rising from it;
- OpenStreetMap's 3D parts are good where they carry heights (Georgia-Pacific's steps) and rough
  where they carry only storeys: the measured roofs replace them unless `history.js` keeps the
  parts (a dome lidar cannot trace).

### 4.6 Roof colours from the orthophoto (`gen_aerial.py roofs`)

```
python3 tools/gen_aerial.py <site> roofs   # writes <site>/data/roofs.json (needs the latest photograph fetched, aerial.json)
```

The median colour inside each outline on the latest photograph (2022 here): outline shrunk about
1.2 m off the walls, leafy pixels (2G − R − B > 22) and the darkest 12% left out, at least 30%
of the pixels kept. A tall building leans on the photograph, so for buildings over 9 m the
outline is moved (up to 0.22 × its height, at most 18 m) to where the roof is most even. Heights
come from `lidar.json` where measured. Georgia Tech: 6,704 roof colours. Grey boxes became the
real patchwork of white membrane, gravel, black and green roofs.

### 4.7 Dating: the sources, in the order to go to them

The order below is by how many buildings each dated at Georgia Tech, which is the order to spend
time on them. (The order in which the catalog *prefers* them is in 2.3.)

#### 4.7.1 Budget and method for web research

Web search allowed roughly 40 queries per few hours here. Spend them on the buildings people
will click (landmarks, halls, the library, the stadium), 4–6 names per query. Many university
and city sites refused direct downloads from the build machine, so search summaries were often
the only route: ask for one group of buildings at a time and keep the exact phrase that gives
the year.

Best single sources to look for at the start (they list most buildings with years):

1. the campus historic preservation plan (most public universities in Georgia must keep one;
   other states have equivalents): "<campus> campus historic preservation plan <names> year";
2. the NRHP nomination of any historic district on campus (npgallery.nps.gov);
3. the housing office: every residence hall page has "built in";
4. Wikipedia's "Main campus of ..." article, if there is one;
5. county tax assessor data: "year built" for every parcel, off-campus houses included (it was
   not reachable from this build machine; if it is for you, use it first for the city round the
   campus).

#### 4.7.2 The county's aerial photographs, 2000–today (`gen_aerial.py`)

The source that dated the most buildings. Fulton County publishes an orthophoto of the county
for 2000, 2003, 2005–08, 2010, 2012 and every year 2015–2022 (ArcGIS MapServers named
`Imagery/Pictometry<year>_NAIP`, ~0.3 m). Most US counties publish something similar: look in
the county GIS's REST services directory (`/arcgis/rest/services?f=pjson`, folder "Imagery").

```
python3 tools/gen_aerial.py <site> fetch [years...]   # 0.6 m tiles, exported in lon/lat (about 1 GB, cached)
python3 tools/gen_aerial.py <site> analyse [--debug dir]  # compares every footprint across the photographs
python3 tools/gen_aerial.py <site> decide             # writes <site>/data/aerial.json and prints the calibration
```

- `SITES[site]`: `area` (the mapped rectangle), `years`
  ([2000, 2003, 2005, 2007, 2008, 2010, 2012, 2015, 2017, 2020, 2022] here; `analyse` also uses
  2018, which is hard-coded, if fetched) and `url` (the `export` endpoint with `{y}`).
- `fetch` exports 2,400 × 2,400 px tiles (1,440 m) with `bboxSR=4326&imageSR=4326`, so pixels
  line up with the spot's frame. Georgia Tech: 12 tiles per year, 1.3 GB of cache with the
  mosaics; under an hour.
- `analyse` lines each photograph up with the latest one in 480 m blocks (phase correlation of
  edges), then, for each footprint of at least about 20 m², compares its patch (roof and 3 m
  round it) on every photograph with the latest one.
- `decide` turns the comparison into a first year, and checks itself against the sourced years.

What worked, and what did not:

- **Not** "is there a roof edge on the outline": tall roofs lean off their footprints on these
  photographs, so built and empty sites scored the same.
- **Edge similarity** to the latest photograph, with edges as doubled-angle vectors (a gable's
  sunny side flips with the sun between photographs), searched ±4 px (±2.4 m) per footprint.
- **Rank, not raw similarity.** Similarity falls with the years between photographs (other
  cameras, seasons), so each footprint's similarity becomes its rank among all footprints on the
  same photograph (only photographs with more than 1,000 usable footprints). An old building
  keeps a steady rank; a new one rises from low to ordinary the year it is built. The split that
  best divides the series dates it when the rise is clear (after − before ≥ 0.4, after ≥ 0.5,
  no later photograph below 0.25); a series ordinary throughout (mean ≥ 0.5, three in four above
  0.25) means it stood by the first photograph. At least four usable photographs, else no date.
- **Leaves hide roofs**: green canopy (2G − R − B > 20) over 40% of the roof means that
  photograph says nothing, rather than "not built" (2008 and 2010 here were leaf-on).
- **Tall buildings** (over 22 m) are not dated this way: they lean too far and match the street
  grid too well.
- **Outlines OSM lacks** (Overture's Microsoft-only shapes) are compared too, if they overlap OSM
  buildings by at most 20%, and drawn only if they plainly stand on the photographs.
- **Calibrate on the sourced buildings**: 98 right, 19 too late, 10 too early (all but one an
  earlier building on the same spot, or one under construction). So the card says "on the
  county's photograph of 2000", never "built between".
- Result: 2,809 buildings dated (1,947 standing by 2000) and 100 outlines OSM lacked confirmed.
  Buildings standing in 2000 went from 694 to 2,464, in 2005 from 713 to 3,002. (The current
  `aerial.json`, re-run on the full map, holds 3,235 dated and 127 extra outlines.)
- Demolitions are not detected yet (`gone` is always empty), though the catalog can draw them
  (4.8).

#### 4.7.3 The university's historic preservation plan (`gen_gtplan.py`)

Appendix A, "Catalog of Resources", of Georgia Tech's 2023 update has a page per building: its
number, *completion date*, architect and style.

```
python3 tools/gen_gtplan.py               # downloads the PDF, writes gatech/js/data/gtplan.js
```

It runs `pdftotext -layout`, cuts the text between `CATALOG OF RESOURCES` and `GEORGIA
ARCHAEOLOGICAL SITE FORMS`, finds each `Completion Date <year>` line (one year, not a range),
walks back to the building number and name, and reads `Architect` and `Architectural Style`.
pdftotext turns the "ti" ligature into U+FFFD ("Comple�on Date"): the tool replaces it.
`catalog.js` takes these years over the history table's, by building number, citing the plan.
67 buildings: it confirmed about 45 dates, corrected 7 (Hall 1924, Emerson 1906, Boggs 1970,
Guggenheim 1930, Swann 1900, Carnegie 1906, Old Civil Engineering 1939) and gave 15 more a year.

For a new campus the URL, the section markers, the field labels and the output path are all
Georgia Tech's; expect to adapt the parser to the plan's layout.

#### 4.7.3b The university's Fact Books (`gen_factbook.py`)

Georgia Tech's Fact Book (Institutional Research; the facilities table from Capital Planning and
Space Management) lists every Institute building with its number, gross and assignable area and
*year*. Editions 1999–2011 are PDFs on SMARTech, the institutional repository
(`repository.gatech.edu`, DSpace 7). Look for the same at any university: "<campus> fact book"
in its repository or institutional-research site.

```
node tools/dump_catalog.mjs gatech --full > /tmp/cat.json
python3 tools/gen_factbook.py /tmp/cat.json     # writes gatech/data/factbook.json and tools/data/factbook_report.md
```

- DSpace's REST API finds and downloads them without a browser:
  `/server/api/discover/search/objects?query="Fact Book"` → the item's `uuid` →
  `/server/api/core/items/{uuid}/bundles` (the `ORIGINAL` bundle) →
  `/server/api/core/bundles/{uuid}/bitstreams` → the PDF's `content` link.
- A table row in `pdftotext -layout`: name, number, two areas, year. 1999, 2000 and 2002 have no
  year column; 2001 and 2003–2011 do.
- **Editions disagree.** The 2004 edition gives Tech Tower 1900 (every other edition: 1888), and
  a few buildings change year between editions (a renovation or an acquisition). Take the year
  most editions give, not the latest edition's.
- **Numbers**: editions write 031 and 31; strip leading zeros.
- **An annex given its main building's year** carries the complex's year: the O'Keefe gym (33A)
  and a locker room (33B) both get the school's 1924, while the preservation plan dates the gym
  1939. Those are left out.
- The catalogue uses a Fact Book year only where neither the history table nor the plan gives
  one (they cite a construction date; the Fact Book may give an acquisition or rebuilding
  year). It dated 70 buildings that had only map evidence (Brock Practice Facility 2011, Zelnak
  2009, the Army Office 1927, the Luck Building 1987, the Instructional Center 1983...).
- Disagreements of more than two years with our other sources are reported and not changed:
  Bill Moore Student Success Center and Nelson-Shell 1992 (ours 1996), McCamish 1957 (the
  Coliseum's year: ours is the 2012 rebuild), Heffernan House 1927 (ours 1946), Emerson 1925
  (ours 1906, from the plan).
- Where the Fact Book is later than the map evidence (Brock: "seen" on the 2000 photograph), the
  Fact Book wins: footprint matching can match a building that stood on the site before.

#### 4.7.4 The USGS historical topographic maps (`gen_topo.py`)

The single best source for which buildings stood **when, before the photographs begin**: the
USGS Historical Topographic Map Collection has GeoTIFFs of every edition of every quadrangle on
`prd-tnm.s3.amazonaws.com/StagedProducts/Maps/HistoricalTopo/GeoTIFF/<state>/` (list the bucket
with `?list-type=2&prefix=...`). Do this early.

```
python3 tools/gen_topo.py <site> [--debug outdir]   # writes <site>/data/topo.json and a report
```

`SITES[site]`: `crop` (the mapped area, cut at the quadrangle's edge: z to 2500 here),
`editions` ([year, path, title]; Georgia Tech: Bolton (1954); Northwest Atlanta (1954,
photorevised 1968), (1954, photorevised 1968 and 1973) and (1954, photorevised 1983)), `keep` (points inside the real lost buildings,
4.8), `skip` (areas drawn another way: the stadium).

The maps' quirks:

- **Which editions help**: the 1:24,000 maps of the 1950s–80s draw every building outside
  built-up areas as a solid black shape; **photorevised** editions add new buildings in purple
  (each revision keeps the earlier purple). Read the edition note in the bottom margin: a "1954,
  photorevised 1968" print is the 1968 state. The 1990s editions draw almost no buildings in
  cities (only landmarks): useless here. The 1:62,500 and 1:125,000 maps of the 1890s are too
  coarse for buildings.
- **The pink or purple tint** marks built-up neighbourhoods: no houses are drawn there, only
  landmarks (schools, churches with a cross, hospitals, big halls). A missing building means
  something only where the ground round it is untinted. The tool counts a building as absent
  only when it is at most 12% inked, its surroundings at most 15% tinted, and it is at least
  500 m² (bigger than a house).
- **Revisions add but do not reliably remove**: the Shop (demolished 1968) and the Naval Armory
  (1980) are still on the 1983 map. The maps date *first appearance* well; a demolition date
  needs a source, a later edition that leaves it off, or a later building on its ground.
- **Alignment**: each GeoTIFF is resampled into the spot's frame at 1 m (pyproj; the 1950s–80s
  maps are polyconic on NAD27), then each edition is shifted (up to ±40 m) to fit the footprints
  of campus buildings whose years are sourced, first all of them, then only those **outside the
  tint**. Georgia Tech: shifts of 1–11 m, fit 0.60–0.70; residual error about 3 m.
- **A footprint counts as drawn** when at least 60% of it (shrunk 2 m) is inked and the inked
  shape does not spill far outside today's outlines (at most 35%; or 85% inked and 50% spill),
  since the ink may be a predecessor on the same ground (a 1954 church filled most of a 2001
  office block's footprint). Ink on the ground of a building that sources date later is a
  predecessor, never the building.
- **Check the sources against the maps**: the report lists sourced buildings a map shows before
  their year. That caught a "1969" that was only the date of a photograph (the ESM Building is on
  the 1954 map), and confirmed two predecessors (Knowles under the 1996 Success Center, the
  Coliseum under McCamish Pavilion).
- Georgia Tech: 90 buildings dated, 28 lost buildings kept (439 other shapes left out).

#### 4.7.5 The city's survey of historic buildings (`gen_atlsurvey.py`)

```
python3 tools/gen_atlsurvey.py <site>     # writes <site>/data/atlsurvey.json
```

Atlanta's open data has the 2005–2006 survey of historic resources as points with a date
(OpenDataService1 layer 17, "Historic Building"). Each dated point (1800 or later) is matched
to the footprint it stands in, or the nearest within 12 m; generic names ("vacant", "house",
"residence", "apartments" ...) are dropped. Georgia Tech: 60 buildings dated of 123 points.
For another city, find the equivalent layer and change the URL and field names (`NAME`,
`ADDRESS`, `DATE_`). **Check a field's values, not just its name**: the city's building
footprint layer has a `YEARBUILT` field that is empty, and the county parcel layer has no
building years.

#### 4.7.6 Wikipedia's articles about the buildings (`gen_wiki.py`)

```
python3 tools/gen_wiki.py <site>          # writes <site>/data/wiki.json
```

- **Geographic search, not one search per building**: `list=geosearch` with a 1 km radius and
  500 results, on a grid of centres 0.012° of latitude by 0.014° of longitude over the bbox,
  finds every article with coordinates over the site. Wikipedia rate-limits a shared address
  hard (429s after a handful of quick calls): the tool waits 1.5 s between calls, backs off
  15 s × attempt on errors, and caches every answer (`wiki_cache.json`). Georgia Tech: 16
  searches found 456 articles with coordinates; 150 are matched to buildings.
- **Match an article to a building only** by OSM's `wikipedia` tag; by the building's name in
  the title, within 120 m (parking decks excluded); or, for a building with no name, by the
  article's point inside its outline. An article about a company, a namesake or another building
  of the same name is never used.
- **Take the year only from a building's infobox** (building, skyscraper, NRHP, church, hotel,
  station, stadium, tower, library, house, ...), from completion or opening fields; never
  `established` (an institution's founding: the first pass dated Architecture West to 1885,
  Georgia Tech's founding). A range of up to six years gives its last year.
- **Skip articles about demolished buildings** (the lead says "was demolished / razed / torn
  down", or the infobox has a demolition date).
- Georgia Tech: 79 buildings, mostly Downtown and Midtown.

#### 4.7.7 OpenStreetMap's own date tags

Read by `gen_osm.py` (4.2). Only about 2% of buildings had them here; on the card the source
reads "OpenStreetMap (start date)". They rank above Wikipedia and the city survey in the
catalog.

#### 4.7.8 OpenStreetMap's first mapping

The last resort, and a weak one in cities mapped late: most of Atlanta was first mapped in OSM
in 2009–2014, so without the old maps and photographs every year before that looked empty
("an insane amount of buildings not appearing"). It is a fact (standing by then), so it is
shown, but treat it as the floor, not the answer.

#### 4.7.9 Sources found one by one (`history.js`)

Everything else goes into `history.js`, by building number (`BY_NUM`), by name (`BY_NAME`) or by
OSM id (`BY_ID` in `catalog.js`). Fields: `y` year completed, `yt` words, `g` year demolished,
`by` stood by (a record, not a completion), `lv` storeys, `h` height, `look` facade style,
`roof`, `nm`, `note` (one line of history), `arch`, `src`. Sources that worked at Georgia Tech:
the National Register nomination of the historic district (1978), the preservation plans, the
housing office pages, the archives' finding aids, the news office ("Hidden [campus]" features),
the athletics department (stadium history), the alumni magazine ("ghost buildings"), the student
newspaper, chapter histories, SAH Archipedia, Living New Deal.

#### 4.7.10 Georgia Tech's campus map of 1972 (`gen_map1972.py`)

The university repository (SMARTech, `repository.gatech.edu`) holds the Archives' campus maps
(Campus Map Collection, VAC355). The map of 1972 is building footprints only, no labels: Georgia
Tech's buildings filled, everyone else's (the fraternity houses, Home Park) in outline. A 210 MB
TIFF.

- `fit` turns it round (south is at its top) and matches its filled buildings against Georgia
  Tech's buildings standing in 1972: 1.11 px/m at quarter size, 1° (correlation 0.49). Locally out
  by about 6 m (`local` measures it round a group of footprints).
- Read it **by eye** (`sheet <ids>`: each footprint on the map with the contrast raised, plain and
  outlined). A building counts as standing in 1972 only where the map draws the same shape in the
  same place. An automatic score (share of the outline on a drawn line) did not separate old from
  new: the map is busy with contours, lot lines and hatching.
- Results go into `history.js` as `by: 1972` with the source; the card says "not recorded;
  standing by 1972 (campus map)". Nine Greek houses so far (`tools/data/map1972_report.md`).
- **Houses on the map that stand no longer** (`LOST72` in `history.js`): traced by eye in frame
  metres from a close-up of the map beside Fulton County's photograph of 2000 (both resampled to
  the frame, today's footprints and a 10 m grid over them), corrected by the local offset
  (checked on a neighbour that matches: it varies by block, up to 10 m). Each is a `House`
  record, not Georgia Tech's, undated, shown from 1972 ("standing by 1972 (campus map)") until
  the year it was gone by, with the evidence in `gt`; a courtyard is a `hole`. The map has no
  labels: the card names the lot ("the lot of today's Delta Upsilon house"), not the owner.
- Other maps in the collection: 1947 (campus), 1968 (parking), 1991 (a master-plan slide:
  plans draw proposed buildings, do not date from them), 2002 ("Period of Construction",
  colour by era, the Greek houses in gold as not the Institute's).

### 4.8 Lost and demolished buildings

Four kinds of record in `catalog.js`, all with `lost: true`:

1. **Lost buildings in the history** (`LOST` in `history.js`): `at` (centre), `w × d`, `rot`,
   storeys or height, look, roof, `y`, `g`, `note`. Positions come from the sources ("its site is
   now Harrison Square"): place it on the successor's footprint or the named open space, at an
   approximate size, and say so. `map: '<kind>'` takes the outline from `topo.json` (the shape
   kept with that name in `gen_topo.py`'s `keep`); `fp: '<osm id>'` uses a present building's
   outline (and says so); `round: r` draws a round building.
2. **Shapes on the USGS maps that stand no longer** (`topo.json` `lost` with no history record):
   named "Building" or "Church", shown from the first edition that draws them until the first
   that clearly leaves them off, or until a later building rose on their ground; still on the
   last map means "not recorded (on the maps until 1983)". To find them: leftover solid shapes
   are candidates, but lettering, railway ties, dashed road edges and the tint's dot screen pass
   every automatic filter (at least 8 m across, boxy, not a long strip). **Check every kept shape
   by eye**: `--debug` writes `sheet_kept_*.png` and `sheet_candidates_*.png` contact sheets;
   list a point inside each real one in `keep`, naming churches (a cross on the map) and the
   lost buildings of the history. Here: 29 of about 120 candidates were buildings.
3. **Buildings gone since the photographs began** (`aerial.json` `gone`): the catalog can draw
   them ("between <last> and <goneBy> (aerial photographs)"), but `decide` does not detect them
   yet.
4. **Lost neighbourhoods** that shaped the campus (Techwood Homes, 1936–1995; the West Hemphill
   houses, 1905–1965): if their layout is not surveyed, draw them schematically, say so on the
   card (`yt: 'schematic: shown 1905–1965'`), and keep them out of `dump_catalog.mjs`'s output
   (it drops `techwood` and `schematic` records) so they never count as evidence.

Stadiums grow stand by stand: model each stand and its removal as its own timed piece
(`STADIUM` in `history.js`); the athletics department's history usually lists every expansion.

### 4.8b The Sanborn fire-insurance maps: the neighbourhoods of 1899 and 1911 (`gen_sanborn.py`)

The Sanborn Map Company drew every building of a city's built-up blocks for the fire insurers:
its outline, its material by colour (pink brick, yellow frame, brown fireproof, blue stone),
storeys and use, and every street. The Library of Congress has them online, public domain, as
IIIF images (`tile.loc.gov`; the item JSON at `www.loc.gov/item/sanborn<id>/?fo=json` lists the
sheets). For Atlanta: 1886, 1892, 1899 and 1911 (four volumes). **1924–1962 are catalogued but not
scanned** (`"digitized": false`): do not plan on them.

```
node tools/dump_catalog.mjs gatech --full > /tmp/cat.json
python3 tools/gen_sanborn.py /tmp/cat.json [--debug dir]   # gatech/data/sanborn.json, tools/data/sanborn_report.md
```

1. **Find the sheets.** Each volume's key map (the first image after the title and index) shows
   the sheet numbers over the streets; the index lists "specials" by name (1899: "School of
   Technology ... 109"). Georgia Tech: 1899 sheet 109 (the campus alone; nothing round it was
   mapped yet), 1911 volume 1 sheets 48–50 and 58–59 (the campus, the athletic field, and the
   blocks south of North Avenue where Techwood and Clark Howell Homes went).
2. **Buildings are the colour fills** (HSV at half resolution, about 0.1 m a pixel): close 7 px
   over the lettering and wall lines, open 5 px, outer contours, drop under 5 m² and anything
   touching the sheet's edge (the binding is brown). Porches and sheds are drawn uncoloured and
   drop out by themselves.
3. **Put each sheet on the frame by street crossings that still exist**, read off a 13–15%
   preview (affine with four or more, a similarity with two). Check each street first: Williams
   Street moved for the Downtown Connector, Spring Street now ends at Pine, Fowler no longer runs
   south of North Avenue. Residuals 1–4 m.
4. **A sheet may not be to scale everywhere**: 1899's sheet 109 shortens the open ground between
   the buildings and Third Street by about 55 m (Third Street would land on Chapin and Holland).
   It is placed roughly, then fitted by ICP on the 1911 outlines of the same brick buildings
   (median 0.5 m).
5. **Matching**: an outline over most of a present building of about its size is that building
   ("standing by 1911" for an undated one; a sourced year after the map means the map's building
   was a predecessor: drawn as demolished, and reported). The rest are demolished buildings (749
   here, 707 of them frame houses).
6. **When they came down**, in this order: a building with a sourced year on their ground; a
   housing project's cleared site (the hull of Techwood or Clark Howell Homes' buildings); a later
   map without them; otherwise the last evidence they stood: a USGS map that draws a building
   there, or the **1954** USGS tint over their blocks (the 1954 survey tints built-up blocks
   instead of drawing houses; the photorevisions of 1968–1983 kept the old tint, so they do not
   count). Houses are too small for the USGS maps' absence to mean anything (4.7.4). With no end
   recorded the card says so and the house is shown through its last year of evidence (`gone` =
   last + 1.4: the renderer takes a building down in the months before its end).
7. **Streets**: the sheet's streets, traced as centre lines on the preview (in the tool), are
   kept where they run more than 7 m from any street of today; each is shown until the first
   sourced building across it or a housing project over it, else while the buildings along it
   stand. Today's streets that cross a house of the maps are held back until it is gone
   (`buildRoads(..., { streets, until })`; the kerbs too).
8. **Looks**: frame houses under 260 m² are `house` with a hipped or gabled roof, one storey
   under 125 m², two above, painted clapboard (`wallC`), not the house style's random brick;
   brick ones `oldbrick`. The storeys written on the sheet are not read (no OCR here).
9. **Campus**: only those on the campus block (Cherry to Fowler, North Avenue to Third Street)
   count as Georgia Tech's, and not under 40 m² (privies, sheds).

`gen_topo.py`'s `load(site)` gives the USGS editions in the frame (shifted as it fits them) to
other tools; it needs `pyproj`.

### 4.9 Photographs for the cards (`gen_photos.py`)

```
python3 tools/gen_photos.py <site>        # writes <site>/data/photos.json (run gen_wiki first)
```

- Takes `gen_wiki.py`'s article for every building (dated or not, from
  `<site>_wiki_picks.json`) plus `MANUAL` (buildings whose map name differs from their
  article's title, and lost buildings), lists each article's images and asks for each file's
  thumbnail (800 px wide), page, author, licence and date.
- Keeps a file only if: its name does not look like a logo, map, seal, icon, flag, diagram,
  signature, chart or SVG; it is JPEG or PNG at least 500 px wide; it has a licence; it is shown
  on fewer than three of the articles (a navigation box's picture is shared by many); and its
  file name or description names the building (a word of the title, or of `ALSO`, other than the
  `GENERIC` words: for a new city and university, replace 'atlanta', 'georgia', 'tech',
  'institute' there). Up to 10 per building, oldest first.
- The card shows each photograph with its year, author and licence, linking to the file page.
  Georgia Tech: 127 buildings, 315 photographs.

### 4.9b Historical photographs for every building (`gen_histphotos.py`, `fetch_histphotos.py`)

The cards put historical photographs first, oldest first, ahead of today's. How they were found
at Georgia Tech (52 photographs of 23 buildings, 1899-1996; `tools/data/histphotos_report.md`):

- **Where they were**: almost all on Wikimedia Commons, as scans of the school's own publications
  that are in the public domain: the Bulletin (1911-1921), the Blue Print yearbook (1908-1972), the
  Technique, the Alumnus. Search Commons categories for the school and its buildings, and the
  publications' own categories. The Library of Congress had only campus-wide views (no building
  named). The university's repository had many archive photographs but no rights statement:
  none used.
- **Rules**: public domain or a free licence, stated by the source; a photograph is kept for a
  building only if its own title, description or caption names the building or a documented
  former name (look up former names first: the Electrical Building is the Savant Building, the
  Rockefeller YMCA the Alumni and Faculty House); the year is the source's date (an estimate is
  captioned "about"; a decade alone, e.g. "1960s", is no year). A photograph dated more than a
  year before the building's recorded year most likely shows an earlier building: the site leaves
  it off (`main.js`), unless its caption says it is the construction or the building before a
  rebuilding.
- **Review what an agent brings back** before it goes on the site: hosts (only the sources asked
  for), no markup or instructions in captions, ids that exist, dates against the buildings'.
- **Wikimedia limits**: ask slowly (one request every 3 s, API calls batched 50 titles at a time),
  and only for its standard thumbnail widths (500, 1280); other widths and fast clients get 429.
  `thumb.wikimedia.org` may be refused by a proxy: the same paths work on `upload.wikimedia.org`.
- **Keep copies**: `tools/fetch_histphotos.py` fetches each image once at 1280 px, makes the 500 px
  thumbnail locally and points the data at `img/hist/` (the credit and licence stay on the card):
  hotlinked images fail when the host throttles.
- **To fill the gaps**: the Blue Print and Bulletin scans up to 1928 on the Internet Archive and
  HathiTrust, National Archives photographs of New Deal construction, National Register
  nomination photographs (NPS), postcard collections (Boston Public Library's Tichnor
  collection), and the university archives if they give a rights statement.

### 4.9c The Blue Print yearbooks after 1930 (third batch of historical photographs)

The owner decided (1 December 2026) to use the Blue Prints after 1930. All volumes 1931–1980 are on
SMARTech (`/server/api/discover/search/objects?query="Blue print" yearbook`), each split into
section PDFs with a TEXT bitstream. Method:

1. List each volume's bitstreams (`/core/items/<uuid>/bundles?embed=bitstreams`), download the
   TEXT of every section (not the whole-volume copy), and search the campus sections for captions
   naming the buildings without a photograph.
2. A copyright notice: the volumes' own text has one in 1931–32, 1935, 1940–43, 1947–48 and 1963
   (OCR, so absence is not proof). Volumes printed before 1978 **without** a notice are public
   domain; those were used first (1939, 1950, 1953–1955), and each card says "published N without
   a copyright notice". Volumes with one are public domain only if not renewed (1931–1963), and
   the renewal databases (Stanford, the Copyright Office, Penn's CCE index) were not reachable.
3. Find the page with `pdftotext -f p -l p` per page, render it at 200 dpi (`pdftoppm -r 200`),
   read the crop boxes by eye from a gridded preview, cut (at most 1280 px, JPEG 82, and a 500 px
   `_s` thumbnail) into `gatech/img/hist/smartech-bp<year>-<section>_p<page>_<k>.jpg`.
   Automatic photo detection merged photographs with the page edge's shadow: read the boxes.
4. A neighbouring photograph's corner inside a box is covered with page colour, and the note says
   so; a photograph reprinted the next year (1954's "Textile Engineering Building" = 1955's
   Hightower) is added once.
5. Record each in `LOCAL` in `tools/gen_histphotos.py` (with the page, the printed caption and the
   licence reasoning in `note`) and add the rows to `histphotos.json` as `main()` does (after any
   Commons rows, oldest first, at most 5); a full `main()` run re-queries Commons for everything.

Added: 16 photographs for 12 buildings: Guggenheim (1939, 1950), Cloudman (1939), the President's
House (1953, 1954), Hightower (1953, 1955), Old Civil Engineering (1953), Smith (1954), Bradley
(1954, 1955), Glenn (1954), the Heisman Gymnasium (1954, identified by its front and a "North Stand
Gate 24" sign), the Naval Armory (1954), Price Gilbert (1955), Towers (1955).

Still to read: 1956–1962 and 1964–1970 (no notice found in their text), whose campus and
department sections show the 1950s–60s buildings (Rich, Skiles, Van Leer, the 1961 dormitories,
Weber, Howey, Crosland); the fraternity sections print chapter-house photographs **and street
addresses** (720 Fowler Street, 179 Fourth Street, 764 Williams Street, ...), which could date the
Greek houses (11.1).

### 4.9d The Blue Prints of 1956–1970 (fourth batch, December 2026)

The same method as 4.9c on the volumes 1956–1962 and 1964–1970 (1963 prints a notice; 1971–1973
and 1975 are not on SMARTech's search). No volume shows a copyright notice in its text or on its
title pages (looked at by eye: 1958, 1964, 1966, 1968, 1969).

- **Captions rarely name buildings after 1955.** The section texts were searched for every
  building of before 1975 still without a photograph (51 then): the names occur in rosters,
  dormitory sports and history pages, rarely under a photograph. Pages worth a look are found by
  `pdftotext -f p -l p` on each page of the campus, administration and department sections.
- Added 5 photographs: Alexander Memorial Coliseum (1958, "THE DOME SHAPE OF THE ALEXANDER
  MEMORIAL COLISEUM ..."; 1964 at twilight), the Electrical Engineering Building, now Van Leer
  (1966 at night; 1969, its name on the wall), and the new Physics Building, now Howey (1968,
  under "New Physics Building: A Step Toward the Future"), its first photograph.
- Left out: the 1959 "new dormitories", Electrical Engineering Building and Nuclear Reactor
  (architects' drawings, not photographs); the Rich Computer Center (1956: the computer inside,
  not the building); the 1964 "Hill" at dusk (Tech Tower, which has five already).
- **The fraternity sections' houses are drawings** in 1956–1957 (ΒΘΠ, ΧΦ, ΦΔΘ); their photographs
  show homecoming displays in front of the houses, captioned for the display. Chi Phi's text
  ("its present house at 720 Fowler Street", 1956 and 1957) matches the 1929 house's address in
  OpenStreetMap: the way to tie a chapter's photograph to today's footprint when one turns up.
- A volume's first section can be filed under the year before (the 1966 volume's "1 1965 Intro &
  Departments.pdf"): take the year from the title page.

### 4.9e The Blue Prints of 1971–1977 (fifth batch, December 2026)

The same method as 4.9c. SMARTech's word search misses 1971–1973 and 1975; a title search finds
them (`query=dc.title:"Blue Print, 1971"`, handles 1853/36253, 36652, 36858, 37370; 1974, 1976 and
1977 are 1853/36993, 38901, 40953).

- **Copyright**: 1973, 1975, 1976 and 1977 print "Copyright 19NN by <editor> and the Board of
  Student Publications ... All rights reserved" on the contents page: not usable. 1971, 1972 and
  1974 show none in their text or on their title and contents pages (looked at by eye). From 1978
  every volume is copyrighted whether or not it prints a notice.
- Read the Student Life, Academics and Greek sections of 1971, 1972 and 1974 as contact sheets
  (`pdftoppm -r 18`, `montage -tile 6x5`): mostly people. Building photographs are rare and rarely
  captioned. 1972's first sections have no OCR text at all.
- **Added: the Boggs Building** (1971 Academics p.60, "Bogg's Laboratory of Chemistry opened in
  the fall of 1970"), its first photograph.
- **Not used**: 1974 Academics p.49, a building whose sign reads "Electronics Research,
  Engineering Experiment Station". It is the Fact Book's "79 Electronic Research (1965)", last
  listed in 2007, which is not in the catalogue: it needs a footprint before it can carry a photograph
  (the 2000–2007 aerials and the 1972 map are where to look). Also not used: the next page's
  unnamed EES building and the Neely reactor dome (which has photographs already); 1971's "Tech
  Grows on" construction views; the fraternities' group photographs in front of their houses
  (ΑΤΩ 1971 and 1974, ΔΣΦ 1971), because the captions name the people, not the house or its address.
- **A date from a caption**: 1972 Greeks p.49 (printed 406), Phi Kappa Sigma's page, is a mock
  funeral, with the key's "29. Old House — R.I.P. 1948-1971". It agrees with the chapter's own date
  for today's house (1972) and is quoted on the card. Where the 1948 house stood is not recorded.

### 4.9f The Georgia Tech Alumnus magazine, 1940–1977 (sixth batch, December 2026)

The alumni magazine is on SMARTech too, one PDF per issue with a TEXT bitstream: search
`query="Georgia Tech Alumni Magazine"` (about 315 issues, 1923–2000s; 111 of 1940–1977 have a
scan). Method, faster than 4.9c's for a whole run of issues:

1. Download each issue's TEXT and search it for "copyright" and "©". Most hits are OCR noise or
   advertisements (Coca-Cola's "Copyright 1966") and reprinted supplements ("Copyright 1961 by
   Editorial Projects for Education"); read each in context. October 1958 prints "Copyright 1958
   by Thomas H. Hall, III and the Georgia Tech Alumnus": that issue is out. The masthead
   otherwise gives only "Entered as second class matter", which is not a notice.
2. Download the PDFs (2.3 GB for 1940–1977), write per-page text (`pdftotext -f p -l p`) and
   14 dpi thumbnails, then delete the PDF. Make a contact sheet per issue (`montage -tile 10x`)
   and read them by eye: keyword hits on the text land almost always on prose, not under a
   photograph. Then re-download only the pages worth cutting.
3. The 1940–1946 covers each carry two captioned campus photographs ("Ceramics Building",
   "Engineering Drawing Building", "New Chemical Laboratory Building Corner Fowler and Third").
   Most show buildings that already have photographs. A cover name is not always today's name:
   tie it to a footprint by a street corner or a date in the text before using it.

Added (5 photographs, 4 buildings): the **Daniel Laboratory** (1944 cover, "New Chemical
Laboratory Building Corner Fowler and Third": Third Street is Bobby Dodd Way), the **Rich
Computer Center** (July 1955, nearly finished; September 1956, its entrance), the **Cherry Emerson
Building** (February 1959, at the dedication of the "Radioisotopes and Bioengineering
Laboratory" at Sixth and Plum Streets), **Skiles** (February 1959, "Tech's new Classroom
Building").

Not used: the 1957 Radioisotopes Laboratory and 1964 Physics and Electronics Research buildings
(architects' drawings); the 1977 Student Athletic Complex (today's Campus Recreation Center is the
1996 rebuilding: a 1977 photograph would show a different building); the 1975 "Alumni-Faculty
House" (the old YMCA, which has five); the Burge and Callaway apartments of 1946–1947 (not in
the catalogue); 1960's "RICH'S" facade (the department store, an advertisement); most 1960s
photographs (people, groundbreakings).

### 4.9g Photographs from everywhere (seventh batch, December 2026)

The owner asked for "as many photos as possible tagged to each building ... search literally
everywhere from 1885 to present day", and "cite photos if it means you can use them". Citing
satisfies an open licence (Creative Commons, any variant: the site is non-commercial) but does not
make an all-rights-reserved photograph usable: those stay out. Every photograph carries its author,
licence and source page on the card.

**Sources and what they gave** (hosts in 3.3):

| Source | Tool | Rights | Notes |
|---|---|---|---|
| Wikimedia Commons, category tree and geotagged files | `gen_commons.py` → `commons.json` | CC / PD as Commons states | Categories under "Georgia Institute of Technology" (depth 4), matched to records by name, by the preservation plan's full name through the building number, and by `ALIASES`; geotagged files inside a footprint, or naming a building within 250 m. Commons rate-limits the build machine hard (429 for hours): the tool waits and caches every answer. Its User-Agent gives the public site's address as contact (the owner agreed: Wikimedia throttles clients without one). |
| Openverse (Flickr and Commons) | `gen_openverse.py` → `openverse.json` | CC / CC0 / PDM | One query per building (`"<name>" georgia tech`) plus the whole sets of the photographers who covered the campus (`CREATORS`). Kept only when the photo's own title names the building; a one-word name (Brown, Harris, Freeman) also needs a building word after it or ", Georgia Tech", because Flickr titles name people. Chapter houses by their chapter names ("Beta Theta Pi") and the word "house". Anonymous limit: 20 a page, about 1,000 queries a day; `OV_OFFLINE=1` rebuilds from the cache. |
| Georgia Tech Archives on SMARTech, photographs dated 1905 or earlier | by hand → `LOCAL` | PD: unpublished, author unknown, made more than 120 years ago | The Shop of 1888's first photographs (c.1888, 1888), the French Building (c.1900). Not used: items dated "circa 1905" or a range reaching past 1905, and items with a named photographer (the term runs from his death). |
| Atlanta History Center via the Digital Library of Georgia | by hand → `LOCAL` | NoC-US | 1890 (the Shop of 1888), 1895 (the Shop of 1892, identified as the only building beside the Academic Building then), Tech Tower 1895, 1903, 1908. Images from `album.atlantahistorycenter.com` (`.../digital/api/singleitem/collection/athpc/id/N` gives the `downloadUri`; the IIIF sizes are refused). 600 px, some watermarked. "Vanishing Georgia" items are NoC-CR (contractual restrictions): left out. |
| Library of Congress | by hand → `LOCAL` | PD (published 1909) | The 1909 Haines panorama (Tech Tower). The bird's-eye postcard is a drawing. |
| The Technique (SMARTech) | by hand → `LOCAL` | PD (published before 1978 without a notice) | 1966 "Campus skyscraper" (a rendering of Crosland Tower) and 1968 "Tech Today, Tech Tomorrow" (Crosland under construction, Knowles). Its OCR interleaves the columns: captions are found by building names near "photo", "shown", "above". |

Not reachable or not usable: the National Archives' catalogue API needs a registered key; the
Internet Archive's image results are sale listings; the 1936 WPA "Chemistry Building" photographs
(DLG, NoC-US) are not identified with a building yet (Emerson's 1936 addition is likely, not
shown); the Isolation House (c.1900) is not in the catalogue.

- Wikimedia serves thumbnails only at standard widths (120, 250, 330, 500, 960, 1280 px): a
  400 px link is refused. The small thumbnail is 330 px.
- The card's strip loads lazily, so 40 photographs on one card are fine; `main.js` merges
  `histphotos`, `photos`, `commons` and `openverse`, one copy of each Commons file (by its file
  name), sorted by year (undated last). A photograph dated before the building's year is dropped
  unless its caption says construction or rendering.
- `gen_histphotos.py`'s cap per building is 20 (was 5). A full `main()` run re-reads Commons for
  `MANUAL`, which the cap had cut before.

### 4.10 Towers and landmarks the sources describe (`towers.js`)

The skyline's towers are what people recognise. For each, take the material and the crown from
its article and record them by OSM id:

```js
w39450314: { y: 1987, look: 'granite', wall: 'c09a8f', crown: 'finial', pyr: [213, 245],
  nm: 'One Atlantic Center', note: '...', src: 'One Atlantic Center, Wikipedia' },
```

- `y`: the year the article gives (the source dates it only when `y` is there; otherwise the
  card says "Described in"); `wall`: the facade colour for its material; `glass`: a curtain
  wall's tint; `crown`: a top drawn by `landmarks.js` (`finial`, `twin`, `fins`; `pencil` is in
  `BY_ID`); `domeC`: a dome's colour; `parts: true`: keep OSM's parts (a dome lidar cannot
  trace); `pyr`: a pyramid's eaves and peak read off the lidar returns by hand when the survey
  caught too little of it.
- Heights and setbacks come from lidar or OSM parts, never from here.
- Leave every other tower to the period's usual facade, with a few glass tints so they are not
  all alike.

### 4.11 Textures (`gen_textures.py`)

```
python3 tools/gen_textures.py <site>      # writes <site>/textures/*
```

Synthesised from noise (numpy only), so they carry no third-party licence. Georgia Tech's:
American modular red brick in running bond (203 × 57 mm bricks, 10 mm joints; one tile = 8
bricks × 12 courses = 1.704 × 0.804 m), Southern lawn (3 m tile), broom-finished concrete (2 m),
road asphalt (4 m), and a leaf cluster with alpha for the tree crowns. Add the new site's name
to the `if` at the bottom.

---

### 4.12 Tracing a lost place from an old plan (`gen_techwood.py`, `gen_clarkhowell.py`)

A place that was demolished before any map in the pipeline (Techwood Homes, 1936–1996, and Clark
Howell Homes, 1940–1996, between Georgia Tech and downtown) can still be drawn exactly if its
architects' plan survives. The Library of Congress's **Historic American Buildings Survey (HABS)**
recorded many such places before demolition: measured drawings, photographs, captions and data
pages, with no known restrictions on use.

1. **Find the record.** `https://www.loc.gov/photos/?q=<place>&fo=json` lists the HABS items
   (`www.loc.gov` and `tile.loc.gov` must be allowed hosts). Each item's JSON
   (`https://www.loc.gov/item/<id>/?fo=json`) lists its photos, sheets and the captions PDF
   (`.../data/<id>cap.pdf`). Read the captions first (`pdftotext -layout`): they say which
   photograph is a copy of the original site plan ("PHOTOCOPY OF DRAWING ... SITE PLAN") and
   which are aerials. Per-photo JSON is `https://www.loc.gov/resource/hhh.<id>.photos/?fo=json&sp=N`
   (the `sp` order is not the photo number; read the title). Fetch slowly: the site rate-limits.
2. **Get the full-resolution TIFF** (`.../master/.../<n>pu.tif`, about 20 MB, 5000 px wide). The
   1024 px JPEGs are too small to trace.
3. **Read it in gridded crops.** A small script (`crop.py` pattern: crop, scale, draw a labelled
   pixel grid every 50 px) makes every coordinate readable by eye. Note line weights: buildings are
   outlined heavier than walks and dimension lines.
4. **Georeference with streets that still exist.** Read five to seven street crossings off the plan
   and take the same crossings from today's OpenStreetMap (renamed streets count: Techwood Drive is
   now Centennial Olympic Park Drive). Fit a least-squares **affine** transform (six unknowns; it
   absorbs the photo's skew and the paper's shrinkage). Residuals of 0.2–3 m are normal; larger
   means a street moved, so drop that point.
5. **Trace the buildings.** Stepped buildings: write each as the plan-pixel rectangles of its wings
   and take their union (`union_outline`: a rectilinear union, exact, no libraries). Regular rows
   (Clark Howell): detect them (OpenCV: dark mask, open 3×3 to drop hairlines, dilate, then the
   white regions that are long rectangles of the right depth), then add the misses and drop the
   false hits by eye from zoomed crops. Keep the final coordinates in the tool, so it runs without
   the TIFF or OpenCV.
6. **Check by overlay.** Draw the traced outlines back onto the plan (`overlay.py`); fix any that
   sit off their hatching (one Techwood bar was 60 px low).
7. **Heights and look from the record.** The plan's room schedule gave each group's unit types
   (Techwood: Types A, C, D apartments; Type B row houses; a 159-room dormitory); the measured
   elevations gave three 9 ft storeys, flat roofs with stone coping and a stone band at the
   third-floor sills (a facade style, `brick30s`); a 1945 photograph showed Clark Howell's light
   brick and tile roofs. Chimney stacks go on each wing (`plant` boxes with `look: 'chimney'`).
8. **Dates and wording.** Built and demolished years come from the sources (HABS data pages,
   Wikipedia), never from the plan; the card says the buildings are drawn from the plan and that
   the blocks as built may differ in detail. Where the demolition year is not recorded, say so in
   `goneText` and choose a model year that does not overlap the building that replaced it.
9. **Photographs.** Copy the best HABS photographs (640 px, about 70 KB each) into the site
   (`img/habs/`) and list them with their HABS numbers and captions (`data/habs.js`); the cards
   show them, full size in a viewer.

Georgia Tech: 34 Techwood buildings (residuals 0.4–3.1 m) and 61 Clark Howell rows (0.2–1.6 m).
Before, Techwood was a schematic block of slabs, and in the wrong place: on Clark Howell's ground,
west of Lovejoy Street.

### 4.13 Building inventory: every campus building accounted for (`gen_inventory.py`)

A visitor will notice a building that is missing, misnamed or not there, so check the model
against the university's own list and against the lidar, and keep the check as a tool:

    node tools/dump_catalog.mjs gatech --full > /tmp/cat.json     # the catalogue as the site builds it,
    python3 tools/gen_inventory.py /tmp/cat.json                  # without the inventory applied

- **The university's list and map.** Georgia Tech Facilities publishes a campus map (a PDF from
  ArcGIS) whose second page lists every building number and name, and whose first page draws every
  Georgia Tech building filled in a zone colour (grey ones are not Georgia Tech's). The list
  parses with `pdftotext -bbox` by its columns (by position: addresses such as "505 Tenth St" are
  names, not numbers). The map's numbers are drawn as shapes, not text, but the coloured fills
  segment cleanly (HSV ranges, 300 dpi), and a similarity transform fitted on three unmistakable
  buildings and refined by matching every shape to the nearest footprint put the map on the model
  with a median miss of 2.2 m over 138 buildings.
- **The lidar as ground truth.** Building returns minus the ground (the 2018 grid) mark every roof.
  It settles disputes the aerial photograph cannot: around the baseball field the 2022
  orthophoto is shifted by up to 80 m, while the footprints sit 94-99% on lidar roofs.
- **What it found at Georgia Tech** (`tools/data/inventory_report.md`): 211 numbers on the list,
  all in the model by number or name but for a few houses and ministries; of 180 Georgia Tech
  buildings on the map, 169 plainly in the model, Bobby Dodd's stands drawn as stands, three
  buildings under unnamed outlines (the Tenth Street Chiller Plant, 600 Means Street, an annex of
  the baseball stadium: named now), and building 189, which the photographs show is an electrical
  substation. 51 outlines traced by Microsoft's model (via Overture) had no building under them
  in the lidar (real buildings: 60-100% roof under them; these 0-10%, or scattered low plant and
  canopies): removed. One of them, beside the D. M. Smith Building, was what a visitor tapped and
  got a card for "Building". 264 buildings dated after 2018 (most only "first mapped" late)
  stand in the lidar, but the lidar does not date them: it also shows buildings finished later
  (Elevance Health's tower of 2022), so its flights were later than the collection's name, or an
  older structure stood on the site. They are listed in the report for a source to be found, and
  their dates are not changed. (A first version re-dated them all to 2018: a guess.)
- **Ballparks and fields**: a stadium tagged as one building is drawn as an office block with
  windows. Russ Chandler Stadium is now stands along the field's walls (as the lidar measured them
  from 2002; schematic before) and a diamond painted on the field (`BALLPARKS` in `history.js`):
  home plate at the field's cut corner, centre field at its farthest point (122 m, its 400 ft),
  foul lines at 45 degrees, the skin arc round the mound, bases, the warning track. The softball
  field the same at softball sizes.

## 5. Rendering realism

### 5.1 What made the biggest difference, in order

1. **Pixel ratio.** Use the device's full ratio. At 1.5 on a 3× phone everything looks soft.
   `main.js` caps it at 1.25 / 2 / 2.5 for low / medium / high; phones get medium by default
   (coarse pointer or a window under 900 px), so up to 2.
2. **Streets and walks as geometry** (`roads.js`), not painted into a ground texture. A 2 km
   ground texture is about 1 m per pixel at best: always blurry close up.
3. **Leaf-card trees** (`trees.js`): blobs read as toys.
4. **Facades with real parts** in the shader (`buildings.js`).
5. **Parapets and rooftop plant** on flat roofs; **contact shading** (a soft dark band on the
   ground round each building, on the building's own dates: `buildSkirts`).
6. **Cars** in the lots, in stall rows fitted to each lot's oriented box.
7. **Light haze only** (`fogDensity` 0.00023 here): heavy haze reads as blur. Beyond the mapped
   area, paint the ground as tree canopy with roofs showing through, not flat green.
8. **Rooms behind the windows** (interior mapping): at street level this is what stops a facade
   looking painted.
9. **Things of the period at street level**: parked cars of their era (1920s–40s sedans,
   1950s–70s long two-tones, modern; horse buggies before 1917), cast-iron globe lamps before the
   1960s and lanterns after, kerbs from the 1920s, dirt streets before.
10. **Entrances**: a door in the middle bay of each building's longest wall.

Then, from the lidar work: **measured roofs** (5.4), **roof colours** (5.5), **measured trees**
(5.8) and the **stadium bowl** (5.11).

### 5.2 Facades in the shader

- Plain extruded footprints; the facade is drawn in the fragment shader by style (`LOOKS`:
  oldbrick, brick, buff, concrete, modern, glass, house, deck, shed, mech, brickglass, granite).
  `STYLE` sets, per style, two wall colours (picked by the building's seed), trim, glass, bay
  width, window width, sill and head, frame width, and flags (brick texture, ribbon windows,
  curtain wall, double-hung sashes, stone sills and lintels, quoins, shopfronts).
- Windows are fitted to each wall in whole bays (walls are split into runs of edges that turn
  gently, so curved walls get windows along their whole length), with frames, sashes and
  mullions, sills and lintels, a reveal shadow, glass reflecting the sky, blinds, and rooms lit at
  dusk (`uNight`). Brick at true scale close up.
- **Antialias every edge with `fwidth` and fade thin lines to their average in the distance**, or
  they shimmer. Distant lit windows become an average glow; distant ceiling lights blend instead
  of sparkling.
- Style comes from `history.js` (`look`), else `guessLook()` in `catalog.js` from the OSM type,
  levels, height and the building's year (for an undated building: ten years before its map
  year, or 1990 on campus, 2000 off it). Georgia Tech's buildings of 1985 on are red brick with
  large windows (`brickglass`), not glass boxes. These facades are not verified: they are the
  period's usual practice (9.5).
- **Not blocky**: projecting cornices with a dark underside, roof overhangs with soffits,
  parapets (0.9 m; 1.1 m on decks) and rooftop plant. These shadow lines read as architecture
  where a plain extrusion reads as a box.

### 5.3 Nothing floats, nothing sinks

- **Level the ground under stadiums and other platforms first**: `terrain.addFlat(obb, padL,
  padW, blend)` (34, 42, 26 m for Grant Field). A stand on sloping ground (8 m here) hovers over
  the low side.
- **A building on a slope stands at the top of the ground along its walls** (buried at most
  0.6 m), and its walls go down to the lowest ground, so the downhill side shows a lower floor
  coming out of the hill, with windows. Standing it on the lowest ground (the first try) buried
  the uphill side a whole storey: the Van Leer Building by almost 5 m; 169 buildings here have
  more than 3 m of fall under them.
- The facade shader is given the real ground height along each wall (`aGround`; walls are split
  every 8 m for it), so the dark plinth follows the ground and doors appear only where the ground floor meets it.

### 5.4 Measured roof levels

The lidar zones (4.5.3) become parts rising from the lowest roof; pitched roofs get their
measured eaves and ridge (with a 0.6 m overhang and soffit; 0.45 m on houses); rooftop plant is
drawn where it stands (boxes up to 8 m above the roof). Buildings with no lidar get a few
plausible plant boxes on flat roofs over 300 m². The card says "<n> m to the top of the roof,
measured by USGS lidar (2018)".

### 5.5 Roof colours

`roofs.json` colours go into `aTint` per vertex; a source's dome colour (`domeC`) wins on a dome.
Flat roofs without a colour use the style's gravel or membrane; `roof: 'green'` and `'solar'`
have their own surfaces.

### 5.6 Streets and walks with edges and surfaces (`roads.js`)

- Ribbons laid on the terrain, lifted a few centimetres by class (streets 0.055–0.07 m; walks
  0.085–0.13 m), with markings in the shader: double yellow centre lines on major streets, white
  edge lines, dashed lanes where there are several, zebra crosswalks (after 1950), gutters,
  sidewalk joints, steps. Paint stops short of junctions (nodes shared by two or more ways).
- **A walk is a slab**: on and round the campus (`CORE`), each walk gets side faces from its top
  down to 8 cm below the ground: a sharp edge and a line of shadow above the grass. They follow
  the walk's year and are hidden before 1925.
- **Walks by what they are made of** (OSM `surface`, kept by `gen_osm.py`): concrete (slabs
  about 1.5 m, 1.8 m on wide walks, a joint down the middle of walks at least 3.2 m wide, a
  tooled border, each slab a little different, broom finish, stains); brick pavers in running
  bond (red clay; concrete pavers buff-grey); asphalt; gravel; bare ground; wood. Untagged walks
  are concrete. A walk's mapped `width` (0.8–15 m) is used where given (the wide walks of Tech
  Green). Walks are gravel before about 1925 (blended 1915–1935).
- Streets are dirt until the 1910s and paved by about 1930; the Downtown Connector arrives in
  1951. West Campus's streets come with West Campus.

### 5.7 Lawn and grass blades near the camera

- The ground shader paints lawns with greener and drier patches (Atlanta's lawns are rarely
  even) and a little darker beside the walks (`land3` holds the walks).
- `grass.js`: clumps of three crossed cards (0.45 m wide, 0.11 m tall) on a grid that follows the
  camera (radius 14 / 20 / 26 m, spacing 0.55 / 0.42 / 0.42 m for low / medium / high), kept only
  where the land-cover map says lawn (not on streets, lots, plazas, water or walks), faded out
  from 0.6 of the radius, from 1925, and hidden when the camera is more than 40 m above the
  ground. Each grid point has a fixed jitter, so clumps stay put as the grid moves; the grid is
  re-laid only when the camera moves a cell. Far away the lawn is the ground's own texture;
  within about 35 m the blades give it depth.

### 5.8 Trees from lidar, with bark

- `trees.js` draws the measured trees (`canopy.json`), the biggest crowns first (by r² × h) up to
  a budget: 9,000 / 16,000 / 26,000 for low / medium / high. The rest of a dense wood reads the
  same from above.
- Species by shape: a pine if at least 16 m tall and narrow (r/h < 0.2), a small flowering tree
  if under 8 m, else an oak; each scaled to its measured height and crown.
- Each tree: a tapering trunk flared at the root, a few branches, and 30–64 alpha-tested
  leaf-cluster cards (oak 64, pine 48, small 30; ×0.72 on medium, ×0.45 on low, with bigger
  cards), with normals pointing out of the crown and darker inside: that is what makes a crown
  read as round. `alphaToCoverage` on the leaves.
- Bark in the shader: grey-brown, furrowed up the trunk.
- Without `canopy.json` it falls back to OSM's trees plus lawns, woods and streets planted at
  today's density.

**Trunks off the streets.** A crown the survey measured over a street is a street tree whose
canopy overhangs the road; its centre is in the roadway. Every trunk within half a street's width
(by class) of a street's centre line is moved to the verge, a metre beyond the edge.

**When each tree came in** is an illustration, not a record, but it should look like the era:
trees with many crowns round them (a wood) stand from the start, as the woods along the creeks
did; lone yard trees come in 1898–1965 and street trees 1905–1960, each growing for fifteen years.
(At first each tree had a random year from 1885 to 1960, which in the 1890s scattered single trees
over open fields and roads.)

### 5.9 Clouds and haze

`clouds.js`: one wide layer of fair-weather cumulus (noise, lit from the sun's side, drifting
east), fading out between 5 and 11 km from the camera so it never shows an edge, greying at dusk.
Keep the haze light (5.1, item 7).

### 5.10 Street furniture, cars and lamps

- `furniture.js` draws benches (wood slats on black iron), bins, bicycle racks, fountains,
  drinking fountains and flagpoles where OSM maps them (773 furniture nodes here). Benches face
  the nearest walk within 12 m; racks and bins run along it. Each appears with the dated buildings
  within 40 m, never before 1925.
- `cars.js`: parked cars of their era in the lots and along the kerbs, and lamp posts along the
  walks, each with `nearYear()`. Outside `CORE` cars, lamps and street trees are thinner, which is
  how the whole terrain square stays fast.

### 5.10b People, traffic and game day (`people.js`, the seats' shader)

A campus with no one on it looks abandoned, and the clothes date a view as well as the
buildings do. All of it is moved on the GPU: each instance carries its segment (a, b), its
ground heights, speed, phase and years; the vertex shader places and turns it (`MOVE.uTime`,
advanced in `onFrame`). No per-frame CPU work and almost no memory (the phone heap stayed at
199 MB). They cast no shadows (the depth material does not know the motion).

- **Walkers** go to and fro on the campus walks, legs and arms swinging with the stride. Each
  is tied to a campus building with a recorded year standing in its year, and walks a piece of
  walk within 70 m of it that exists then (else along the building's front), so the crowds
  follow the campus as it grows. Styles: suits and hats 1888–1945; slacks and shirts 1946–69,
  skirts from 1952 (women admitted); casual clothes, school colours and backpacks from 1970.
  More of them over each era (enrolment). Built facing +z and turned to +x in the shader:
  turn the normals the same way.
- **Traffic** drives the arterials (trunk, primary, secondary, tertiary) and the Downtown
  Connector from 1952, with the parked cars' era models and palettes (buggies at 3 m/s, fewer;
  none on the motorway). A street through houses of the Sanborn maps gets no traffic while they
  stand (the roads' `until`). Instanced attributes must be passed on as varyings (`vPaint`), or
  every car comes out black.
- **Game day** (More menu, and the stadium's and Russ Chandler's cards) fills the stands in the
  seats' shader: a spectator on most 0.5 m seats, mostly gold and white, a head at the back of
  each tread, the aisles left clear. No geometry, so 55,000 fans cost nothing.

### 5.10c Routes through the junctions (`people.js`: `graph`, `route`, `routeTexture`)

Walkers used to pace one piece of walk (at most 40 m) to and fro, and cars drove one street
segment and started again at its beginning, popping every few seconds. Both now follow routes:

- **Graphs**: the walks (footway, path, pedestrian, steps, crossings) and the arterials are cut
  at their OpenStreetMap nodes; pieces meet where their coordinates agree to 0.1 m. One-way
  streets get one direction only.
- **A route** starts on a directed piece and goes on at each junction by a weighted draw that
  favours straight on (cars strongly, walkers mildly), never back the way it came and no hairpins,
  up to 157 m for walkers and 1 km for vehicles. It only takes pieces that stand in its year: a
  walker's walks exist by the walker's first year (`nearYear`), a vehicle's streets are as old as
  the one it starts on (the Sanborn `until`) and a car on the Connector stays on it. A walk that
  ends soon is extended the other way from the start too, so few walkers pace a few metres.
- **On the GPU**: each route is resampled every 2.5 m (walkers) or 4 m (vehicles), with ground
  heights, into a float `DataTexture` (64 or 256 samples a route, four routes a row, so the
  texture stays far below 2048 rows). An instance carries only its route number and length,
  speed and phase. The vertex shader reads four samples (texelFetch) and blends the heading
  between them, so figures and cars turn through a corner instead of snapping. Walkers go to and
  fro along the route; vehicles drive on and come round again, growing in and shrinking out over
  their first and last 4 m.
- **Memory**: the texture's samples are dropped from the JS heap once uploaded (`onUpdate`);
  after a context loss they are not rebuilt.

### 5.11 The stadium: raked stands, measured by lidar

Do not draw a stadium as the lidar surface. A heightfield draped over the stands (the first
version) reads as a blob: soft, bent stands, walls hanging from its edges. Draw every stand as a
raked stand (`stand()` in `landmarks.js`: a stepped profile extruded along the side; treads,
risers and back wall told apart by an attribute) and use the lidar only to **measure** each one:

- Bin the stadium grid (`lidar.json` `stadium`) by side: points within the length of the field
  and beyond the touchline are the west or east side; beyond the end lines, the north or south end.
- Within each side, take the height by distance from the middle of the field (4 m bins). The
  profile shows the front row's distance, the lower bowl's rake (about 0.35–0.45), where an upper
  deck starts (the slope jumps to 0.6–0.95) and its top.
- Write each stand as rows, tread, riser, front distance, deck foot and length (`STADIUM` in
  `history.js`, from the year of the rebuilding the survey shows). Side and end stands of the lower
  bowl are **mitred** at 45° so the corners close.

Shading: treads are aluminium benches; risers a bright bench edge over its shadow (they are what
you see from across the field); stepped aisles every 14 m along the stand (an along-the-stand
attribute, not world x+z, or they slant). The field's paint (lines, hashes, numbers, the mower's
stripes from 1913; GT and GEORGIA TECH from 2003) is its own 2048 px canvas on a plane over the
pitch: painted into the map-wide ground texture, where a pixel is metres wide, the yard lines were
broad grey bands.

### 5.12 Crowns and landmarks

`landmarks.js` draws what footprints cannot: the stadium stand by stand, Tech Tower's TECH signs
(one word across each face, lit at dusk from the 1930s), the Coliseum's ribbed dome (1956), the
Kessler Campanile (an 80-ft spiralling obelisk of 244 plates in a fountain and tiered lawn), the
Holland plant's chimney, Bank of America Plaza's gilded lattice pyramid and 27 m gold-leaf
obelisk (lit orange at night), and the crowns of the other towers (`finial`, `twin`, `fins`).
191 Peachtree's two crowns stand within its height, so the towers under them stop 13 m short.

### 5.13 Things that looked fake, and the fix

| Looked fake | Fix |
|---|---|
| Soft, blurry everything on phones | full device pixel ratio |
| Blurry streets close up | streets and walks as geometry with markings in the shader |
| Shimmering windows and lines in the distance | `fwidth` antialiasing; fade to the average |
| Boxes | cornices, soffits, parapets, rooftop plant; then measured roof levels |
| Grey roofs everywhere | roof colours from the latest orthophoto |
| Blob trees | leaf-card crowns; then measured trees with bark |
| Stands hovering over a slope | `addFlat` before anything is placed |
| Buildings sunk into slopes | stand at the top of the slope, walls down to the lowest ground |
| Painted-looking facades at street level | rooms behind the windows; doors at the ground |
| Walks painted flat on the lawn | walk slabs with side faces and surfaces; grass blades that stop at the walks |
| Empty green hills at the map's edge | map the whole terrain square; canopy beyond it |
| Heavy haze | `fogDensity` about 0.0002 |
| Home Park bungalows as 15 m towers | treetops over small houses keep the map's height |
| A 100 m sliver on a 16-storey building | roof levels found a metre in; thin pieces dropped |
| Slopes turned to terraces | weighted-mean gap filling, never nearest value |
| Wobbling stadium rows | median then light blur on the bowl grid |
| Buildings inflating like a balloon as they went up or came down | floor by floor, a bare concrete frame with its cut floor slab showing, then the facade |
| Every building as clean as the day it opened | weather by age (5.14) |

---
- Today's land cover in every year: the red running track is drawn from the 1960s, swimming pools
  from 1950 (they have their own channel in the land map, apart from ponds and reservoirs), and
  the early pasture is a summer green with dry and trodden patches, not khaki.

### 5.14 Weather by age, and surfaces close up (`buildings.js`)

Every facade was as clean in 2026 as in its first year. Now the years show, in the same shader,
from a varying `vAge` (years since `built`; an undated building starts at 12, being older than
its first record). The weathering is a look and says nothing on the card.

- **How much**: `wx = smoothstep(0, 40, age)`, times 0.55–1 by the building's seed (some weather
  faster), times `BUILD.uWeather` (1; 0 turns it all off, for comparisons and if a slow phone
  ever needs it). A building is clean when new and has most of its weather by forty.
- **Rain run-off**: dark streaks under each window's sill down the spandrel, and from the coping
  down the top of the wall, from long thin noise (`x / 2.6`, `y / 38`). Not on curtain walls.
- **Damp at the foot**: a ragged band up to about a metre, darker and greener.
- **Broad stains and darkening**: big patches (`x / 37`, `y / 23`), and old walls about 15% darker
  overall.
- **Roofs**: flat membranes get ponding rings and brown with age; shingle roofs get the black
  algae streaks of the South running down the slope (along the eaves from the face's own normal,
  since a pitched roof's `aWall` is plan x, z and height above the eave) and moss at the eaves.
- **Glass**: dust in the bottom of old panes.
- **Surfaces close up** (always, not by age): each brick a little different (some burnt, some
  pale), brick relief from `brick_normal.jpg` (now loaded as `gtbrickN`) on a tangent frame from
  screen derivatives (three's `perturbNormal2Arb`), concrete styles (concrete, deck) with the
  concrete texture and form-tie holes every 0.61 m, houses with lap siding (a shadow line under
  each 0.2 m board) whose paint chalks with age.
- Pitfalls: the noise texture sits mostly between 0.3 and 0.7, so stretch it
  (`(n - 0.5) * 3 + 0.5`) before thresholds, or nothing passes them. The albedo is linear: a
  multiplier of 0.85 shows as only about 7% darker on screen, so the factors look strong in the
  code. Take derivatives (`dFdx`) outside the branches that use them. Compare with
  `app.BUILD.uWeather` at 0 and 1 from one page load (`probe.js`).

## 6. Navigation and UX

### 6.1 Modes

- **Explore** (orbit): click any building for its card; double-click to fly closer. While the
  clock plays, the camera turns slowly round the campus until the visitor takes over (a pointer
  press, the wheel or a movement key).
- **Fly like a block game** (`cfg.fly = { style: 'block' }` in the shared `FlyController`):
  click to capture the mouse, W A S D move level whatever the pitch, Space up, Shift down,
  double-tap W (or hold R) to sprint, the wheel sets the speed, quick starts and stops, and walls
  stop you (you slide along them). **Not Ctrl to sprint: Ctrl+W closes the browser tab.** On
  phones: joystick, drag to look, ▲▼. A one-time hint (`flyTip`) points first-time visitors at
  Fly.
- **Walk / street view**: eye height 1.62 m, walk 1.6 m/s, run 5.5 m/s (`walk.js`); collision
  with the buildings standing in the year on the clock (`configureWorld`). The year stays on
  screen as a compact control while walking or flying, so the year can change from the street.

### 6.2 One-tap views

Chips under the toolbar (`viewChips`, `CONFIG.views`): Overview, Tech Tower, Tech Green, Grant
Field, Tech Square, West Campus, Aerial, Toward Midtown and Toward Downtown (from the top of Tech
Tower, looking at the skylines: "move the year to watch the skyline change"), Blueprint. Tall
phone screens get the `portrait` view as their overview.

### 6.2b The Overview follows the years

A fixed overview made for today shows the 1890s as kilometres of empty fields with the campus a
speck in one corner. The Overview (the chip, Home, the page's first view) is instead the campus of
the year shown, framed (`campusFrame` in `main.js`: the standing campus buildings, a few far-flung
ones left out, fitted to the screen from the configured overview's direction). While the clock
plays, the camera eases out (or in) to keep the campus of the year in view as it grows.

### 6.3 The tours

The Tour button opens a menu of three (`scooter.js` `buildMenu`): the history tour, a scooter
ride, and Bobby Dodd Stadium stand by stand.

**History tour** (`tour.js` `gtTour`): each stop is a span of years, shown **part by part**. A
campus builds in several places at once (Georgia Tech's 1960s went up on West Campus and round the
Coliseum, 1.5 km apart), and one view of all of it is a map from the sky in which nothing can be
seen going up. So:

1. **Places** (`places`): the span's buildings grouped by year, and each year's buildings split
   where they are more than about 500 m apart (at most four places a year; the smallest join the
   nearest).
2. **Parts** (`chunks`): consecutive places that fit in one view of about 500 m, in the order they
   went up (up to seven parts; the limit widens only if there would be more).
3. For each part: fly to frame its buildings (`frameRecords`: the bounding box of footprints and
   heights fitted to the field of view, the vertical narrowed to 72% because the year bar and
   toolbar cover the bottom; one building is framed close), then run the clock to the part's last
   year while the camera turns slowly (`app.tourOrbit`); the card names what goes up there.
   Because the parts are consecutive in time, nothing that goes up in a part's years is out of
   sight, and the clock never runs backwards.
4. **Same-year places** (the Olympic Village: 18 buildings of 1996 over 1.9 km) are staggered
   within their year: `stagger` adds the fraction k × 0.8 / n of a year to their year in the
   per-building texture the shader reads, and shortens the time a building takes to go up
   (`REC.uGrowT`, normally 0.85 years) so the places do not overlap. The year shown and the cards
   are untouched, and a shifted building still finishes within its own year. `unstagger` restores
   the texture at the next stop and when the tour ends (`app.tourCleanup`).
5. A stop checks after each await whether the visitor has moved on (`gone()`), so pressing Next
   mid-stop does not leave two stops fighting over the camera.
6. **The clock never runs back.** Each stop's span starts where the one before ended, and a stop
   only sets the clock back if the visitor did (Back, or a later year). The first version had a
   Grant Field stop to 1925 followed by "Growing east" from 1912: every building of 1913-1925
   vanished and went up again, which reads as the tour erasing the campus. Things that are not
   buildings (the stadium's stands) join a span as stand-ins, so the stop frames them too.
   `tests/tour_test.js` flags any stop that goes back.

`tests/tour_test.js` drives the tour's own flow and checks that every building each part adds is
on screen (Georgia Tech: 160 of 160). Before this, stops flew to fixed viewpoints and buildings
went up off screen.

**Stadium tour** (`stadiumTour`): ten stops round the field, one per recorded change of the
stands, ending at a seat in the west stands.

### 6.4 Blueprint

`blueprint.js`: a 2D canvas over the 3D view, on the same clock: every footprint standing in the
year (lost buildings in their recorded outlines, new ones highlighted), the streets of that year,
parks and water, names, a grid, a scale bar and the year in a title block. Drag to pan, wheel or
pinch to zoom, click a building for its card. North is up. `?view=blueprint` opens it.

### 6.5 Street view: drag the mascot (Buzz)

`streetview.js`, the Google Maps way: Buzz (an original drawing, not the university's mark) waits
in the corner. While you carry him, **the walks glow blue and the streets a little** (`ROADU.uHi`
in the road shader), as the streets with imagery do on a map, and a ring on the ground shows where
you would stand (blue, or yellow when moved to the nearest place a person can stand: dropped on a
roof, you land on the pavement outside, searched out to 40 m). Drop him and you stand there at eye
level, facing the way the map was looking. A plain press on Buzz stands you where the map is
looking. Esc or Buzz's button takes you back to the map, over the spot you were standing on.

### 6.6 Click-to-walk and the mini map

- In street view, drag to look round (the shell's pointer lock is turned off:
  `walk.lockOnClick = false`); **click the ground to walk there** (a quick auto-walk, 4–14 m/s by
  distance); click a building to read about it. W A S D still move.
- **The mini map** (corner, while in street view): the buildings standing this year within 110 m,
  walks and streets, you and the way you face, map up = the way you face, N marked. Click it to go
  to that spot.

### 6.7 Name tags while walking or flying

The building under the crosshair shows its name and year in a tag (`aimTag`; a ray of 260 m when
walking, 900 m when flying, every 0.12 s). Click (with the mouse captured), Enter or a tap opens its
card.

### 6.8 The card

Name, the "Built" fact (1.3), Demolished, Architects, Building no., Full name, **Date from**,
Described in, the measured height, the description (for undated buildings, the paragraph that
says exactly what evidence shows it and from when), and a strip of photographs with credits
(4.9). Places lists every named campus building by era (`GROUPS`), with the lost buildings and the
neighbours; choosing a place whose building is not standing sets the clock to a year it was.

### 6.9 URL parameters

`?year=1950`, `?play=1`, `?view=<name>` (or `blueprint`), `?tour=N`, `?place=<id>`,
`?walk=<id>`, `?t=<hour>`, `?q=low|medium|high`, `?still=N` (tests, 7.1), `?class=1996`
(Your Tech years, 6.15) with `&dorm=<record id>`. Keys: P / Space play,
[ and ] step a year.

---

### 6.10 Walking directions (`directions.js`)

A graph of every walkable way in OpenStreetMap (footways, paths, steps, sidewalked streets; streets
cost a little more than campus walks), nodes keyed by their integer coordinates, A* with a binary
heap. Destinations: named buildings standing in the chosen year and named fields, lawns and
plazas. The route is drawn as Google-style walking dots whose size follows the distance to the
camera. **Steps**: the path cut into 12 m pieces (so a kink is not a turn), joined while the way
and heading hold, short pieces folded in, the last short turns merged into "follow the walks to
the door"; campus walks have no names, so each step names the biggest buildings it passes
("past Klaus Advanced Computing Building and Caddell Building"), skipping names without Latin
letters. "Walk it" walks the route in street view at a brisk pace; "Ride" takes it on the scooter.

### 6.11 The scooter (`scooter.js`)

The route is smoothed (two passes of Chaikin, then 1.5 m steps) and followed by the walk engine's
`autoWalk` at 7 m/s with no stride bob (`walk.ride`), the eye at 1.85 m (`walk.eye`, which
`eyeFor` honours) and looking slightly down (`walk.ridePitch`). The field of view widens to 68°
during the ride: at 50° a handlebar in real proportion is below the frame. The scooter is a
small mesh under the rider that turns with the direction of travel, not with the view, so you can
drag to look round while it carries on. Captions name the campus buildings going by, with the
side and year. The year bar and toolbar hide; a ride bar takes their place: pause, the speed (1x,
2x or 4x, about 25, 50 and 100 km/h, remembered in the browser), the time left at that speed, and
End. There is no steering: the joystick is hidden and keys are ignored while riding (the first
version let a key or the joystick take over, which only confused the ride).

Speed needed a fix in the walk engine: the route is a chain of points 1.5 m apart, and the engine
spent a whole frame standing at each point it reached, so at 4x it went only 2.6 times as far. It
now carries the rest of the frame's distance on past each point (`walk.js`, auto walk).

### 6.12 Photographs on the cards

The card's strip shows small copies (`thumb`, about 400 px); a tap opens all of the building's
photographs full screen (`openGallery` in `shared/app/ui.js`) at that one: a track of slides that
scrolls sideways with scroll snapping, so a finger swipes from one to the next, arrows and arrow
keys on a computer, a count, each with its caption, year, credit and licence. Nothing in it leaves
the page: no links out (a tap on a photograph does nothing; on the dark around it, closes).
`tests/gallery_test.js` swipes with a real touch.

### 6.13 Phones: nothing on top of anything

A phone screen has room for a header, one row of views, the map, and a dock (year bar and
toolbar). Everything else must float in the gaps without covering any of them. Rules that made
that hold at Georgia Tech:

- **Measure the dock, do not assume it.** Its height changes with the text in the year bar (one
  line or two), the mode and the screen. `layout.js` measures it (ResizeObserver plus a 0.5 s
  check, since modes move it with a class) and sets `--dock-top`; Buzz, the card, the tour card and
  the little map sit at `calc(var(--dock-top) + 10px)`. Fixed offsets ("132 px up") put Buzz on
  the year bar as soon as the bar gained a line.
- **The header on a phone**: the way back to all spots as an icon only, the spot's name, the
  compass. No home button (the Overview chip does the same). The views below, as one row that
  scrolls sideways, faded at its right edge so it shows there is more.
- **Say less on a phone**: the year bar shows the year, the slider, how many buildings and what
  is new; not the university's full name nor the long note on undated buildings. Map names:
  smaller, and the least important left out.
- **The card is a sheet above the dock**, the full width, scrolling inside itself.
- **Test it**: `tests/phone_ui.js` (iPhone 13) taps every view chip and checks that the chip, not
  something over it, receives the tap; checks the page does not scroll sideways; and screenshots
  the menu, directions, a card, a photograph and a ride. Also look at an iPhone SE and a Galaxy S8
  (`devices['iPhone SE (3rd gen)']`, `devices['Galaxy S8']`).
- **Phones keep old files.** GitHub Pages lets a browser keep a file for ten minutes and phones
  often keep it longer, so a fixed layout can still show broken on the phone that reported it.
  `tools/stamp.py <spot>` writes a hash of every module and stylesheet into the page's import map
  (`?v=<hash>`): a changed file gets a new address and loads at once, an unchanged one stays
  cached. **Run it before every commit.**
- **The page itself can be an old copy**, and with it the old list of files: a phone restoring a
  tab ran the tour of two versions before. `stamp.py` also writes `version.txt` and a few lines in
  the page that fetch it uncached when the page opens or is restored, and reload once if the
  page is older (`tests/stamp_test.js`).

### 6.14 Touch: move the map as in a maps app

OrbitControls on a phone turns the view with one finger and pans with two: nobody expects that,
and it made the site feel hard to move about. `shared/engine/touchmap.js` (on with
`cfg.touchMap: true`) takes touches in map mode and does what map apps do:

- **one finger drags the ground**: the point of the ground under the finger (a level plane at the
  height of what is looked at) is found when the finger goes down and kept under it as it moves;
  a flick glides on and slows (at most about 0.4 of the view's distance);
- **two fingers** pinch to zoom toward the spot between them, twist to turn round it, and carry
  the map with them; moved up or down together (side by side, the spread and angle steady, at
  least 8 px) they tilt it;
- a **double tap** zooms in there (the shell), a **two-finger tap** zooms out;
- taps are left alone, so picking a building or a label still works; a tap on a building counts
  within a finger's width (a ring of points round it is tried when the point itself misses).

How it takes the touches: a capturing `pointerdown` listener on the canvas's parent runs before
OrbitControls' own and switches the controls off for touch in map mode (a mouse switches them
back on). The mouse keeps OrbitControls.

Three things that broke it on the way, worth knowing for any gesture code:
- **The camera's matrix is stale between frames.** Phones send several moves per frame; ray casts
  from a moved camera use the matrix of the last drawn frame unless `updateMatrixWorld()` is
  called, and the drag overshot by hundreds of metres. Re-aim (`lookAt`) before casting, too.
- **Deciding the gesture from a tiny movement.** "Mostly vertical" is true of a 1.5 px movement;
  the twist was taken for a tilt. Decide after a real movement, and keep (do not discard) what
  moved before the decision.
- **The click after a tap.** A card opened when the finger lifts slides in under it, and the
  browser's click that follows lands on the card: tapping a building opened a photograph. Drop a
  click that comes within 0.6 s of a tap that opened something (`bindPicking`).

`tests/touch_test.js` drives real multi-touch (DevTools `Input.dispatchTouchEvent`) and checks each
gesture by what stays under the fingers; also that the mouse still turns the view.

### 6.15 Your Tech years (`years.js`)

Alumni are the audience most likely to come back and to share. A visitor gives their class year
(the toolbar's **Your years**, the More menu, or a one-time hint on the first visit, before the
fly hint) and gets:

- the campus of their senior year (the clock set to the class year minus half a year);
- what went up and came down in their four years, and what is new or gone since, from the
  catalogue's campus records **with recorded years only** (an undated building is not news),
  one per name; each name flies to the building and opens its card;
- a dorm picker (halls, houses, apartments standing at some time in those years; not dining
  halls), which puts a gold "Your dorm" label on it while it stands;
- **Share link** (`?class=1996&dorm=<id>`: the Web Share sheet on a phone, else the clipboard)
  and **Share picture**: the view rendered once more and copied into a 1080 × 1350 canvas, with
  the class year, the four years' counts, the dorm pinned where it is on screen (projected with
  the camera, since labels are HTML and not in the canvas) and its name. Shared as a file where
  the browser can, else downloaded. (The renderer has no `preserveDrawingBuffer`: render, then
  `drawImage` the canvas in the same task.)

On a phone the panel is a sheet under the views, 45% high, with the dorm and the share buttons
first and the lists folded, so the campus stays in view. The label layer is made after the
scene: the dorm's label is added on the first frame. A shared link with a dorm starts over the
dorm (`startView`).

### 6.16 Telling Georgia Tech's buildings from the city's (the GT switch)

From the air a campus in a city is a field of roofs: visitors could not tell which were the
school's. The **GT** switch (toolbar on a desktop, the second view chip on a phone, the More
menu, key K, `?gt=1`, remembered per visitor) marks them:

- Georgia Tech's roofs in old gold (#d9bd5c-ish, mixed 90% over the roof colour), its walls
  warmed; every other building greyed and its glass dulled; the stadium's stand frames gold too
  (the seats' shader). A key under the views reads "Georgia Tech / Not Georgia Tech".
- In the plan view (Blueprint) Georgia Tech's footprints fill gold.
- Every card says whose it is: "Georgia Tech's: Yes, building no. 35", "No", or "No (Atlanta
  Housing Authority)" for Techwood and Clark Howell Homes.
- "Georgia Tech's" is the catalogue's `campus` flag: a building number on the university's list,
  or the history table's `campus`. The Sanborn maps' houses are never Georgia Tech's (their
  campus flag counts only for the year count).
- The flag rides in the per-building texture without a new texel: the roof-colour texel's alpha
  was 1 for a measured roof colour, and now adds 2 for Georgia Tech's (tests read
  `mod(alpha, 2) > 0.5` for the colour, `alpha > 1.5` for the school).
- On a desktop the views row has no room for another chip (it ran under the Home button at
  1400 px); a switch belongs with the tools anyway. On a phone the views row scrolls: put the
  chip next to Overview, where it is seen.

### 6.17 Notes for the years one source fills (`clock.js`, `waves`)

Undated buildings appear from their evidence year (1.2), so a source that records many at once
makes a jump on the clock that looks like history and is not. At Georgia Tech in 2000, 1,985
buildings appear at once: 2000 is the county's first aerial photograph (4.7.2), and they stood by
then. In 2014, 2,728 more: the year they were first traced in OpenStreetMap. Played forward, the
city seemed to double in a year; played back, to be cleared.

- At load, `waves(records)` groups the undated buildings (not parts, not hidden) by the whole
  year they appear and the source that first records them (`src`), and adds the neighbourhoods
  drawn as a whole (Home Park's `nbhd`, the schematic West Hemphill). A group of at least
  `WAVE_MIN` (100) is a wave.
- Crossing a wave's year, either way, puts up a passing note for 6.5 s (`clock.onNote`, the
  shell's `toast` with the class `wide`, two lines at most on a phone, under the view chips).
  Forward: "2000: Fulton County's first aerial photograph. 1,985 buildings appear at once: they
  stood by 2000, but when each was built is not recorded". Back: "Before 2000, the county's first
  aerial photograph, there is no record of 1,985 buildings, so they leave the map (many are
  older)". A jump that crosses several says the biggest. The first load (`?year=`) says nothing.
- Waves at Georgia Tech now: 1905 West Hemphill (schematic, 1,399), 1911 Sanborn (746), 1925
  Home Park (357), 2000 and 2003 aerial (1,985, 452), 2013, 2014 and 2020 OSM (108, 2,728, 120),
  2026 today's map only (137). `tests/wave_test.js` prints them.
- `waveText` has the words per source; a new source falls to a generic note naming it. Add a
  case when a new source brings a wave, and keep to the card's wording (1.3): "first seen on",
  never "built in".
- Opening a card dismisses the note (as any passing note, 6.13).

### 6.18 Street names along the streets (`streetnames.js`, `data/streets.js`)

Street names as on a road map: white on a dark halo, turned to run along the street (never
upside down), in the map views (hidden while walking, in Blueprint, which writes its own, and
with the labels off).

- `roads.js` hands over each named street (`mesh.userData.names`: points and the year each point
  is there, by the same rules it draws by: West Campus's streets from 1966, the Connector from
  1951, today's streets held back where Sanborn houses stood, the Sanborn streets until gone).
- `place()` joins OpenStreetMap's block-long ways of one name end to end (`chain`), then puts a
  tag every 260 m where the street runs straight (within 12°) for at least 24 m.
- Each frame the camera moves (at most every 0.08 s): a tag shows only if the name fits along the
  straight run at the current scale (pixels per metre along the street), main streets up to
  4 km away, side streets up to 2.2 km; nearest and main streets first; at most 24 (16, 9 on a
  phone); turned rectangles kept apart (separating axes); the same name 320 px apart; never over
  the panels. **Fixed panels have no `offsetParent`**: test their rectangle, not that.
- Names are abbreviated as road maps do (`10th St NW`).
- **Renamed streets** (`data/streets.js`, from Wikipedia's "List of former Atlanta street
  names"): before a recorded renaming the old name (Joseph E. Boone Blvd was Simpson St until
  2008); where the year is not recorded, no name before today (Ted Turner Dr, Donald Lee
  Hollowell Pkwy, ...). Streets named for people of recent decades that the list does not cover
  (Bobby Dodd Way, Ferst Drive, Centennial Olympic Park Drive, ...) are unnamed before today too.
  The other streets carry today's name in every year: their old names are not recorded here.
- Today's streets are still drawn in every year where nothing says otherwise (11.1); their
  names are written only from 1950 unless the Sanborn sheets of 1911 write them (6.22), so Tech
  Parkway still shows in 1950.
- `tests/streets_test.js`.

### 6.19 The loading screen

Georgia Tech's own: navy (#003057 into the dark) and old gold (#b3a369), Tech Tower with its
TECH sign drawn in SVG, "Georgia Institute of Technology" over the name, "The campus in any year,
1885 to today", a gold bar, and a "Best viewed on desktop" pill (the map works on phones, but the
street view, the cards and the tours are roomier on a desktop). The progress lines nod to the
campus without jokes: Laying the red brick, Surveying the Hill, Dating 6,000 buildings, Seeding
Tech Green, Raising the buildings, Paving North Avenue, Building Grant Field, Planting the oaks,
Sounding the whistle (the steam whistle that blows before the hour). The shared shell's
`#loading` styles stay for the other spots; Georgia Tech's are `#loading.gt-load` in
`gatech/style.css`. To look at it, serve an empty `main.js` so the screen stays up and call
`__setProgress(p, msg)`.

### 6.20 Feedback pass of 1 December 2026: the year bar, the tours, the toolbar, Fly

From the owner's walk through the site.

- **The year bar never changes size.** It grew and shrank as the tour ran: the "what is new" line
  came and went (`.yb-news:empty { display: none }`), and the long "buildings with no recorded
  date" note carried the class `note`, which the shared stylesheet gives a 14 px top margin. The
  line is now always there (fixed height, `min-width: 0`), the note's class is `yb-note`, and the
  year block has a fixed width. Checked over every third year 1885–2026: 820 × 76 px throughout.
- **Two history tours.** The Tour button (and T, and the welcome screen) starts the **quick
  tour** of the highlights (`gtTour(app, h, { quick: true })`): Tech Tower, the Hill, Grant Field,
  Techwood Homes, the library and the Coliseum, the modern campus, the Olympic Village, Technology
  Square, Clough Commons, today; one steady view per stop (`span(..., { pick })` frames the named
  landmarks while the clock runs on through all the stop's years). The **full tour** (the Tour
  menu, `app.startFullTour`) is the era-by-era one of 6.3.
- **The full tour stays on the main campus.** Stops had up to seven views and flew across the
  campus for one building and back. Now: a building more than 650 m from the middle of the
  campus standing that year is flown to only if it went up with others (three or more within
  300 m in the stop; `mainCampus` in `tour.js`); a lone far one still goes up, out of shot, and
  the card still names it. Parts start at 800 m across and a stop has at most three
  (`chunks(recs, { start: 800, most: 3 })`); flights are a little slower (2.2–2.4 s).
  `tests/tour_test.js main|full|stadium`.
- **Street names during the tour.** Hidden while the tour plays (the camera is always moving, and
  the names are not what it shows); they come back the moment the visitor takes over (the tour
  pauses: `tour.playing`). Generally, the names shown now follow the streets every frame
  (`follow()`), and which names to show is decided four times a second, a name kept on screen
  keeping its element; they jumped ten times a second before. New names fade in.
- **Toolbar order**: Tour, Your years, Explore, Fly, Street View, Directions, then the time of day,
  GT, labels, More, Help. **Street View** is the walk mode under its usual name: the button (or V)
  stands you where the map is looking (as a press on Buzz does), a second press, Explore or Esc
  takes you back to the map view you left. The site's `setMode` routes walk in and out through
  `streetView.enter` / `exit` (`_svBusy` stops the loop).
- **Fly never captures the mouse.** Clicking the view in Fly took the pointer (pointer lock) and
  only Esc gave it back, which read as a stuck mouse. `cfg.fly.lock = false`: drag to look,
  W A S D, Space and Shift, the wheel for speed, a click on a building opens its card, Esc lands.
  The shared engine keeps capture for the other spots (`FlyController.lockOnClick`).
- **Scrolling**: the wheel zooms the usual way (forward / up = closer, as in map apps; measured).
  A trackpad with natural scrolling turns that round, so More has **Reverse scroll to zoom**
  (remembered, `reverse-wheel`; pinches are left alone): the shell flips `deltaY` in
  OrbitControls' `_customWheelEvent`, and Fly's speed wheel with it.
- **People** (5.10b): suits in greys, browns, tans and navy instead of near-black, a shirt front
  and tie, fedoras and straw boaters in four colours with low crowns (the tall black hats read as
  undertakers), round heads, hair in five colours, and bareheaded students in shirt-sleeves and
  sweaters before 1946; shirts and ties for some after the war. Colour slots 5–8 (shirt, tie, hat,
  hair) vary by a hash of the walker's phase in the shader, so they cost no attributes. A mid grey
  in linear light and shade reads as black: the suit colours are lighter than the cloth looks.
- **Trees** (5.8): each crown is now three to six lobes (an oak's irregular dome; a pine in four
  tiers) fed by limbs from the trunk, with leaf cards turned mostly outward (random cards seen
  edge-on were slivers), and four shapes of each species (two on low quality), so neighbours do
  not share a silhouette. Twelve instanced meshes instead of three.

### 6.21 A first-visit review (1 December 2026) and what it changed

The site was walked through as a newcomer on desktop (1400 px) and an iPhone 13, a screenshot a
step (load, first view, tour menu, Your years, Places and search, a card, Street View,
Directions, Help, More). Under the build machine's software WebGL a continuously animating page
takes about 2.5 minutes a screenshot: walk the flow with `?still=2&year=…` and call
`app.onFrame(dt); app.step()` before each shot instead. Found and changed:

- **Sheets on a phone piled up**: the Places sheet stayed open over Street View, Directions and
  More. It now closes on any toolbar tap and on any mode change (`closePlacesSheet` in
  `main.js`). The **Tour menu** sat over the year bar; it now opens above it (`scooter.js`).
- **The first view, 1885, had a long dark "shadow" across the empty field.** It was the ground:
  the stadium's pitch is levelled into a bowl 12 m below the street (`addFlat`), and its west
  wall shaded dark in every year. The bowl is now cut from 1913, the students' first stand:
  before it a patch of the natural hillside (`Terrain.pitPatch`, 4 m grid) is drawn and the main
  ground leaves that rectangle out (`uPit`/`uPitS` in the ground shader, one material per mesh),
  and buildings gone by 1913 stand on the hillside (`heightAt(x, z, _, year)`, `groundOf`).
  Pitfall: a flat's long axis runs along `(ex, ez)`; get the patch's x and z extents the right
  way round or the sky shows through at the ends.
- **A first visit says what it is doing**: when the opening playback from 1885 starts, a note
  says "Georgia Tech from its charter in 1885 to today. Drag the year or press pause ..."
- **Search** matched descriptions, so "library" found every Sanborn building whose source is the
  Library of Congress. Descriptions are now searched without their bracketed citations
  (`shared/app/ui.js`), and the Sanborn maps' unnamed buildings ("Georgia Tech building",
  "House") are left out of the Places list (still on the map and clickable).
- **The overview of today** was framed from 30 degrees round the whole circle of the campus:
  half the screen sky and haze. It is now framed on the campus core (80th percentile × 1.1),
  from 0.62 rad and 35% closer (`campusFrame`).
- **The source notes** (6.17) are in plainer words ("Not a building boom: ...", "Not a
  clearance: ...") and no longer pop up when the site moves the clock itself (a class year,
  a place: `clock.set(y, { quiet: true })`) or during a tour; dragging and playing still show
  them. The year bar's line reads "N more buildings appear later, when they were first recorded".
- **Street names** keep clear of the header, the open sheet and the card (a name sat on the
  title on a phone). Street View's note says "tap" on touch screens.
- **Loading**: the shaders compile behind the loading screen ("Preparing the first view",
  `renderer.compileAsync`, at most 20 s) so "Ready" is not followed by a frozen first frame.
- More: the date field is labelled "Sun’s date".

Left as they were: today's street names in early years (the streets themselves are today's,
11.1); Your years and Help sit under More on phones (no room in the toolbar); the labels
toggle is an icon with a tooltip.

### 6.22 Street names in the early years; the Labels word (1 December 2026)

Two items left from the first-visit review (6.21).

- **Today's names off the early streets.** Today's streets are drawn in every year where nothing
  says otherwise (11.1), so the map wrote Tech Parkway across the empty field of 1885. Now a
  street of today keeps its name in the early years only if the Sanborn sheets of 1911 write it
  (`ON_SANBORN` in `data/streets.js`: the streets each sheet draws, and the crossings each sheet
  was fitted on, `ctrl` in `tools/gen_sanborn.py`: North Avenue, Cherry, Fowler, Hemphill,
  Williams, Spring, ...). The rest are unnamed before `UNNAMED_UNTIL` (1950). This is a stop-gap,
  not a date: 1950 is not a source, and a street named from 1950 may still be younger (Tech
  Parkway still shows in 1950). The real fix is dating the streets themselves (11.1). The Sanborn
  streets since gone keep their own names as before. `tests/streets_test.js` checks 1900.
- **The labels switch says "Labels"** (it was an icon with a tooltip only), with a plainer
  tooltip ("Names of buildings and streets on the map"). On phones it is under More, as before.
- **The toolbar fits every width.** It needs about 1,216 px in full (Directions joins it once the
  scene has loaded: measure after loading). Between that and the compact phone toolbar (860 px
  and under) it was longer than the window and scrolled sideways. Now, in `gatech/style.css`:
  below 1240 px the time-of-day slider moves into More (the phones' time row there, shown alone:
  `.sun-row`); below 1020 px Labels and Directions are icons (their titles name them) and the
  dividers go. `tests/toolbar_test.js` checks widths 390 to 1920.

### 6.23 The Yearbook (2 December 2026)

The owner asked for "a yearbook feature for each year": the pictures found that cannot be tagged
to one building (yearbook pages, the Technique, magazine covers, team and class photographs),
filterable by kind, one button away at any time, "the more pictures the better"; pages of text
are not what visitors read, so the photographs are cut out of the pages.

#### 6.23.1 What the visitor sees

- A book button ("Yearbook") on the year bar, beside the year's arrows (icon only below 860 px),
  and the key Y. The sheet opens above the year bar and below the header, never over the bar or the
  toolbar (on a phone a sheet between them), so the bar still works: the yearbook follows the year
  (`Yearbook.follow`, called from `onYear`); its own ‹ › move the map as well.
- Tabs All, News, Campus, Student life, Sports, with counts (empty ones disabled); a masonry of
  thumbnails; each opens in the card gallery (`ui.openGallery`, exported for this) with caption,
  credit and licence, and swipes through the tab. A year with nothing says so and offers the
  nearest years that have pictures.
- Code: `gatech/js/yearbook.js` (the panel), `#yearbook` in `index.html`, `.yk-*` in `style.css`.
  The data is fetched only when the yearbook is first opened (no cost to the page's loading).

#### 6.23.2 The data

`gatech/data/yearbook.json`: `{fields, years: {"1925": [[cat, src, thumb, cap, credit, licence,
page, building], ...]}}`, sorted News, Campus, Life, Sports. `cat` is `news`, `campus`, `life` or
`sports`. Images in `gatech/img/yb/<year>/<id>.jpg` (at most 680 px) and `<id>_s.jpg` (260 px):
about 55 KB a picture with its thumbnail, so 3,000 pictures are about 165 MB in the repository.

#### 6.23.3 Making it: the runbook

```
node tools/dump_catalog.mjs gatech --full > /tmp/cat.json        # building names for merge
python3 tools/gen_yearbook.py all                                 # every stage, then merge (hours)
# or stage by stage, any years; each resumes from tools/.yb-cache/items/<volume or issue>.json:
python3 tools/gen_yearbook.py bp 1950-1974
python3 tools/gen_yearbook.py technique 1911-1977
python3 tools/gen_yearbook.py archive
python3 tools/gen_yearbook.py alumnus 1923-1977
python3 tools/gen_yearbook.py usg
python3 tools/gen_yearbook.py clean     # portrait grids, and tools/data/yearbook_reject.txt
python3 tools/gen_yearbook.py shrink    # size rules for every image (idempotent)
python3 tools/gen_yearbook.py merge /tmp/cat.json   # yearbook.json + tools/data/yearbook_report.md
python3 tools/stamp.py gatech
```

Needs `scipy` (`pip install scipy`), `pdftoppm`/`pdftotext`/`pdfinfo` (poppler), Pillow, numpy.
Hosts: `repository.gatech.edu` (SMARTech), `dlg.usg.edu` and `dlg.galileo.usg.edu` (the System
Summary). Disk: PDFs are downloaded, cut and deleted one at a time; at most about 1.5 GB at once.
Run long stages in the background; run `clean`, `shrink` and `merge` after any stage. `merge`
keeps every picture already in the committed `yearbook.json` whose image is in the repository
(the item caches are gitignored: in a new container only the years still to do need running). To redo one
volume or issue: delete its `tools/.yb-cache/items/<name>.json` and its `gatech/img/yb/<year>/<prefix>_*`
files, then run the stage for that year.

**After a run, check by eye** (the filters are good, not perfect): a contact sheet per year,
`montage gatech/img/yb/1950/*_s.jpg -tile 10x -geometry 120x120+2+2 /tmp/1950.jpg`, and add each
bad cut-out's `src` to `tools/data/yearbook_reject.txt` with the reason; `clean`, `merge`. Then read
`tools/data/yearbook_report.md` (pictures per year by tab and source; empty and thin years).

#### 6.23.4 The sources, year by year, and their rights

| Years | Source (stage) | Rights rule | Notes |
|---|---|---|---|
| 1888-1905 | Georgia Tech Archives photographs (`archive`) | unpublished, no photographer named, made 1905 or earlier (a "circa" date 1904 or earlier): more than 120 years | 47 items; teams, classes, campus. Railroad and exposition photographs of the same collections are left out (not Tech). |
| 1908-1930 | Blue Print (`bp`) | published before 1931: public domain | most volumes have a compressed whole-volume PDF (30-70 MB); used page by page |
| 1933-1974 | Blue Print (`bp`) | published without a copyright notice, by the owner's decision (4.9c) | **left out**: 1931, 1932, 1935, 1940-1943, 1947, 1948, 1963, 1973, 1975-1977 (they print a notice). 1950s-70s volumes come as section PDFs (100-500 MB a volume); Advertisements, Index, Seniors, Classes, Graduates sections are skipped by name |
| 1911-1977 | The Technique (`technique`) | issues without a notice in their own text | three issues a year, the top of the front page |
| 1923-1977 | Georgia Tech Alumnus (`alumnus`) | issues without a notice (October 1958 prints one; `ALUM_NOTICE`, and a text test) | cover plus up to four photographs an issue |
| 1965-1987 | The System Summary, University System of Georgia (`usg`) | a state publication, marked No Copyright - United States | only photographs whose caption names Georgia Tech (most are other campuses) |
| any | building photographs (`merge`) | as on the cards | every dated photograph on a card, under Campus |
| 1978 on | **thin** | the Blue Print, the Technique and the Alumnus are copyrighted from 1978 (automatic) | fill from Wikimedia Commons and Flickr through Openverse (dated CC photographs of events and games): a `commons` stage reading `gen_commons.py`'s cache is the next step, once Wikimedia answers the build machine |

#### 6.23.5 How the photographs are found (and the pitfalls met)

1. **Find at 45 dpi, cut at 110 dpi.** Each page is rendered small and gray to find photographs;
   only the chosen pages are rendered again to cut. (Rendering every page at 110 dpi took 5.5 min
   a volume; this takes 40 s.) `pdftoppm -gray -png` still writes RGB: convert to L.
2. **A photograph is mid-tone over a large area.** Mid-tone is measured against the page's own
   paper (its 90th percentile, at most 235): old paper is beige and a fixed 215 threshold took
   whole yellowed text pages for photographs. Mask: 35 < v < paper - 28, the fraction of such
   pixels in a window of w/60 over 0.42, closed and opened, labelled (`scipy.ndimage`).
3. **Kept when**: at least 4% of the page, 15% of its width, 10% of its height; filled 60%; a tone
   spread (10th-90th percentile) of 60 or more (a tinted panel of type has none); not a thin band
   along an edge (the binding's shadow); not the whole page (a scan's surround).
4. **Class portraits**, the commonest false find, three ways: a page with five or more photographs
   is a portrait page (skipped); a box taller than 1.9 times its width is a strip of portraits;
   and a **grid of portraits printed as one block** is found by periodicity: the detrended column
   and row means of the cut-out, autocorrelated, peak over 0.38 at a lag of 6-40% of the size on
   both axes (`periodic`). Collages score under 0.32, grids over 0.45. Paper-white gutters do not
   work: the grids are printed too tight.
5. **Back matter**: a whole-volume PDF ends in advertisements and the index: its last 15% is not
   searched. A section-by-section volume skips those sections by name.
6. **Spread**: the pages in six runs, the largest photographs of each run first, 30 a volume (four
   and the cover an Alumnus issue); at most three a page.
7. **Captions** are the words printed just under (or over) the photograph, from `pdftotext -bbox`,
   kept when they read as words (72% letters, three real words); else "From the 1925 Blue Print".
   **Categories** from the section's name, or for a whole volume the page's own text: athletics
   words make Sports; campus, building, hall, library, views make Campus; else Student life
   ("college" and "school" are on every page: they must not make Campus).
8. **The Technique's headline** is the biggest type under the masthead, first line, cut at a wide
   column gap, at most eight words (OCR runs the columns together otherwise).
9. **Sizes**: 680 px, a 0.6 px blur (a halftone's dots are what cost the bytes), black-and-white
   scans as grayscale, quality 64; thumbnails 260 px at 62. Without these a picture was 100 KB;
   with them 55. `shrink` applies the rules to files made with older settings.
10. **Whole-volume duplicates**: a volume listed as sections plus one big PDF of the whole: the big
   one is about the sum of the others; a compressed copy is preferred when its name says
   `compress`, `full` or `finished`.

#### 6.23.6 Coverage on 2 December 2026

1,892 pictures for 113 years with the 1950s-70s volumes still running (see the report for the
current state). Empty: 1885-1887 (nothing photographed survives in these sources), a few years
before 1906, and most of 1978-2003. The yearbook says so for an empty year and offers the nearest.

## 7. Testing

The scripts are in `tests/` (see its README): run them from a scratch folder.

### 7.1 Headless Playwright with `?still=N`

`?still=N` makes the shell render N frames and stop, then set `window.__stillDone`; camera
flights are instant; the clock does not auto-play. Load with `?still=2`, wait for
`window.__stillDone || window.__error`, change what you need through `window.__app`, call
`app.step()` to render one more frame, and screenshot. Software GL is slow: allow 200–300 s.

**`?still=2` alone renders 1885** (with no `year`, `tour` or `place`, the clock starts at the
founding). Add `&year=2026` for today.

### 7.2 The probe script pattern

The probe and render scripts lived in the build machine's scratch folder, not in the repository.
The pattern, which serves the files from the script so no local server is needed:

```js
// node probe.js <url-path> <out.png> "<js run in the page with `app`>" [w h]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = '/path/to/3d-spots';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
(async () => {
  const [,, url, out, code = '', w = '1400', h = '850'] = process.argv;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await page.route('http://localhost:8123/**', (route) => {
    let f = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
    if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  await page.goto('http://localhost:8123/' + url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__stillDone || window.__error, null, { timeout: 200000 });
  if (code) console.log(await page.evaluate(async (c) => {
    const app = window.__app; const v = await new Function('app', 'return (async () => {' + c + '})()')(app);
    app.step(); return JSON.stringify(v);
  }, code));
  await page.screenshot({ path: out, timeout: 120000 });
  console.log(logs.join('\n') || 'no errors');
  await browser.close();
})();
```

Variants used: a *view* script that sets `app.camera.position` and `app.controls.target` for a
list of named views; a *run* script that loads with the loop running (waits for `__ready`) and
runs steps of code with waits (for interactions and timing); a *perf* script (7.6); an
*interaction* test that drags `#buzzBtn` with `page.mouse`, checks `app.state.mode === 'walk'`,
clicks the ground, steps `app.walk.update(0.05)` and checks the feet moved, then presses Escape.

### 7.3 Eye-level renders: use walk mode

Orbit mode keeps the camera out of the buildings (`keepOutOfStone` pushes it above any roof it is
over) and at least 1.2 m above the ground, so an "eye-level" orbit camera ends up above roofs or
oddly placed. Use walk mode:

```
node probe.js "<site>/?still=2&year=2026" out.png \
  "const p = app.camera.position.clone().set(X, 0, Z); app.walkFrom(p, YAW_DEG); app.walk.pitch = 0;
   app.walk.apply(); await new Promise(r => setTimeout(r, 1500)); return [app.state.mode, app.walk.feet.x, app.walk.feet.z];"
```

`YAW_DEG` 0 faces north, 90 west. Check the returned mode is `walk` and the feet are where you
asked (if the spot is inside a building, the walker is moved).

### 7.4 What to render for every change

- At least: the founding year, a middle year, today; close-ups of the main landmark, the stadium
  and a street; at night (`&t=21`); eye level on a lawn and on a walk.
- **Every era people remember** (at Georgia Tech 1920, 1959, 1984, plus 1925, 1965, 1995), from
  the same views, side by side.
- The skyline views in an early year and today.
- **The tour**: step through every stop (`?tour=N`) and check what each stop's text claims is
  on screen.
- The blueprint in an early year and today.
- Street view: drop, click-walk, Esc.
- Then ask someone who knows the campus to click ten buildings. They will find the mistakes.

### 7.5 Performance numbers to watch

A perf script loads `?still=2`, waits for `__ready`, and reports the load time,
`performance.memory.usedJSHeapSize` (Chromium only), and the triangle count per mesh
(`scene.traverse`, multiplying instanced meshes by their count), plus the number of records and
of building triangles. Watch:

- total triangles: about **1.5 M is fine on a phone**;
- the building mesh's vertex count (about 4 million here; 11 floats each, 2.4) and the time to
  build it;
- memory after load: 662 MB before the phone fix, 188 MB after it (177 MB with an iPhone's
  settings), as recorded in commit `4cce2b2` (8.2);
- tree instances (the budget by quality) and leaf cards per tree;
- the land-cover canvases and the shadow map (8.1);
- the time to `__ready` and any `pageerror`.

Load times and triangle counts for the current build are not recorded in this guide yet (11.1).

---

## 8. Performance and memory on phones

### 8.1 Budgets by quality

Phones get `medium` by default (coarse pointer or a window under 900 px wide); `?q=` and the
settings override it.

| | low | medium | high |
|---|---|---|---|
| pixel ratio cap (`main.js`) | 1.25 | 2 | 2.5 |
| trees drawn | 9,000 | 16,000 | 26,000 |
| leaf cards per tree | ×0.45 | ×0.72 | ×1 |
| grass radius / spacing | 14 m / 0.55 m | 20 m / 0.42 m | 26 m / 0.42 m |
| terrain grid | 12 m | 10 m | 8 m (the elevation model's own) |
| land-cover canvases (`ground.js`) | 2048 px | 2048 px | 4096 px |
| shadow map (`shell.js`) | 2048 | 2048 | 4096 |

Other things that keep it fast: cars, lamps and street trees thinner outside `CORE`; cars need no
wheel detail; the terrain grid need not be finer than the elevation model; walk slabs only in
`CORE`.

### 8.2 What the phone-crash fix changed (commit `4cce2b2`)

From the commit and the code:

- **Building mesh**: 27 floats per vertex in plain JavaScript arrays (about 1 GB to build) became
  11 floats per vertex in typed arrays, with the per-building data in a small texture and flat
  normals from screen derivatives instead of a normal attribute (2.4).
- **Copies freed once uploaded**: the building attributes other than positions, and the road,
  kerb and walk-edge geometry (`freeAfterUpload` in `buildings.js`, used in `roads.js`).
- **Smaller ground maps and shadows below `high`**: the three land-cover canvases (each 64 MB of
  RGBA at 4096 px before upload) and the shadow map are 2048 px on `low` and `medium`.
- Result recorded in the commit: 662 MB → 188 MB after load (177 MB with an iPhone's settings).

### 8.3 Phone memory budget

Symptom: on an iPhone (Chrome, which is WebKit there) the page failed with "Can't open this page"
after the lidar roofs added many more parts and vertices. iOS kills a tab that uses too much
memory without an error the page can catch.

How it was measured: `tests/perf_gc.js` loads the page headless with `--js-flags=--expose-gc`,
waits for `window.__ready`, calls `gc()` twice and reads `performance.memory.usedJSHeapSize`;
`tests/perf_phone.js` does the same with Playwright's `devices['iPhone 13']` (its viewport, pixel
ratio and user agent, which select the `medium` quality). This is the JavaScript heap only, not
GPU memory, but it is what grew, and it tracks the crash: 662 MB before the fix, 188 MB after it
(177 MB as an iPhone 13).

Budget: keep the JS heap after load under about 250 MB for `medium`. Before shipping a new
campus, run `perf_phone.js`; above that, look first at per-vertex attributes in plain arrays,
copies kept after upload, and ground canvases larger than 2048 px (8.2).

---

## 9. Verification

Measured, not assumed (Georgia Tech, November 2026).

### 9.1 Heights

- 5,235 of 7,125 outlines had their roofs measured by the 2018 lidar survey (the current
  `lidar.json`, after the roof-level clean-up, holds 5,162); the rest are newer than the survey,
  under trees where it saw no roof, or at the map's edge.
- Against it, OpenStreetMap's own heights were within 3 m for only 29% of the 188 buildings that
  had one (median error 6.9 m; "The Campanile" was tagged 200 m, it is 99 m). **Measure; do not
  trust a tagged height.**

### 9.2 Positions

- 2,109 outlines over 300 m² that stood in 2018 were slid over the lidar's roofs (±4 m): the
  median best offset is 1.0 m (the grid's own cell), 87% within 2 m, overlap 0.88. Georgia Tech's
  own buildings: the same (median 1.0 m, 198 buildings).
- The USGS maps fit the sourced footprints at 0.60–0.70 after shifts of 1–11 m; residual error
  about 3 m.
- The aerial photographs are aligned to the latest in 480 m blocks before comparing.

### 9.3 Years

Every dated building shows where its year comes from ("Date from" on its card): the preservation
plan (60), OpenStreetMap start dates (228), the city survey (60), Wikipedia (43 more, plus the
towers), the history table's sources, the USGS maps (73 first seen), the county's photographs
(2,780 first seen by), OpenStreetMap's first mapping (3,447). Those last three are "standing by",
never "built in".

### 9.4 Checks of the dating methods

- Aerial photographs against sourced years: 98 right, 19 too late, 10 too early (4.7.2).
- The preservation plan against the history table: about 45 confirmed, 7 corrected (4.7.3).
- The USGS maps against the sources: the report of buildings on a map before their recorded year
  (it caught the ESM Building's "1969") and of recorded lost buildings with their nearest map
  shapes (4.7.4).

### 9.5 Not verified

Drawn from the period's usual practice: the facades of buildings no source describes (style by
era and use), window patterns, interiors, the layout of Techwood Homes and the West Hemphill
houses (schematic), the lost buildings' exact sizes, and the trees' years (spread 1885–1960).

---

## 10. Checklist and pitfalls

### 10.1 One-page checklist for a new campus

**Frame and data**

- [ ] Origin (oldest building), datum (ground there, m ASL), mapped area (the whole terrain
      square, skylines included), year range.
- [ ] Site entries in `gen_osm.py`, `gen_terrain.py`, `gen_lidar.py` (`LIDAR`, `STADIA`),
      `gen_aerial.py`, `gen_topo.py`, `gen_photos.py`; `site.js`, `ground.js`, `main.js` (4.1).
- [ ] Give the OSM and aerial caches a site prefix, or empty them (3.4).
- [ ] `gen_osm.py <site>`; change the first-mapping test to the campus's import tags; check
      numbers and names.
- [ ] `gen_overture.py <site> <current release>`, then `gen_osm.py <site>` again; count what OSM
      lacks.
- [ ] `gen_terrain.py <site>` with `open=` in a city; range inside `enc`; `HEIGHTMAP` matches.
- [ ] Find the lidar collection(s) by `ept.json` bounds; `fetch`, `grid` (check classes and
      coverage), `zones`, `stadium`, `canopy`, `trees`.
- [ ] Find the county's orthophotos; `gen_aerial.py fetch`, `analyse`, `decide` (read the
      calibration), `roofs`.

**Dates**

- [ ] Preservation plan, NRHP nomination, housing pages, athletics history, "ghost buildings";
      `history.js` with `src` for every year; leave the rest undated.
- [ ] USGS editions of the 1950s–80s at 1:24,000; `gen_topo.py --debug`; review the contact
      sheets; fill `keep`; read the report against the sources.
- [ ] City historic survey (check the date field has values); Wikipedia (`gen_wiki.py`);
      photographs (`gen_photos.py`, edit `GENERIC`).
- [ ] Lost buildings (`LOST`), lost neighbourhoods (schematic, labelled), the stadium stand by
      stand (`STADIUM`), towers described by sources (`towers.js`).

**The page**

- [ ] Copy `gatech/`; replace what is Georgia Tech's own: `BY_ID` in `catalog.js`, the Home Park
      rectangle, Techwood, the West Hemphill polygon (also in `roads.js` and `blueprint.js` as
      `westCampus`), the grandstand box skipped for the stadium, the Tech Tower special case
      (`num === '35'`), the `gatech:BLDG_NUM` tag, `gtplan.js`; `landmarks.js`; `places.js`
      stories and groups; `site.js` milestones and `schoolName`; `tour.js`; the view chips in
      `index.html`; Buzz (draw your own mascot, not the university's mark).
- [ ] `TODAY` (`catalog.js`) and `YEAR1` (`site.js`) are this year.
- [ ] Textures (`gen_textures.py`), and the `../colosseum/textures/` dependency.
- [ ] Renders (7.4), every era, the tour, a phone.
- [ ] Ask someone who knows the campus to click ten buildings.

### 10.2 Pitfalls

- **The label layer is made after `build()`**: a module that adds a label in `build()` throws
  and the page never opens. Add it on the first frame (`ensureLabel()` from `onFrame`).
- **The shell sets the camera after `build()`** (`startView`): a camera placed in `build()` is
  overwritten. Put start views for URL parameters in `startView(params)`.
- **Instanced attributes reach the fragment shader only as varyings** you assign in the vertex
  shader; a declared but unassigned varying is black (every moving car was).
- **A test written for one kind of control breaks on the next**: the phone test assumed every
  view chip is a view; the GT switch is not. Teach the test the new kind, do not drop the check.
- **Agents with web access**: HathiTrust page images and full text sit behind a Cloudflare
  challenge (403) from the build machine; the Internet Archive's per-page text redirects to a
  refused host (use its IIIF search, `iiif.archive.org`, and the page images).

- **A building "standing by" a year must be whole in that year.** The shader grew undated
  buildings over 0.0005 years; at year 1911.0 float precision left them at 0.99, so everything
  above the walls (the roofs) was cut off in exactly the year of their evidence. A step now.
- **A kept typed-array view keeps its whole buffer.** The building buffers double when full; the
  positions kept for picking were a `subarray` of the doubled buffer, so 62,000 more triangles
  (past 2^22 vertices) cost 50 MB. Copy to the exact size (`slice`) what stays in memory.

Dates

- Showing an estimate: it reads as a fact, and one wrong date costs the reader's trust in all.
- `established` in an infobox is the institution's founding, not the building's.
- A photograph's date is not the building's (ESM's "1969").
- OSM's first mapping makes every year before the city was mapped look empty.
- Imported campus data without `building=*` is invisible to a naive first-mapping test.
- The USGS maps do not draw houses in the tint, nor reliably remove demolished buildings.
- Ink or a roof on the ground of a later building is its predecessor, not it. The aerial method's
  "too early" cases are exactly this.
- A photograph on a card can show the building's predecessor: Mercedes-Benz Stadium's card
  includes the Georgia Dome on its site in 2011 and 2014 (11.1).
- Lettering, railway ties and the tint's dot screen look like lost buildings to every filter:
  check by eye.
- A field called `YEARBUILT` may be empty: check values, not names.

Geometry and data

- Lidar root tiles are sparse samples: check classes on a deep tile.
- Heights as elevations instead of above the renderer's base: off by the terrain's error.
- Nearest-value gap filling turns slopes into terraces.
- A rule that skips the measured roofs when the table gives a roof must also keep the mapped parts:
  Tech Tower lost its tower (and others their wings) when lidar dropped the parts but the table
  stopped the lidar roofs. Keep the two tests identical (`catalog.js`).
- "The first record with X" is a trap: the lost Coliseum took its centre from the first record
  with a dome part, and moved 2.7 km downtown when another dome came first. Match by distance.
- Fine paint (yard lines) does not belong in a map-wide texture: draw it on its own plane.
- A heightfield of a stadium is a blob (5.11).
- Machine-traced footprints (Overture's Microsoft outlines) include shadows, yards and plant:
  check each against the lidar before drawing it. And an aerial photograph can be shifted by tens
  of metres locally: never judge a footprint's position by the orthophoto alone.
- A lidar collection's name is not its date, and a roof in it is not the building there now:
  never date a building by the lidar alone.
- A dump made with the inventory applied, fed back to the inventory, undoes it (the dropped are
  gone, the re-dated no longer late): the inventory reads the raw catalogue.
- A tour started from street view, a ride or a walked route stayed at eye level on the old route:
  every stop must first return to the map (`app.tourPrepare`, called by the tour engine before
  each stop), whatever stop it is and whatever the visitor did since.
- Big text is a narrow screen. A phone with its text at 115-120% lays out like a 320-340 px screen;
  flex items do not shrink below their text unless `min-width: 0`, so a row of buttons pushed the
  tour card off both sides. Test at 320 px (`tests/tour_phone.js 320`).
- The design pass's button padding again overrode the phone rule (as with the chips), and the
  toolbar's last button fell off: phone rules go after the general ones.
- A later CSS block resets what an earlier media query set: the design pass's `.view-chips
  { top: 12px }` put the views on top of the title on every phone. Put narrow-screen rules after
  the general ones, or repeat them.
- Lidar crowns over a street are street trees: their trunks belong on the verge (5.8).
- Today's land cover in 1898: a red running track and swimming pools in a pasture. Give such
  surfaces an era (5.13).
- Treetops over small houses; slivers from neighbours' roofs past misplaced outlines.
- Buildings newer than the survey: skip them, or they become construction sites.
- `LIDAR_ONLY` rewrites `lidar.json` with only the buildings named.
- Re-downloading OSM without re-running the downstream tools leaves new buildings without lidar,
  colour or dates.
- The mapped rectangle is copied in several files; one out of step leaves an edge with no lidar,
  no photographs or no ground paint.
- `SITE.baseASL` and the lidar `datum` must be the same number.
- The OSM tile cache (`gt_` prefix) and the aerial cache are not keyed by site.
- Overture releases are removed after a while: pass a current release.
- Wikipedia rate-limits a shared address: go slowly, cache everything.

Rendering and testing

- Pixel ratio below the device's makes everything soft.
- A ground texture cannot carry streets sharply; geometry can.
- Thin lines without `fwidth` antialiasing shimmer.
- Platforms must be levelled before anything is placed on the ground.
- Heavy haze reads as blur.
- `?still=2` without `&year=` renders 1885.
- Orbit mode cannot take eye-level pictures: use walk mode.
- Ctrl as a sprint key closes the tab (Ctrl+W).
- Big canvases and big vertex buffers crash phone tabs (8.2, 8.3). Build big meshes in typed
  arrays, keep per-building data out of the vertices, and free the browser's copies once they are
  on the graphics card.

---

- **`process.exit()` right after `process.stdout.write()` cuts a pipe at 64 KB.** `dump_catalog.mjs`
  did it: redirected to a file the dump was whole, piped into Python it ended mid-JSON. Exit in
  the write's callback.
- **Fixed panels have no `offsetParent`** (it is null for `position: fixed`): to keep something
  off a panel, test the panel's rectangle, not `offsetParent`.
- **A class name the shared stylesheet already styles.** The year bar's long note carried `note`,
  which `shared/ui.css` gives a 14 px top margin, so the bar grew whenever the note showed. Give a
  spot's state classes a prefix (`yb-note`).
- **Playwright clicks on a page that renders every frame** time out in software GL: test UI with
  `?still=2` and `click({ force: true })`, and refresh `camera.updateMatrixWorld()` before
  picking after a camera move without a render.

- **Trunks and lamp posts in the street.** Keep them off the streets **as drawn**: `roads.js`
  widens a street by its lanes (up to 1.7 times the class width), so a fixed half-width per class
  left 124 trunks in the traffic lanes; and a lamp set to one side of a footway lands in the
  roadway when the footway is a sidewalk (2,332 did). `streetIndex(osm, old)` in `roads.js` is the
  one test (today's streets as drawn; the Sanborn streets with the year each went); trees and
  lamps use it, and anything new placed along the streets should too.
- **Old houses inside other buildings.** The Sanborn houses are kept until the last map that draws
  a building on their ground, so 25 sat inside campus buildings (two in Tech Tower until 1951) and
  127 overlapped their successors' construction. `oldHousesClear` in `catalog.js`: a house whose
  ground already has a building in its first year is left out (a misfit of the maps); otherwise it
  is gone before the next building's work begins; a schematic West Hemphill house in a real
  building's way is left out.

## 11. Open items and changelog

- **Yearbook cut-outs** (6.23.5): measure mid-tone against the page's own paper (beige pages);
  grids of class portraits are found by periodicity, not gutters; skip a whole volume's last 15%
  (advertisements); Wikimedia thumbnails exist only at standard widths (330, 960 px...).

### 11.1 Open items

Known gaps at Georgia Tech:

- About 1,000 buildings are undated (most of the city round about, the Greek houses, many service
  and research buildings). The 2009 and 2023 preservation plans list many more; the PDFs other
  than the 2023 appendix were not downloadable from the build machine. The Fact Books (4.7.3b)
  dated 70 more; the county assessor's records were blocked: try them first.
- The USGS maps date only what stood outside the tint by 1983, and the photographs begin in 2000:
  buildings of 1984–1999 with no source still appear only from their first photograph or OSM
  mapping, so the 1990s are the thinnest decade. Of about 6,000 buildings, about 2,700 are dated
  only by the photographs and about 2,600 only by OSM. The county assessor's *year built* for each
  parcel would fill it.
- The West Hemphill neighbourhood is schematic; the 1954 map shows its real street grid (white
  channels in the tint), which could place its houses and streets properly.
- The Wardlaw Center (after 1985) and Boggs (the 1970s) in the playbook's list; the east stands
  now carry 1924 from the 2009 preservation plan (the playbook's "shown from 1919" is out of date).
- The jumps of 2000 (1,985 buildings) and 2014 (2,728) are the first aerial photograph and the
  year of OpenStreetMap tracing, not booms; the clock says so (6.17). Earlier evidence would
  shrink them: the assessor's year built, or aerial photographs before 2000 (the county's
  server has none; the USGS's 1993 and 1999 orthophotos are behind EarthExplorer, blocked here).
  The 2014 wave holds buildings the photograph comparison could not date (4.7.2): worth a look
  whether many of them plainly stand on the 2000 photograph.
- Positions and sizes of the lost buildings are approximate.
- Aerial demolitions: `decide` returns no `gone` list yet, though `catalog.js` can draw them.
- Streets: the Sanborn sheets' streets of 1911 are drawn where they differ (4.8b), and today's
  streets are held back where they cross houses of those maps. Elsewhere the streets are still
  today's in every year: in 1950 Centennial Place's loops run between the Techwood and Clark
  Howell blocks; the 1934 and 1939 plans show the old streets there. Their names are held back
  before 1950 (6.22, a stop-gap).
- The Sanborn maps (4.8b): only 1899 and 1911 are scanned; 402 of 749 demolished buildings have
  no recorded end and show only through their last evidence (1911, or 1954 where the USGS tint
  covers their blocks). The sheets' storey numbers are not read (no OCR): heights are by
  material and size. Only the campus and the blocks south of North Avenue are done: 1911 sheets
  47, 57, 60 and 73–88 (west of Cherry Street, Home Park, Tenth Street, Spring Street) remain.
- People are simple up close (5.10b, 6.20). Walkers and traffic follow routes through junctions
  (5.10c), but nobody stops: walkers pass through each other, traffic ignores signals, crossings
  and the cars ahead, and vehicles still come round again at a route's end.
- Clark Howell: a skewed group of rows by Gresham Street is left out of the trace.
- The stadium's corners: the lower bowl's corners close at 45°, the upper decks end square.

- **Greek houses of the 1980s** (the owner remembers houses then that the site does not show).
  Of the 37 houses, 17 stand in 1985; the rest are dated from 2000 or later (the 2000 photograph,
  OpenStreetMap, chapter pages). The 1972 map and the aerial photographs 2000–2010 were compared
  lot by lot (`gen_map1972.py` and `gen_aerial.py` mosaics; December 2026): ΠΚΦ and ΦΚΘ stand on
  1972 playing fields; ΔΥ's lot has a smaller house in 1972 and today's by 2000; the ΑΓΔ lot is
  unclear. A web search found no build years for the houses not already dated. What would date
  them: the chapters' own house histories, the county assessor's year built, the Blue Print
  fraternity pages, which give each chapter's house address (4.9c; volumes to 1980, so the 1970s
  are covered; OpenStreetMap's addresses are in the raw download, not in `osm.json`), or someone who knew the campus (a source this site
  already takes: "reported by someone who knew the campus", ΦΚΘ).
- **Historical photographs after 1930** (partly done, 4.9c: 16 photographs for 12 buildings from
  the 1939, 1950 and 1953–1955 Blue Prints). Before that, 61 of the 87 campus buildings standing
  before 1975 had none. Commons and the Library of Congress are exhausted (4.9b); the Blue Prints of 1931–1977 are
  all on SMARTech (`/server/api/discover/search/objects?query="Blue print"`), split into section
  PDFs with TEXT bitstreams, and show most of these buildings, but the 1940 volume prints
  COPYRIGHT on its title page: public domain only if not renewed (1931–1963) and not checked here.
  Needs the owner's decision (or the Copyright Office renewal records, or the Archives' permission).
  Update: the owner decided to use them (4.9c); 1956–1970 read (4.9d), 1971–1977 read (4.9e;
  1973 and 1975–1977 carry a notice). The Alumnus magazine 1940–1977 read (4.9f). What is left: the Technique (weekly, many more pages).

Found while writing this guide (not fixed; this guide changes no code):

- ~~Caches without the site's name~~ (fixed 2026-12-01: OSM tiles are `<site>_...` (`gt_` kept
  for gatech); aerial files go in `.aerial-cache/<site>/` (gatech's stay at the top)).
- ~~`gen_aerial.py` adds 2018 to every site's years~~ (fixed 2026-12-01: `SITES[site]['extra']`).
- ~~`gen_topo.py`'s docstring says `drop`~~ (fixed 2026-12-01: it says `keep`).
- ~~`gen_lidar.py zones`'s comment on class 6~~ (fixed 2026-12-01).
- ~~Card photographs dated before the building~~ (fixed 2026-12-01 in `main.js`, as for the
  historical ones: left off unless the caption says construction, rendering, model or proposed).
- Timings for most pipeline steps and the current performance numbers (triangles, load time,
  memory by quality) are not recorded here; add them when next measured.
- ~~`trees.js`'s header~~ (already describes the lidar trees first).

### 11.2 Changelog

Append newest last, one line per change, with the date.

- **2026-11-29**: guide created from `docs/campus-history-playbook.md`, the README, the tools'
  docstrings and code, and the `gatech/` and `shared/` sources as of commit `4cce2b2` (walk slabs
  and surfaces, grass blades, street furniture, clouds, street view with Buzz, the phone-crash
  fix). Section 8.3 left as a placeholder for the owner's write-up of the phone memory budget.
- **2026-11-30**: 4.12 tracing a lost place from an old plan (Techwood and Clark Howell Homes from
  their HABS site plans, with photographs); 5.11 rewritten (raked stands measured by lidar, the
  field's own paint layer); 6.3 the tours and the framing rule; 6.10 directions with steps; 6.11
  the scooter; 6.12 the photo viewer; 8.3 filled in; pitfalls (parts dropped with the table's
  roof, "first record with X", fine paint); test scripts moved into `tests/`.
- **2026-11-30 (later)**: 6.13 phones (the dock measured, the header, less text, the card as a
  sheet, `phone_ui.js`, `tools/stamp.py` against phones keeping old files); 5.8 trunks off the
  streets and trees dated by setting; 5.13 the track and pools by era; pitfalls.
- **2026-11-30 (touch)**: 6.14 map gestures on touch screens (`touchmap.js`, `touch_test.js`),
  with the stale-matrix, gesture-decision and ghost-click pitfalls.
- **2026-11-30 (tour fix)**: tours return to the map from street view, rides and routes; the tour
  card, toolbar and year bar fit at 320 px; `tests/tour_phone.js`; pitfalls.
- **2026-11-30 (tour time)**: tours never run the clock back (6.3, point 6); the page's own
  version check (6.13); `tests/stamp_test.js`.
- **2026-11-30 (ride, photos, cars)**: the ride bar and the walk engine's pace fix (6.11); the
  full-screen gallery (6.12); today's car modelled from a side profile; `ride_test.js`,
  `gallery_test.js`.
- **2026-11-30 (overview)**: the Overview follows the years (6.2b); the stadium tour's seat on the
  seats; phone notes below the views row.
- **2026-11-30 (photos)**: 4.9b historical photographs (sources, rules, review, Wikimedia limits,
  copies on the site).
- **2026-11-30 (inventory)**: 4.13 building inventory against Georgia Tech's 2025 list and map and
  the 2018 lidar; ballparks; pitfalls (machine-traced outlines, shifted orthophotos, raw dumps).
- **2026-11-30 (Fact Books)**: 4.7.3b the Fact Books 2001–2011 date 70 more buildings (editions
  outvoted, annexes left out, disagreements reported).
- **2026-12-01 (GT switch)**: 6.16 Georgia Tech's buildings in gold, the city grey, whose it is
  on every card; pitfalls (labels after build, start views, varyings, tests, agents' hosts).
- **2026-12-01 (people)**: 5.10b walkers by era, moving traffic, game-day crowds.
- **2026-12-01 (Your Tech years)**: 6.15 class year, dorm, share link and picture.
- **2026-12-01 (yearbooks)**: 15 more photographs for 10 buildings from the Blue Print yearbooks
  of 1908–1927 (SMARTech), the school's Bulletin and catalogue and a 1939 PWA book (Internet
  Archive); HathiTrust page images were refused (a Cloudflare challenge).
- **2026-12-01 (Sanborn maps)**: 4.8b the neighbourhoods of 1899 and 1911 from the Sanborn maps
  (749 demolished buildings, 30 old street stretches); undated buildings whole in their year;
  the picking positions copied to size (phone heap back to 199 MB).
- **2026-12-01 (waves)**: 6.17 notes for the years one source fills (2000's first aerial
  photograph, 2014's OpenStreetMap tracing, Home Park, West Hemphill, Sanborn 1911);
  `tests/wave_test.js`; the assessor's site still refuses this build machine (connection reset).
- **2026-12-01 (weather)**: 5.14 weather by age (run-off, damp, stains, roof ponding and algae,
  dusty glass), per-brick colour, brick relief, concrete and siding close up; `BUILD.uWeather`.
- **2026-12-01 (street names)**: 6.18 street names along the streets, with the renamings by year;
  `tests/streets_test.js`. The city's Building Footprints layer (`gis.atlantaga.gov`, layer 10) has a
  `YEARBUILT` field, empty round the campus.
- **2026-12-01 (1972 map)**: 4.7.10 the campus map of 1972 (`gen_map1972.py`): nine Greek houses
  stand from 1972, two more from 2000 (18 of 37 in 1999, was 9); `dump_catalog.mjs` no longer cuts
  a pipe at 64 KB.
- **2026-12-01 (streets, houses, loading)**: no trunk or lamp post in a street (`streetIndex`); old
  houses never inside another building (`oldHousesClear`); 6.19 the loading screen.
- **2026-12-01 (feedback pass)**: 6.20 the year bar a fixed size, the quick and full tours (the
  full one on the main campus, at most three views a stop), street names hidden while the tour
  plays and following the camera every frame, the toolbar order with Street View as a mode, Fly
  without capturing the mouse, Reverse scroll, people in period dress that does not read as
  undertakers, lobed trees in four shapes; open items for the Greek houses of the 1980s and the
  post-1930 yearbooks.
- **2026-12-01 (yearbooks after 1930)**: 4.9c the Blue Prints of 1939–1955 without a copyright
  notice: 16 photographs for 12 buildings (Guggenheim, Cloudman, the President's House, Hightower,
  Old Civil Engineering, Smith, Bradley, Glenn, the Heisman Gymnasium, the Naval Armory, Price
  Gilbert, Towers); the fraternity sections' house addresses noted as the way to date the Greek
  houses.
- **2026-12-01 (routes)**: 5.10c walkers follow the walks through junctions and traffic drives on
  through them (route graphs, routes resampled into a float texture, headings turning through
  corners); vehicles grow in and out at the ends of routes up to 1 km instead of popping at every
  segment end.
- **2026-12-01 (yearbooks 1956–1970)**: 4.9d five photographs from the 1958, 1964, 1966, 1968 and
  1969 Blue Prints (the Coliseum, Van Leer, Howey's first); fraternity houses there are drawings.
- **2026-12-01 (first-visit review)**: 6.21 phone sheets close when the visitor turns elsewhere,
  the tour menu above the year bar, the stadium bowl only from 1913 (the 1885 "shadow"), the
  opening note, search without citations, a closer overview, plainer source notes, street names
  off the header, shaders compiled before "Ready".
- **2026-12-01 (review follow-ups)**: 6.22 today's street names not written before 1950 unless
  the 1911 Sanborn sheets write them; "Labels" on the labels switch.
- **2026-12-02**: 6.22 the toolbar fits 861–1239 px (time of day under More, icons below
  1020 px); `tests/toolbar_test.js`.
- **2026-12-02 (1972 map)**: 4.7.10 two houses of the 1972 map gone by 2000 (`LOST72`: the
  Delta Upsilon and Kappa Alpha lots), checked on the 2000 photograph.
- **2026-12-02 (yearbooks 1971–1977)**: 4.9e the Boggs Building's first photograph (1971 Blue
  Print); 1973 and 1975–1977 print a copyright notice; the Electronics Research building (1965)
  is photographed in 1974 but missing from the catalogue; ΦΚΣ's "Old House 1948-1971".
- **2026-12-02 (Alumnus magazine)**: 4.9f five photographs from the Georgia Tech Alumnus of
  1944–1959 (Daniel Laboratory, Rich Computer Center twice, Cherry Emerson, Skiles).
- **2026-12-02 (photos from everywhere)**: 4.9g Commons and Openverse tools, the archives' photographs
  before 1906, the Atlanta History Center, the LoC 1909 panorama, the Technique; cards merge all
  sources; the Shop of 1888 and Crosland Tower get their first photographs.
- **2026-12-02 (Yearbook)**: 6.23 a yearbook for every year (year-bar button, Y): Blue Print
  photographs cut out automatically, Technique front pages, Alumnus covers, archive photographs,
  the building photographs, by tab.
