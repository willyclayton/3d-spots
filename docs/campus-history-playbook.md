# Campus history playbook

What we learned building **Georgia Tech, year by year** (`gatech/`), written so the next campus
(any college, any city) goes faster and comes out right the first time. Read it before starting.

## 1. The rule that matters most: never show a guessed date

The first version filled every gap with an estimate ("built about 1960") and showed it on the
card. Readers who know the campus spotted the wrong ones at once (a sorority house "about 1960"
for a chapter founded in 2008; a student tower "about 2008" that opened in 2018), and after that
they trust nothing on the map. Rules now:

- A building gets a year **only from a source**, and the source is recorded (`src:` in
  `history.js`, shown on the card as "Date from").
- If the date is less exact than a year, say so in words (`yt: 'the 1970s'`, `yt: 'begun 1935'`,
  `yt: 'after 1985'`) and place it in the middle of the range.
- No source: the building is **undated**. If OpenStreetMap shows when it was first mapped as a
  building (version 1 of the way, fetched in bulk with `/api/0.6/ways?ways=IDv1,...`), it appears
  from that year with the card saying "not recorded; standing by 2014": that is a fact (it stood
  by then), not a guess at when it was built. Otherwise it shows only today. In Atlanta most of
  the city was first mapped 2009–2014, so recent years are nearly complete and older ones show
  only the dated buildings.
- Things whose dates are not recorded at all (walks, car parks) are not given dates either:
  they appear with the dated buildings near them (`nearYear()` in `main.js`).
- Descriptions: no flourishes that are not in a source ("one of the first in the South", "its bells
  ring the hours"). If a fact is from memory and you cannot find it, leave it out.
- Check visual facts too, not just dates: Tech Tower's TECH signs run **across** each face, not
  stacked vertically; the Campanile is a spiralling obelisk of 244 plates, not a blade. Search for
  a description of how a landmark looks before modelling it, and say in the code where it came
  from.

### Check each era against what people remember

Someone who knew the campus in 1920, 1959 or 1984 will judge those years first. What they
noticed at Georgia Tech, and what fixed it:

- **Surroundings matter as much as the campus.** In 1959 a whole working-class neighbourhood
  stood west of Hemphill Avenue; Georgia Tech's urban renewal projects (R-85, R-111, 1960s)
  cleared it for West Campus. Home Park, north of Tenth Street, was built up from 1901 for the
  Atlantic Steel workers. Showing those (schematically, labelled) made 1959 recognisable; an
  empty green field around the campus did not. Search for "<campus> urban renewal" and the
  history of each neighbourhood round the campus.
- **Mixed-up identities**: the 1911 YMCA is today's Alumni/Faculty House, not the Bradley Building
  (1951). Match old names to today's buildings through the preservation plan, not by guess.
- **Conflicting dates**: the Coon Building is 1912 in one source and 1920 in the preservation plan;
  prefer the plan and note the conflict.
- **Modern streets and walks in old years** give it away at once: walks, service roads and
  West Campus's streets now come with the buildings they serve.
- What the map still cannot show: buildings that stood and are gone without a record of where
  (WWI barracks, the shacks), the houses east and south of campus in the early years, and the
  older, smaller shapes of buildings later enlarged (footprints are today's).

## 2. Where the data comes from

| What | Source | How we got it |
|---|---|---|
| Footprints, heights, parts, streets, paths, lawns, lots, trees | OpenStreetMap | `tools/gen_osm.py <site>`: the OSM API's `map` call in small tiles (Overpass was blocked here; the API was not) |
| Building numbers | OSM tags imported from the university's GIS (`gatech:BLDG_NUM`) | Check whether the campus's own GIS was imported into OSM: it makes matching names to records trivial |
| Some years | OSM `start_date`, `building:year_built` | Read in `gen_osm.py`; only ~2% of buildings have them |
| Terrain | SRTM via AWS Terrain Tiles | `tools/gen_terrain.py <site>`; use `open=` (morphological opening) in a city so roofs and tree canopies are removed |
| Years built, demolitions, architects | The National Register nomination of the historic district; the campus historic preservation plan (facilities office PDF); housing office pages (each hall: "built in 19xx, renovated in 20xx"); the archives' finding aids; the news office ("Hidden [campus]" features); the athletics department (stadium history); the alumni magazine ("ghost buildings"); the student newspaper | Web search, several buildings per query. Many of these sites refused direct downloads from the build machine, so search summaries were the only route: ask for one group of buildings at a time and keep the exact phrase that gives the year |
| Lost buildings' positions | The same sources: "its site is now X" | Place them on the successor's footprint or the named open space, at an approximate size, and say so |

Best single sources to look for at the start (they list most buildings with years):
1. **The campus historic preservation plan** (most public universities in Georgia must keep one;
   other states have equivalents). Ask the search tool for "<campus> campus historic preservation
   plan <building names> year" in batches.
2. **The NRHP nomination** of any historic district on campus (npgallery.nps.gov).
3. **The housing office**: every residence hall page has "built in".
4. **Wikipedia's "Main campus of ..." article** if there is one.
5. **County tax assessor data** has "year built" for every parcel (including off-campus houses).
   It was not reachable from this build machine; if it is, use it first for the city around the
   campus.

Budget: web search allows roughly 40 queries per few hours. Spend them on the buildings people
will click (landmarks, halls, the library, the stadium), in batches of 4–6 names per query.

## 3. Modelling the history

- **Data model** (`catalog.js`): one record per footprint or part, `{ built, gone, undated, yt,
  src, polys, h, look, roof }`. The OSM outline is hidden when its `building:part`s cover it.
- **Everything on the clock lives in the shader**: one mesh for all buildings with `aLife =
  (built, gone, base, top)` per vertex. Changing the year changes one uniform; nothing is rebuilt.
  Undated buildings carry a negative `built` (appear at once, no construction phase).
- Buildings rise through the year before completion (frame and floor slabs), glow briefly when
  new, and sink in the months before demolition: it makes scrubbing the slider readable.
- **Stadiums grow stand by stand**: model each stand (and its removal) as its own timed piece;
  the athletics department's history usually lists every expansion year.
- **Ground changes**: streets dirt → asphalt (1910s–1930), paint after 1950, the freeway from its
  opening year, car parks and walks with the buildings round them.
- **Lost neighbourhoods** (Techwood Homes here) are worth including when they shaped the campus;
  if their layout is not surveyed, draw them schematically and say so.

## 4. Making it look real (and not blurry)

- **Nothing may float**: level the ground under stadiums and other platforms (`terrain.addFlat`)
  before anything is placed; a stand on sloping ground (8 m here) hovers over the low side.
  Buildings stand on the lowest ground under their outline with walls carried 2.5 m below it.
- **Not blocky**: projecting cornices with a dark underside, roof overhangs with soffits, parapets,
  rooftop plant; these shadow lines read as architecture where a plain extrusion reads as a box.

What made the biggest difference, in order:

1. **Pixel ratio**: use the device's full ratio (up to 2 on phones). At 1.5 on a 3× phone
   everything looks soft.
2. **Streets and walks as geometry** (`roads.js`), not painted into a ground texture: ribbons laid
   on the terrain with markings in the shader (double yellow, white edges, dashed lanes,
   crosswalk bars, sidewalk joints), stopped short of junctions. A 2 km ground texture is ~1 m per
   pixel at best: always blurry close up.
3. **Leaf-card trees** (`trees.js`): a trunk and branches plus 30–70 alpha-tested leaf-cluster
   cards per crown, with normals pointing out of the crown and darker inside. Blobs read as toys.
4. **Facades with real parts** (`buildings.js`): windows fitted to each wall in whole bays, frames,
   sashes and mullions, stone sills and lintels, quoins on the old brick, a reveal shadow, glass
   that reflects the sky, blinds, lit rooms at dusk; American running-bond brick texture at true
   scale (modular brick 203 × 57 mm, 10 mm joints). Antialias every edge with `fwidth` and fade thin
   lines to their average in the distance, or they shimmer.
5. **Parapets and rooftop plant** on flat roofs; **contact shading** (a soft dark band on the
   ground round each building, on the building's own dates).
6. **Cars** in the lots, in stall rows fitted to each lot's oriented box.
7. Light haze only (`fogDensity` ~0.0002): heavy haze reads as blur. Beyond the mapped area,
   paint the ground as tree canopy with roofs showing through, not flat green.

8. **Rooms behind the windows** (interior mapping): each pane shows a box room in perspective
   (back wall, side walls, floor, ceiling with light panels), dim by day and lit at night. At street
   level this is what makes a facade stop looking painted.
9. **Things of the period at street level**: parked cars of their era (1920s–40s sedans, 1950s–70s
   long two-tones, modern), cast-iron globe lamps before the 1960s and lanterns after, kerbs from
   the 1920s, dirt streets before. Each appears with the dated buildings near it.
10. **Entrances**: a door in the middle bay of each building's longest wall.

Keep it fast: on a phone, ~1.5 M triangles is fine. Trees are the cost: reduce cards on medium
quality; cars need no wheels detail; the terrain grid need not be finer than the elevation model.

## 5. Exploring

- **Fly like a block game** (`style: 'block'` in the shared `FlyController`, set by `cfg.fly`):
  click to capture the mouse, W A S D move level whatever the pitch, Space up, Shift down,
  double-tap W (or hold R) to sprint, the wheel sets the speed, quick starts and stops, and walls
  stop you (you slide along them). Not Ctrl to sprint: Ctrl+W closes the browser tab.
- On phones: joystick, drag to look, ▲▼; the year stays on screen as a compact control while
  walking or flying, so you can change the year from the street.
- A one-time hint on the page points first-time visitors at Fly.

## 5. Process checklist for a new campus

1. `tools/gen_osm.py`: add the site (origin at the campus's oldest building, bbox with ~300 m
   margin), download, check building numbers and names in the output.
2. `tools/gen_terrain.py`: add the site; check `enc` covers the elevation range.
3. Research: the preservation plan, NRHP nomination, housing pages, athletics history, "ghost
   buildings"; build `history.js` with `src` for every year. Leave the rest undated.
4. Copy `gatech/` and change the site constants, views, places' stories, milestones, landmarks.
5. Screenshot at least: the oldest year, a middle year, today; close-ups of the main landmark,
   the stadium, a street; at night. Headless Chromium here renders with software GL: use
   `?still=2` and wait for `__stillDone`; serve the files from the test script (`page.route`) if a
   local server is not allowed.
6. Ask someone who knows the campus to click ten buildings. They will find the mistakes.

## 6. Known gaps at Georgia Tech (to fill)

- About 1,000 buildings are undated (most of the city round about, the Greek houses, many service
  and research buildings). The 2009 and 2023 preservation plans list many more; the PDFs were not
  downloadable from the build machine.
- The east stands' first year (shown from 1919), the Wardlaw Center (after 1985), Boggs (the 1970s).
- Positions and sizes of the lost buildings are approximate.
