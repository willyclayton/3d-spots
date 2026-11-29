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
- No source: the building is **undated**. It appears from the first map that shows it, and the
  card says which: the **USGS historical topographic maps** (section 2a: "standing by 1954", or
  "between 1954 and 1968" when the earlier edition clearly leaves it out), else OpenStreetMap's
  first mapping of it (version 1 of the way, fetched in bulk with `/api/0.6/ways?ways=IDv1,...`;
  "standing by 2014"). Either is a fact (it stood by then), not a guess at when it was built.
  Otherwise it shows only today. In Atlanta most of the city was first mapped in OSM 2009–2014,
  so without the old maps the years before that look empty: readers notice at once ("an insane
  amount of buildings not appearing").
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
- **Fraternity and sorority houses** ("frat houses on Fowler before 2003"): they are owned by the
  chapters, so the university's lists leave them out, and the USGS maps leave out houses even
  beside the campus (the 1929 Chi Phi house is missing from the 1954 map). Sources that worked:
  the National Register nomination of any listed house (it describes its neighbours too: "the
  Phi Delta Theta house to its north, built in the 1940s"), the chapters' own history and
  housing-corporation pages, architects' and builders' portfolios, the local Jewish paper for
  AEPi, the archives' finding aids ("house renovation drawings, 1992" = it stood by 1992). Search
  by street address. Many chapters rebuilt before 1996 (Olympic money helped), so record a
  chapter's year as "a chapter house here since 1956" when the source does not say the present
  building is that one.
- **Imported campus data is evidence too**: Georgia Tech's own building outlines were imported
  into OSM in 2009 with only `gatech:*` tags (no `building=*`), so the first-mapped check skipped
  them and 137 buildings showed only today; count such imports.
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

## 1a. Check today against an independent source, edges included

"I still see missing buildings" turned out to be the **edge of the map**: the first area was the
campus plus a street or two (2.3 × 1.8 km), and from any height you could see where Midtown's
towers, the Downtown skyline and Atlantic Station should have been: empty green hills. Map the
whole terrain square (here 3.9 × 3.9 km, ~5,900 buildings), thinning street life (cars, lamps,
street trees) outside the campus to keep it fast.

To check what is inside: Overture Maps' buildings (public GeoParquet on S3, read with pyarrow and a
bbox filter; DuckDB's extension server was blocked) merge OSM with Microsoft's and Google's
footprints traced from imagery. Here OSM had all but 50 of 1,212 (47 of them small machine-traced
shapes that may be out of date). Overture also gives **measured heights** (USGS 3DEP lidar) for
buildings OSM has no height for: 2,236 here. Lidar measures the top of the roof: take a pitched
roof's rise off it.

## 1b. The sources that date the most buildings (go to them first)

In order of how many buildings each dated here:

1. **The county's aerial photographs.** Fulton County publishes an orthophoto of the county for
   2000, 2003, 2005–08, 2010, 2012 and every year 2015–2022 (ArcGIS MapServers named
   `Imagery/Pictometry<year>_NAIP`, ~0.3 m). A building of today first shows on the photograph of
   the year it was finished. Most US counties publish something similar: look in the county GIS's
   REST services directory (`/arcgis/rest/services?f=pjson`, folder "Imagery").
   `tools/gen_aerial.py` exports them in lon/lat so pixels line up with the spot's frame, then for
   each footprint compares its patch on every photograph with the latest one. What worked, and
   what did not:
   - **Not** "is there a roof edge on the outline": tall roofs lean off their footprints on these
     photographs, so built and empty sites scored the same.
   - Edge similarity to the latest photograph, with edges as doubled-angle vectors (a gable's
     sunny side flips with the sun) and a ±2.4 m search per footprint.
   - Similarity falls with the years between photographs (other cameras, seasons): turn it into the
     footprint's **rank among all footprints on the same photograph**; an old building keeps a
     steady rank, a new one rises from low to ordinary the year it is built.
   - Leaves hide roofs: measure green canopy (2G − R − B) on the roof itself and leave those
     photographs out instead of counting them as "not built" (2008 and 2010 here were leaf-on).
   - Calibrate on the buildings whose years are sourced: here 98 right, 19 too late, 10 too early
     (all but one an earlier building on the same spot, or one under construction). So cards say
     "on the county's photograph of 2000", never "built between".
   - It dated 2,809 buildings (1,947 standing by 2000) and confirmed 100 outlines OSM lacked.
2. **The university's own historic preservation plan**, appendix "Catalog of Resources": a page
   per building with its number, *completion date*, architect and style. Georgia Tech's 2023
   update (facilities site, PDF) dated 67 buildings and corrected 7 of my dates
   (`tools/gen_gtplan.py`).
3. **The USGS topographic maps** (section 2a): buildings outside built-up areas, 1950s–80s.
4. **The city's survey of historic buildings** (Atlanta's open data, "Historic Building" points with
   a date; `tools/gen_atlsurvey.py`).
5. **Wikipedia's articles about the buildings** (`tools/gen_wiki.py`): a few *geographic*
   searches (`list=geosearch`, 1 km radius, 500 results) find every article with coordinates over
   the site, instead of one name search per building (Wikipedia rate-limits a shared address hard:
   429s after a handful of quick calls). Match an article to a building only by OpenStreetMap's
   `wikipedia` tag, by the building's name in the title (within 120 m), or, for a building with no
   name, by the article's point inside its outline. Take the year from the infobox's
   completion/opening fields of *building* infoboxes only, never `established` (an institution's
   founding: the first pass dated Architecture West to 1885, Georgia Tech's founding), and skip
   articles that say the building was demolished. 79 buildings, mostly Downtown and Midtown.
6. Sources found one by one with web search (National Register nominations, chapter histories).

What did *not* work: the city's building footprint layer has a `YEARBUILT` field that is empty;
the county parcel layer has no building years; the county assessor's site refused connections
from the build machine. Check a field's values, not just its name.

## 2a. The USGS historical topographic maps (do this early)

The single best source for **which buildings stood when** turned out to be the USGS
Historical Topographic Map Collection: GeoTIFFs of every edition of every quadrangle, free on
`prd-tnm.s3.amazonaws.com/StagedProducts/Maps/HistoricalTopo/GeoTIFF/<state>/` (list the
bucket with `?list-type=2&prefix=...`; the TNM API itself was blocked here, the bucket was not).
`tools/gen_topo.py` does the rest. What we learned:

- **Which editions help**: the 1:24,000 maps of the 1950s–80s draw every building outside
  built-up areas as a solid black shape; **photorevised** editions add new buildings in purple
  (each revision keeps the earlier purple). Read the edition note in the bottom margin: a
  "1954, photorevised 1968" print is the 1968 state. The 1990s editions draw almost no buildings
  in cities (only landmarks): useless here. The 1:62,500 and 1:125,000 maps of the 1890s are too
  coarse for buildings.
- **The pink (or purple) tint** marks built-up neighbourhoods: no houses are drawn there, only
  landmarks (schools, churches with a cross, hospitals, big halls). So a missing building means
  something only where the ground round it is untinted.
- **Revisions add but do not reliably remove**: the Shop (demolished 1968) and the Naval Armory
  (1980) are still on the 1983 map. So the maps date *first appearance* well; a demolition date
  needs a source, a later edition that does leave it off, or a later building on its ground.
- **Alignment**: resample each GeoTIFF into the spot's frame (pyproj; the 1950s–80s maps are
  polyconic on NAD27), then shift each edition (up to ±40 m) to fit the footprints of buildings
  whose years are sourced, **outside the tint** (fit 0.6–0.7 here). Residual error ~3 m.
- **A footprint counts as drawn** when ≥60% of it (shrunk 2 m) is inked *and* the inked shape does
  not spill far outside today's outlines: otherwise the ink may be a predecessor on the same
  ground (a 1954 church filled most of a 2001 office block's footprint). Ink on the ground of a
  building that sources date later is a predecessor, never the building.
- **Check the sources against the maps**: the tool prints sourced buildings that a map shows
  before their year. Here that caught a "1969" that was only the date of a photograph (the
  building is on the 1954 map), and confirmed two predecessors (Knowles under the 1996 Success
  Center, the Coliseum under McCamish Pavilion).
- **Lost buildings**: leftover solid shapes are candidates. Lettering, railway ties, dashed road
  edges and the tint's dot screen pass every automatic filter (width, boxiness, size), so **check
  every kept shape by eye** (`--debug` writes contact sheets) and list a point inside each real one
  in `keep`, naming churches and the lost buildings of the history (which then take the map's
  outline). Here: 29 of ~120 candidates were buildings.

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
  **Nor sink**: a building on a slope stands at the *top* of the ground along its walls (buried at
  most 0.6 m), and its walls go down to the lowest ground, so the downhill side shows a lower
  floor coming out of the hill, with windows, as real buildings on slopes do. Standing it on the
  lowest ground (our first try) buried the uphill side a whole storey ("the building is sunk into
  the ground"): 169 buildings here have more than 3 m of fall under them. The facade shader is
  given the real ground height along each wall (walls split every 8 m), so the dark plinth
  follows the ground and doors appear only where the ground floor meets it.
- **Not blocky**: projecting cornices with a dark underside, roof overhangs with soffits, parapets,
  rooftop plant; these shadow lines read as architecture where a plain extrusion reads as a box.
- **Measure every roof with lidar** (`tools/gen_lidar.py`). A map outline with one height is a box;
  real buildings have wings, setbacks, penthouses, pitched roofs and plant. The USGS 3D Elevation
  Program's airborne lidar is public as Entwine Point Tiles on AWS (`usgs-lidar-public`; find the
  collection whose `ept.json` bounds hold the site, here GA_Statewide_B2_2018; ~85 M points,
  400 MB for 20 km²). Grid it at 1 m, then for each outline, sampled in the building's own axes
  (so boundaries come out straight): split the roof where neighbouring cells differ by more than
  1.4 m, keep pieces over 20 m² as roof levels (each drawn as a part rising from the lowest
  level), pieces of 2–60 m² standing 0.8–7 m proud as rooftop plant, and fit gabled and hipped
  planes to tell pitched roofs. Things we learned:
  * **Check the classes on a deep tile, not the root**: the root of the point tiles is a sparse
    sample (ours held only ground, unclassified and noise, and I wrongly concluded the survey had
    no building class). The full data has buildings (6) and low, medium and high vegetation
    (3–5). Use the building class where it is, else the highest *single* return per cell (a hard
    surface; leaves give several), and under trees the lowest *last* return in a cell with no
    ground return.
  * Under a full canopy the highest returns over a small house can still be the trees: a house
    measured far taller than its storeys allow keeps the map's height (Home Park's bungalows
    came out as 15 m towers).
  * The returns are **sparse** (a hard-surface hit in about every other square metre) and steep
    or shiny roofs return little (One Atlantic Center's copper pyramid only on its north faces):
    fill gaps with a weighted mean of nearby returns, then the smoothest surface over wide gaps,
    never "nearest value" (it turns slopes into terraces).
  * Keep heights **above the building's base as the renderer stands it** (the ground along its
    walls), not as elevations: the scene's terrain is coarser than the lidar's.
  * A building **finished after the survey** shows as bare ground or a construction site: skip
    outlines whose returns are mostly near the ground, and buildings dated after the survey.
  * OpenStreetMap's 3D parts are good where they carry heights (Georgia-Pacific's steps) and
    rough where they carry only storeys: use lidar for those.
  * Find roof levels a metre in from the walls, and drop pieces with no point 1.25 m inside
    them: a neighbour's roof seen past a slightly misplaced outline otherwise becomes a 100 m
    sliver on a 16-storey building.
  * The stadium's bowl is best drawn straight from the grid: a surface over the stands with seat
    rows along its slopes (from the year of the last rebuilding), smoothed (median, then a light
    blur) or the rows wobble.
  * **Trees too**: the vegetation classes give the canopy's height; its local tops (outside
    building outlines) are the trees, each as tall as measured and as wide as the canopy stays
    above 55% of its top. Draw the biggest crowns up to a budget by device.
- **Roof colours from the latest orthophoto** (`gen_aerial.py roofs`): the median colour inside
  each outline (shrunk off the walls, leaves and deep shadow left out). A tall building leans on
  the photograph, so move the outline to where the roof is most even. Grey boxes become the real
  patchwork of white membrane, gravel, black and green roofs.
- **Facades the sources describe**: the skyline's towers are what people recognise. Take the
  material and the crown from each tower's article (pink Spanish granite and a copper pyramid
  with a gold peak; two lit crowns; glass fins; a blue dome) and draw those; leave the rest to
  the period's usual facade, with a few glass tints so the towers are not all alike.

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

## 5b. How far it is verified (Georgia Tech, November 2026)

Measured, not assumed:

- **Heights**: 5,235 of 7,125 outlines have their roofs measured by the 2018 lidar survey (the
  rest are newer than the survey, under trees where it saw no roof, or at the map's edge).
  Against it, OpenStreetMap's own heights were within 3 m for only 29% of the 188 buildings that
  had one (median error 6.9 m; "The Campanile" was tagged 200 m, it is 99 m): measure, do not
  trust a tagged height.
- **Positions**: 2,109 outlines over 300 m² that stood in 2018 were slid over the lidar's roofs
  (±4 m): the median best offset is 1.0 m (the grid's own cell), 87% within 2 m, overlap 0.88.
  Georgia Tech's own buildings: the same (median 1.0 m, 198 buildings).
- **Years**: every dated building shows where its year comes from (`Date from` on its card):
  the preservation plan (60), OpenStreetMap start dates (228), the city survey (60), Wikipedia
  (43 more, plus the towers), the history table's sources, the USGS maps (73 first seen), the
  county's photographs (2,780 first seen by), OpenStreetMap's first mapping (3,447). Those last
  are "standing by", never "built in".

Not verified (drawn from the period's usual practice): the facades of buildings no source
describes (style by era and use), window patterns, interiors, the layout of Techwood Homes and the
West Hemphill houses (schematic), the lost buildings' exact sizes.

## 6. Known gaps at Georgia Tech (to fill)

- About 1,000 buildings are undated (most of the city round about, the Greek houses, many service
  and research buildings). The 2009 and 2023 preservation plans list many more; the PDFs were not
  downloadable from the build machine. The USGS maps date only what stood outside the tint by
  1983; buildings of **1984–2008** with no source still appear only from their first OSM mapping
  (2009 or later), so the 1990s are the thinnest decade. Georgia Tech's Fact Books (which may list
  each building's year) and the county assessor's records were blocked here: try them first.
- Before 2000 the photographs say nothing: of ~6,000 buildings, ~2,700 are dated only by the
  aerial photographs and ~2,600 only by OpenStreetMap, so the 1990s and earlier are thinner than
  they were. The county assessor's *year built* for each parcel would fill it; its site refused
  connections from the build machine.
- The West Hemphill neighbourhood is schematic; the 1954 map shows its real street grid (white
  channels in the tint), which could place its houses and streets properly.
- The east stands' first year (shown from 1919), the Wardlaw Center (after 1985), Boggs (the 1970s).
- Positions and sizes of the lost buildings are approximate.
