# 3D Spots

Explorable 3D maps of the world's great places, served as a static site on GitHub Pages.

- **[Giza Pyramids](giza/)**: live
- **[Colosseum](colosseum/)**: preview, in progress
- **[Eiffel Tower](eiffel/)**: its construction, 1887–1889, animated
- **[Petra](petra/)**: the Siq, the Treasury, the Royal Tombs, the Monastery; the city around 100 CE
- **[Georgia Tech](gatech/)**: the Atlanta campus in any year from 1885 to today, building by building

No build step. Everything is plain ES modules; [three.js r170](vendor/three) and
[polygon-clipping](vendor/polygon-clipping.js) are vendored, so the site works without any CDN.

## Giza

An explorable model of the Giza plateau:

- **Real terrain** from SRTM elevation data (AWS Terrain Tiles), with the archaeology sculpted in:
  the levelled pyramid courts, the Sphinx enclosure, the causeway beds and Khufu's quarry.
- **The three pyramids, block by block.** Each course is split into individual stones with
  their own set-back, eroded edges, colour and missing blocks. The scene also has Khufu's
  chevron entrance and summit mast, Khafre's surviving casing cap, Menkaure's granite
  casing and the 1196 CE gash in its north face, plus the queens' and satellite pyramids.
- **Every known chamber and passage**: Khufu's descending passage, Subterranean Chamber,
  granite plugs, ascending passage, Grand Gallery (7 corbels), Queen's Chamber and niche,
  well shaft and grotto, antechamber with the granite leaf, King's Chamber and sarcophagus,
  the five relieving chambers, all four "air shafts", the 2023 North Face Corridor and the 2017
  Big Void; Khafre's two entrances, Belzoni's chamber and the subsidiary chamber; Menkaure's
  panelled chamber, antechamber, niche chamber and granite burial chamber.
- **Guided tour**: a narrated walkthrough of everything, about 5 minutes. It flies over the
  plateau, cuts the pyramids open, and walks you automatically through al-Ma'mun's tunnel, up
  the Grand Gallery and into the King's Chamber, then visits Khafre, Menkaure, the Sphinx,
  the temples and tombs, and ends with the monuments as built. Back / Pause / Next; touching
  the view pauses it.
- **Cutaway**: slice any pyramid north–south or east–west at any position. The cut faces,
  with their courses and joints, and the bedrock pit below are rebuilt live.
- **X-ray**: see-through stone with the passages glowing through the ground.
- **Three ways to move**: *Explore* (orbit, pan and zoom like a map; double-click or
  double-tap to fly to a spot; W A S D to pan), *Fly* (free flight over the whole site:
  W A S D, Q / E down and up, drag to look; on touch a joystick plus climb buttons; speed
  grows with height) and *Walk* (first-person, with collision, through the robbers' tunnel
  and up the Grand Gallery to the King's Chamber, or into the bedrock). Camera moves glide
  between places, rising on long trips; the Home button returns to the whole site.
- **Today / 2560 BCE**: weathered ruins and modern Giza, or polished Tura casing, complete
  temples and causeways, and the Nile in flood.
- **The real sun**: solar position for Giza on any date and time, with a physical sky,
  image-based lighting and shadows.
- **Atmosphere and weathering**: height-based haze that thickens near the ground and glows
  toward the sun, a filmic colour grade, rain streaks and drifted sand on the stone, darker
  joints and inside corners between the steps, soft contact shading around every monument,
  loose stones and rubble, date palms, the stepped Khufu quarry, and a rippling Nile flood.
- **About 50 labelled places** with short map labels that stay out of the way (a few at a
  time, never over the controls, hidden while the view moves fast), a one-line summary with
  details on demand, search and shareable links (`?place=k-king`).

### URL parameters

| Parameter | Example | Effect |
|---|---|---|
| `tour` | `?tour=1` | start the guided tour (at stop N with `?tour=N`) |
| `place` | `?place=sphinx` | open a place |
| `walk` | `?walk=k-gallery` | start walking at a place |
| `section` | `?section=khufu,x,7.29` | cutaway: pyramid, plane (`x` = N–S, `z` = E–W), offset in m |
| `era` | `?era=built` | start in 2560 BCE |
| `xray` | `?xray=1` | x-ray on |
| `t` | `?t=17.2` | local time (hours) |
| `q` | `?q=low` | quality: `low`, `medium`, `high` |
| `view` | `?view=panorama` | preset camera (`default`, `khufu`, `sphinx`, `panorama`, `hero`, `sw`, `entrance`) |

### Accuracy notes

Dimensions follow Petrie's survey and later work (Maragioglio & Rinaldi, Lehner, ScanPyramids).
Khufu's interior is the most precise. The layouts inside Khafre and Menkaure, the positions of the
smaller monuments, and the shape of the Big Void (whose true form is unknown) are approximate.

## Colosseum (preview)

The Flavian Amphitheatre in its valley between the Palatine, Caelian and Oppian hills:

- **Generated bay by bay** on a four-centred oval (the 3-4-5 construction): 188 × 156 m outside,
  86 × 54 m arena, 80 bays. Every ring is an offset of the façade, so the radial walls follow the
  curve's normals.
- **The façade**: three arcades framed by Tuscan, Ionic and Corinthian half-columns with bases,
  capitals, keystones and entablatures, the attic with pilasters, windows and the consoles for
  the awning masts, and the arch numbers carved over the ground floor (today XXIII–LIV).
- **The structure inside**: barrel-vaulted ambulatories on three storeys, the second and third
  rings, annular walls carrying each tier, 80 radial walls, a ring corridor at ground level, the
  seating as raking vaults (stepped on top, smooth below), 20 staircases rising to vomitoria
  under their lintels, the podium with its arena wall, gates, balustrade and marble facing, and
  in 90 CE the emperor's and the magistrates' boxes.
- **The hypogeum**: the service corridor, the curved lift corridor and the straight corridors
  with their doorways and cells; 28 lifts, each with guide posts, a cage, a rope over a pulley,
  a capstan on a timber deck and a trapdoor; the arena floor of sand on planks on joists;
  tunnels at both ends and a stair down from the north.
- **The games (90 CE)**: a beast hunt (a lion or a bear winched up by lift, the trapdoors opening,
  the cage gate sliding up, a venator sidestepping its charges, attendants driving it out) and a
  gladiator bout (secutor against retiarius with a referee, a thrown net, an appeal granted),
  with gladiators waiting in the cells below and up to about 25,000 spectators who rise with the
  action. Also statues in the arches, bronze shields, 240 masts and the velarium, and the
  colonnade at the top. Settings switch the games, crowd and awning off.
- **Walk inside**: through any arch, round the corridors, up the stairs and out on to the seats,
  across the podium, into the arena (90 CE) or on to today's platform, and down into the
  basement.
- **Cutaway** across or along the building with solid cut faces drawn per material (travertine
  blocks, tuff, Roman concrete, marble, timber); x-ray.
- **Today / 90 CE**: the ruin (the north side standing between Stern's and Valadier's
  buttresses, the south side down to the inner ring, the seats gone, the basement open) or the
  complete building.
- **Guided tour**: 22 stops, much of it on foot: in by arch XLIV, up a staircase to the seats,
  the games, the lifts in section, down into the hypogeum past the waiting gladiators, and the
  ruin today.

Accuracy: the overall dimensions are well established; the orientation of the long axis (set to
a bearing of 106°, `AXIS_BEARING` in `colosseum/js/data/site.js`), the storey heights, the seating
profile, the staircase layout, the hypogeum layout and the lift mechanism (after published
reconstructions), and the positions of the surrounding monuments are approximate. The fights
are stylised and nobody is hurt. The elevation tiles are too coarse for the narrow valley, so
its floor is sculpted along the streets. Still to come: the surrounding monuments and the city.

## Eiffel Tower

The tower rising on its real timeline, from the first spadeful on 26 January 1887 to the flag
on 31 March 1889 and the opening of the Exposition on 15 May:

- **8,900 members**, each with the day it was fixed: four pillars of four corner columns, every
  face braced by crossed lattice girders in bays with posts and belts; the first-floor girders,
  platform and the four 1889 restaurants; the decorative arches; the second floor; the shaft
  above it braced on every face; the intermediate landing, the central lift's guides and the
  spiral staircase; the third floor's glazed room and terrace, the campanile ribs, the lantern
  and the flagpole; the 1889 lift tracks in the pillars.
- **Drawn as riveted lattice**: each bar is an instanced box with a procedural lattice (flanges,
  crossed diagonals, rivets) whose cells keep their real size, fading to its average coverage in
  the distance. Bars grow into place and glow briefly like fresh rivets; the paint turns from the
  workshop's Venetian red to the reddish-brown coat of March 1889.
- **The site**: the foundation pits, the compressed-air caissons on the Seine side with their
  air-lock shafts, the sixteen masonry blocks; the twelve 30 m and four 45 m timber scaffolds;
  creeper cranes climbing the lift tracks, then the shaft; stockpiles that run down as the tower
  rises; the site sheds; riveting gangs at the work front.
- **Paris, 1889**: the Seine between its quays, the Pont d'Iéna, the Palais du Trocadéro of
  1878, the Exposition buildings rising on the Champ de Mars (the Galerie des Machines with its
  glazed arches, the central dome, the two palaces), the École Militaire, the gardens laid out
  round the tower's foot in 1889, and the city: perimeter blocks of stone apartment buildings
  round courtyards, with shopfronts, rows of windows, balconies, zinc mansards with dormers and
  chimney stacks, all drawn in the shader on plain boxes (`facade.js`), on three street grids.
- **The timeline**: a slim dock with play, pause, three speeds, the date slider with the
  milestones marked, the height and the stage. It plays as the page opens (no welcome screen);
  the camera rises, backs off and turns slowly round the tower until the visitor takes over, and
  play hands it back. One-tap views: Overview, Below, 1st floor, Top, Trocadéro, Aerial. Places set
  the date to the stage they are about; a 14-stop guided tour runs the clock between stages.
  Keys: P or Space to play, [ and ] to step a week. URL: `?day=315`, `?date=1888-08-14`,
  `?play=1`.

Accuracy: the milestone dates, the platform heights (57.63, 115.73, 276.13 m), the base (124.9 m),
the first- and third-floor widths, the quantities (18,038 parts, 2.5 million rivets, 7,300 t), the
scaffolds, the caissons, the lifts of 1889 and the paint follow the tower's official history and
Structurae. The leg sections, the second-floor width, the arrangement of the bracing (the real
tower has more, smaller members) and the heights between the dated milestones are estimates; the
streets and buildings round about are typical of Paris rather than its actual plan.

## Petra

The rose-red city of the Nabataeans, carved into the sandstone of the Wadi Musa (Jordan):

- **The ground** from SRTM elevation data (`tools/gen_terrain.py petra`), 6 km square round the
  Treasury, worked into sandstone at close range: rounded domes and stepped ledges on the rocky
  slopes (kept off the paths), bare rock above the valley floors, gravel and sand below.
- **Rock-cut space** (`rockcut.js`): the open spaces are voids described in plan by signed
  distance (the Siq as a winding corridor of varying width, the Treasury's plaza and niche, the
  forecourts and niches of the façades, the theatre's bowl). From them: the cliff walls (the
  outline by marching squares, extruded up to the rock above, worn by noise but never into the
  path near the ground, leaning and closing in overhead, flat where a façade is carved, with the
  water channel cut along the Siq), the floors, holes cut in the terrain over the voids (an atlas
  of the distance fields read by the ground shader, also for its shadows), and the walking floor.
- **The Siq**: about 1.2 km from the dam to the Treasury, 3 to 12 m wide and up to 80 m deep; its
  line is traced along the elevation model (a least-cost path) and its winding added, which the
  30 m data cannot see. At its end the Treasury appears in the slit.
- **The façades** (`kit.js`, `monuments.js`): columns free and engaged, Corinthian and Nabataean
  capitals, entablatures, pediments whole and broken, the tholos with its conical roof and urn,
  door frames, crow-step crowns: al-Khazneh (25.3 × 39.1 m), Ad Deir (47 × 48.3 m), the Urn Tomb
  on its vaulted terrace with the stair, the Silk, Corinthian and Palace tombs, the Obelisk Tomb
  over the Bab as-Siq Triclinium, the Street of Façades. Façades on hillsides are pushed back into
  the slope until they meet rock; the rock behind is raised as a dome where the data has blurred it.
- **Chambers**: behind every doorway a room cut into the rock (the Treasury's hall with its
  alcoves, the Urn Tomb's hall 18.7 × 20 m, the Monastery's hall with its niche), with steps up to
  high sills, all walkable.
- **The sandstone** (`rock.js`): rose-red, pink, white, ochre and maroon in warped horizontal
  bands, strongest in places such as the Siq and the Royal Tombs; triplanar rock detail.
- **Two eras**: today (the paving, re-erected columns, the walls of Qasr al-Bint, footings), and
  around 100 CE (`city.js`): the Colonnaded Street with colonnades, porticoes and shops, the
  Temenos Gate, Qasr al-Bint roofed, the Great Temple, the Nymphaeum, the pool and garden, the
  theatre's stage building, the arch over the entrance to the Siq, houses across the valley.
- **The theatre**: 45 rows in three bands round the orchestra, cut into the hillside.
- **Navigation**: one-tap views (Overview, Siq, Treasury, Royal Tombs, Monastery, Aerial), places,
  and a guided tour largely on foot: into the Siq, out of it to the Treasury and into its hall,
  up the Urn Tomb's stair, the city around 100 CE, the Monastery in the afternoon light.

Accuracy: positions from published coordinates checked against the elevation model; the
Treasury's and the Monastery's overall dimensions and the Urn Tomb's hall from published figures.
The Siq's winding, the façades' details and proportions, the chambers other than those named, and
the city of 100 CE are reconstructions, not surveys.

## Georgia Tech

The Georgia Tech campus in Atlanta in any year from the charter of 1885 to today:

- **The whole neighbourhood round it**: about 7,100 footprints over 3.9 × 5.1 km (Midtown,
  Downtown, Atlantic Station, Home Park, English Avenue), each roof **measured by USGS lidar**
  where the 2018 survey caught it (`tools/gen_lidar.py`): the real heights of its wings,
  setbacks and penthouses, pitched roofs with their eaves and ridges, and the rooftop plant where
  it stands; roofs in the colours of the county's 2022 photograph; the stadium's stands, raked
  row by row to the depths and heights the survey measured; and the skyline's towers in the materials and crowns their articles describe
  (`gatech/js/data/towers.js`). Elsewhere heights come from OpenStreetMap or Overture Maps.
- **The trees where they stand**: some 38,000 found in the same survey, each as tall and as wide
  as measured (the biggest 9,000–26,000 drawn, by device).
- **Photographs** on the cards of buildings with Wikipedia articles, with their authors and
  licences (`tools/gen_photos.py`).
- **Only confirmed dates.** The footprints, heights and building parts come from
  OpenStreetMap (`tools/gen_osm.py gatech`, written to `gatech/data/osm.json`); a history table
  (`gatech/js/data/history.js`) gives Georgia Tech's buildings, by building number or name, the
  year they were completed **and the source of that year** (Georgia Tech's Campus Historic
  Preservation Plan, `tools/gen_gtplan.py`; the City of Atlanta's survey of historic buildings,
  `tools/gen_atlsurvey.py`; and other sources one by one), their facade style and a line of
  history; Wikipedia's articles date some 80 more, mostly Downtown and Midtown (`tools/gen_wiki.py`).
  A building with no recorded year appears from the first map or photograph that shows
  it: the USGS topographic maps of 1954, 1968, 1973 and 1983 (`tools/gen_topo.py gatech`), Fulton
  County's aerial photographs of 2000–2022 (`tools/gen_aerial.py gatech`) or OpenStreetMap; its
  card says which. Walks and car parks come with the dated buildings around them. See
  [docs/campus-history-playbook.md](docs/campus-history-playbook.md) for why and how.
- **Lost buildings**: the Shop of 1888 with the twin of Tech Tower's spire (burned 1892), its
  successor (demolished 1968), Knowles Dormitory (1897–1992), the Naval Armory (1934–1980), the
  Heisman Gymnasium, the Hightower Textile Building (1949–2002, now Tech Green), the Neely Nuclear
  Research Center (1963–2000), Alexander Memorial Coliseum before its rebuilding as McCamish
  Pavilion and the back of the Crum & Forster Building (demolished 2013 for Coda), placed where the
  sources say they stood, in the outlines the USGS maps give where they show them; some twenty more
  buildings and churches that the maps show and that are gone today; and **Techwood Homes**
  (1936–1996) and **Clark Howell Homes** (1940–1941), traced building by building from their
  architects' site plans in the Historic American Buildings Survey (`tools/gen_techwood.py`,
  `tools/gen_clarkhowell.py`), with the survey's photographs of 1940–1993 on their cards.
- **Getting around**: the history tour (each stop frames the buildings its years added, part by
  part, before they go up), a scooter ride round the campus, Bobby Dodd Stadium stand by stand;
  walking directions between any two buildings or fields with turn-by-turn steps, to walk or ride;
  drag Buzz onto the map for street view. On a phone the map moves as in a maps app: one finger
  drags it, two pinch, twist and tilt. Checks in `tests/`.
- **The clock**: a dock with play, pause, three speeds, one year back or on, a year you can type, the
  milestones (charter, opening, the Shop fire, Grant Field, the TECH signs, the renaming of 1948,
  women in 1952, integration in 1961, the 1996 Olympic Village, Tech Square, Clough, Kendeda and
  Coda), the school's name and the number of campus buildings standing, and what went up or came
  down that year. Buildings rise through the year before completion (frame and floor slabs, then
  the facade), glow briefly when new and sink away when demolished. URL: `?year=1950`, `?play=1`;
  keys P / Space, [ and ].
- **Drawn in the shader** (`buildings.js`): every footprint extruded on one mesh, with windows
  fitted to each wall in whole bays (frames, sashes, mullions, stone sills and lintels, reveals,
  sky reflections, blinds, rooms lit at dusk), quoins and string courses on the old brick, American
  running-bond brick at true scale, by style (the Victorian red brick of the Hill, 1920s–40s brick,
  mid-century buff brick with ribbon windows, concrete, late-century brick, glass curtain walls,
  houses, parking decks, sheds); parapets and rooftop plant; hipped, gabled and pyramid roofs,
  membrane, green (Clough) and solar (Kendeda) roofs; soft contact shading at each building's foot.
- **Streets as geometry** (`roads.js`): asphalt with gutters, double yellow and white lines, dashed
  lanes and zebra crosswalks (after 1950), sidewalks with their joints and steps, laid on the
  terrain so they stay sharp close up; parked cars in the lots (`cars.js`); leaf-canopy trees
  (oaks, loblolly pines, small flowering trees) in `trees.js`.
- **Landmarks** (`landmarks.js`): Grant Field's stands as they were added and removed (west 1913,
  south 1925–1985, steel north stands 1958–1995, east upper deck 1962, west upper deck 1967, the
  two-deck north stands and south seats of 2003), Tech Tower's TECH signs (1918, one word across
  each face, lit at dusk), the Coliseum's ribbed dome (1956), the Kessler Campanile (1996: an
  80-ft spiralling obelisk in a fountain and tiered lawn), the Holland plant's chimney.
- **The ground** (`ground.js`): the SRTM elevation model under a land-cover map painted from the
  streets, paths, lawns, car parks and pitches; the streets are dirt until the 1920s, car parks
  are yards until the 1940s, walks spread after the war and the Downtown Connector cuts through
  in the mid-1950s. Trees from the map and planted at today's density on lawns, woods and streets,
  thinner in the early years.
- **Fly like a block game**: click to look with the mouse, W A S D, Space up, Shift down, double-tap W
  to sprint, wheel for speed; walls stop you. Walk at eye level in any year: period cars at the
  kerbs and in the lots, cast-iron globe lamps or modern lanterns, dirt streets before the 1920s,
  rooms visible behind the windows, lit at dusk.
- **Click any building** for its name, years and history; Places lists every named campus
  building by era, with the lost buildings and the neighbours. Walk among the buildings that
  stand in the year on the clock. A guided tour of 15 stops runs the clock from 1885 to today.

Accuracy: footprints, heights and streets are today's (OpenStreetMap). Construction years come
from the National Register nomination of the historic district, the 2009 campus preservation plan,
Georgia Tech Housing, the Archives, the Institute's news office and athletics department, the
Alumni Association and the Technique; each card names its source. About a thousand buildings
(mostly off campus) have no confirmed year yet and appear only today. The lost buildings' sizes
and exact positions, the east stands' first year and Techwood Homes' layout are approximate.

## Code

### Layout

```
index.html                 hub page
shared/app/                the app every spot runs on
  shell.js                 SpotApp: renderer, camera, Explore / Fly / Walk, flights, places, labels,
                           cutaway / x-ray / era switches, lighting, frame loop; a spot subclasses it
  ui.js                    toolbar, places list, info card, settings, help, compass, walk HUD
  tour.js                  guided-tour engine
shared/engine/             sky & sun, atmosphere, labels, walking (controller + walkable world),
                           flying, heightfields, materials, geometry helpers
shared/ui.css              shared UI styles
giza/index.html            the Giza page
giza/js/main.js            Giza's SpotApp subclass: config, scene build and site hooks
giza/js/data/              site layout (site.js) and places with descriptions (places.js)
giza/js/pyramid(s).js      block-level pyramid generator and assembly
giza/js/interiors/         chambers & passages (one file per pyramid) + builder
giza/js/section.js         cutaway tool
giza/js/complex.js         temples, causeways, mastabas, boat pits, city / flood plain
giza/js/sphinx*.js         Sphinx (signed distance field, meshed in a Web Worker)
giza/js/tour.js            the tour's stops
giza/data/terrain.png      processed elevation model
giza/textures/             procedural PBR textures
colosseum/js/main.js       the Colosseum's SpotApp subclass
colosseum/js/data/         plan, rings, storeys, seating, survival per bay (site.js) and places
colosseum/js/plan.js       the four-centred oval, its offsets, bays, plan <-> world
colosseum/js/amphitheatre.js  façade, rings, vaults; assembles the parts below (both eras)
colosseum/js/geom.js       developed-surface helpers: curved walls, sweeps, radial walls
colosseum/js/layout.js     annular walls, stairs, vomitoria, gates, seat and vault profiles
colosseum/js/cavea.js      the seating, its substructures, stairs and the podium
colosseum/js/hypogeum.js   the basement, the lifts and the arena floor
colosseum/js/decor.js      statues, shields, masts, velarium, colonnade, arch numbers
colosseum/js/walkspace.js  the walkable floors, from the same layout
colosseum/js/figures.js    articulated people and animals
colosseum/js/games.js      the programme of the games (scheduler and choreography)
colosseum/js/crowd.js      the spectators (instanced)
colosseum/js/section.js    clip-plane cutaway with solid cut faces
eiffel/js/main.js          the Eiffel Tower's SpotApp subclass and the camera that follows the build
eiffel/js/data/site.js     dimensions, the calendar, milestones and the height keyframes
eiffel/js/profile.js       the tower's shape: outer half-width and pillar size by height
eiffel/js/tower.js         the members, each with the day it was fixed
eiffel/js/lattice.js       instanced lattice bars with the build-time shader
eiffel/js/works.js         foundations, caissons, scaffolds, cranes, stockpiles, gangs, the flag
eiffel/js/timeline.js      the build clock and its panel
eiffel/js/terrain.js, city.js  the ground, the Seine and Paris of 1889
eiffel/js/facade.js        windows, balconies and mansards drawn in the shader on plain boxes
petra/js/main.js           Petra's SpotApp subclass: config, scene build, views, walking
petra/js/data/site.js      coordinates, the heightmap and the walking routes (traced on the DEM)
petra/js/rockcut.js        voids by signed distance -> cliff walls, floors, terrain mask, walking floors
petra/js/layout.js         where everything is carved: the Siq, plazas, niches, forecourts, chambers
petra/js/terrain.js        the ground from the heightmap, domes and ledges, rock massifs
petra/js/rock.js           sandstone and ground shaders (strata, triplanar detail, the holes)
petra/js/kit.js, monuments.js  the façade-carving kit; façades, chambers, theatre, High Place
petra/js/city.js           the built city in both eras
gatech/js/main.js          Georgia Tech's SpotApp subclass: scene, picking, walking, views
gatech/js/data/history.js  years built and demolished, by building number or name; lost buildings
gatech/js/data/site.js     the frame, the clock's range, milestones; places.js: stories and places
gatech/js/catalog.js       map footprints + history -> dated building records (parts, lost, Techwood)
gatech/js/buildings.js     all buildings on one mesh, drawn by the clock; facades by style in the shader
gatech/js/ground.js        terrain and the painted land cover (streets, paths, lawns) by year
gatech/js/landmarks.js     Grant Field's stands, the TECH signs, the Coliseum dome, the Campanile
gatech/js/roads.js         streets, walks, steps and crosswalks as geometry with their markings
gatech/js/trees.js, cars.js   leaf-card trees; parked cars
gatech/js/clock.js, tour.js   the year clock and its dock; the guided tour
docs/campus-history-playbook.md   learnings for doing another campus
colosseum/js/terrain.js    hills from the heightmap, the valley floor and streets sculpted
tools/                     generators for the terrain and textures (Python + numpy)
```

### Adding a spot

Make `<spot>/index.html` from `giza/index.html` (the markup the shared UI expects), subclass
`SpotApp` in `<spot>/js/main.js` with the spot's config and `build()`, and override the hooks
listed at the top of `shared/app/shell.js` that concern its monuments. Add the spot's
coordinates to `SITES` in `tools/gen_terrain.py` for its heightmap.

### Regenerating data

```
python3 tools/gen_terrain.py giza          # downloads SRTM tiles, writes giza/data/terrain.png
python3 tools/gen_terrain.py colosseum     # writes colosseum/data/terrain.png
python3 tools/gen_terrain.py petra         # writes petra/data/terrain.png
python3 tools/gen_terrain.py gatech        # writes gatech/data/terrain.png
python3 tools/gen_overture.py gatech       # lidar heights from Overture Maps (pyarrow), for gen_osm.py
python3 tools/gen_osm.py gatech            # downloads OpenStreetMap data, writes gatech/data/osm.json
python3 tools/gen_topo.py gatech           # USGS historical topo maps (numpy, pillow, pyproj, opencv), writes gatech/data/topo.json
python3 tools/gen_aerial.py gatech fetch    # Fulton County aerial photographs 2000-2022 (about 1 GB, cached)
python3 tools/gen_aerial.py gatech analyse  # compares each footprint across the photographs
python3 tools/gen_aerial.py gatech decide   # writes gatech/data/aerial.json
python3 tools/gen_gtplan.py                 # Georgia Tech's preservation plan -> gatech/js/data/gtplan.js
python3 tools/gen_lidar.py fetch gatech     # USGS 3DEP lidar point tiles over the site (about 400 MB, cached)
python3 tools/gen_lidar.py grid gatech      # 1 m grids of roof returns and bare ground
python3 tools/gen_lidar.py zones gatech     # each building's roof levels, pitched roofs, rooftop plant -> gatech/data/lidar.json
python3 tools/gen_lidar.py stadium gatech   # the stadium's bowl as measured (added to lidar.json)
python3 tools/gen_lidar.py canopy gatech    # 1 m grid of the tree tops (vegetation returns)
python3 tools/gen_lidar.py trees gatech     # each tree where it stands, its height and crown -> gatech/data/canopy.json
python3 tools/gen_aerial.py gatech roofs    # roof colours on the 2022 photograph -> gatech/data/roofs.json
python3 tools/gen_wiki.py gatech            # years from Wikipedia articles about the buildings -> gatech/data/wiki.json
python3 tools/gen_photos.py gatech          # photographs for the cards, with credits -> gatech/data/photos.json
python3 tools/gen_atlsurvey.py gatech       # City of Atlanta historic building survey -> gatech/data/atlsurvey.json
python3 tools/gen_textures.py gatech       # writes gatech/textures/* (brick, lawn, road, concrete, leaves)
python3 tools/gen_textures.py              # writes giza/textures/*.jpg
python3 tools/gen_textures.py colosseum    # writes colosseum/textures/*.jpg
```

Run locally with any static server, e.g. `python3 -m http.server`, then open `http://localhost:8000/`.
