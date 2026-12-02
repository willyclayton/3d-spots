# Handoff: Georgia Tech through time (1 December 2026, first-visit review and follow-ups)

Read this first in a new session; it is written so the chat that produced it can be cleared.

## Where things stand

Live at `gatech/` (on `main`). Georgia Tech's campus in any year 1885–today: about 6,000
buildings dated from sources, tours, Your Tech years, Street View, walking directions, people and
traffic by era, yearbook and archive photographs on the cards. Every choice and its reasons are in
`campus-guidebook.md`; pitfalls in 10.2, open items in 11.1, changelog in 11.2.

Earlier on 1 December (guidebook sections in brackets): Fact Book dates (4.7.3b); the Sanborn
neighbourhoods of 1899 and 1911 (4.8b); Your Tech years (6.15); the GT switch (6.16); notes on the
2000 and 2014 jumps, which are sources, not booms (6.17); weathering (5.14); street names (6.18);
the 1972 campus map dating Greek houses (4.7.10); the loading screen (6.19); the owner's feedback
pass: fixed-size year bar, quick and full tours, toolbar order, Fly without mouse capture (6.20).

## This session (latest last)

1. **People and traffic follow routes through junctions** (5.10c): route graphs of the walks and
   arterials, routes resampled into a float texture, headings turning through corners; cars no
   longer pop at every segment end. Phone heap still 199 MB.
2. **Yearbook photographs 1956–1970** (4.9d): 5 added (the Coliseum 1958 and 1964, Van Leer 1966
   and 1969, Howey's first, 1968). Captions after 1955 rarely name buildings; the fraternity
   pages draw their houses rather than photograph them.
3. **First-visit review** (6.21), desktop and iPhone 13, and fixes:
   - phone: the Places sheet closes when the visitor taps the toolbar or changes mode; the Tour
     menu opens above the year bar instead of over it;
   - the long dark "shadow" across the empty 1885 field was the stadium bowl's wall: the bowl is
     now cut only from 1913 (a patch of the natural hillside before);
   - the opening playback from 1885 says what it is doing;
   - search ignores bracketed citations ("library" no longer finds every Sanborn building), and
     the unnamed Sanborn buildings are out of the Places list;
   - the overview of today is closer and steeper (less sky and haze);
   - the source notes in plainer words, and not when the site jumps the clock itself (Your
     years, a place, a tour);
   - street names keep off the header and open sheets; "tap" wording in Street View on touch;
   - shaders compile behind the loading screen before "Ready"; "Sun's date" in More.
4. **Review follow-ups** (6.22): today's street names are not written before 1950 unless the
   1911 Sanborn sheets write them (no Tech Parkway in 1885); the labels switch says "Labels"; the
   toolbar fits every width (time of day under More below 1240 px, 2 December). The county assessor still resets the connection (tried again).

5. **Blue Prints 1971–1977** (4.9e, 2 December): the Boggs Building's first photograph (1971);
   1973 and 1975–77 are copyrighted; ΦΚΣ's card quotes the 1972 "Old House — R.I.P. 1948-1971".
   The county assessor still resets the connection (2 December).
6. **The Alumnus magazine 1940–1977** (4.9f): five photographs for the Daniel Laboratory, the
   Rich Computer Center, the Cherry Emerson Building and Skiles.
7. **Photographs from everywhere** (4.9g, owner: "as many photos as possible ... search literally
   everywhere"; "cite photos if it means you can use them"): Openverse (Flickr, Commons; 149 for
   47 buildings), the archives' photographs before 1906, the Atlanta History Center, the LoC 1909
   panorama, the Technique (Crosland, Knowles), the University System's *System Summary* (Weber's
   and Mason's renderings, 1966–67). The cards merge every source (`commons.json`,
   `openverse.json`). Wikimedia Commons refused every request from the build machine (429 for
   hours, also with the site's address as contact); `gen_commons.py` resumes from its cache.

8. **The Yearbook** (6.23): a book button on the year bar (and Y) opens the year's pictures by
   tab (News, Campus, Student life, Sports): Blue Print photographs cut out automatically
   (1908-1974), Technique front pages (1911-1977), Alumnus covers and photographs, the archives'
   photographs before 1906, the System Summary, and every dated building photograph.

## Next steps, most useful first

**For the visitor (from the review, not done yet)**

A. **Check the changes on a real phone**: the opening (1885 playback and its note), the closer
   overview, the Places sheet closing, loading time with the shader compile. The build machine's
   software WebGL is too slow to judge feel or timing.
B. **Your years and Help on phones** sit under More (the toolbar has six slots at 390 px). If
   Your years should be one tap away, it could replace Fly on phones (Fly is awkward on touch).
C. **Street names in early years**: done as a stop-gap (6.22); Tech Parkway still shows in 1950.
   The real fix is dating the streets (11.1).
D. **The toolbar between 861 and 1239 px**: done (6.22); `tests/toolbar_test.js`.

E. **The Yearbook** (guidebook 6.23 is the runbook). Paused 2 December 2026 with 2,113 pictures:
   done are the Blue Prints 1908-1953, the Technique 1911-1977, the archives, the Alumnus to early
   1946. **Still to run**: `gen_yearbook.py bp 1954-1974` (section PDFs, about 4 GB, 2 hours),
   `alumnus 1946-1977`, `usg` (the System Summary PDFs are re-downloaded in a new container).
   Each resumes from `tools/.yb-cache/items/` (gitignored: in a new container it starts over,
   skipping nothing it already committed only if its items file exists; the committed images are
   kept, so delete `gatech/img/yb/<years being redone>` first to avoid orphans). Then then `clean`, `shrink`, `merge /tmp/cat.json`,
   `stamp.py`, the tests, commit. Check each year's contact sheet by eye and list bad cut-outs in
   `tools/data/yearbook_reject.txt`. Read `tools/data/yearbook_report.md` for the empty and thin
   years. After 1977 the yearbooks and papers are copyrighted: fill 1978-today from Wikimedia
   Commons (run `gen_commons.py` where Wikimedia answers; add a `commons` stage reading its
   cache: dated photographs of events, games, campus) and Flickr through Openverse.

**History and data**

0. **The Greek houses the owner remembers from the 1980s** (17 of 37 stand in 1985). Ask the owner
   which chapters and where (a recollection is a source here, as for ΦΚΘ). The Blue Print
   fraternity sections of the 1930s–1970s give some chapter addresses (Chi Phi "its present house
   at 720 Fowler Street", 1956–57, matches the 1929 house in OpenStreetMap): match addresses to
   footprints (OSM addresses are in the raw download, `tools/.osm-cache/*.osm`).
1. **Date the 1984–1999 buildings and the undated ~1,000; shrink the 2000 and 2014 jumps.** The
   Fulton County assessor's *year built* would date most; `iaspublicaccess.fultoncountyga.gov`
   still resets the connection from the build machine (tried again 1 December). Try it first on
   any new network. USGS 1993/1999 orthophotos would move the 2000 wave earlier; many of the 2014
   wave may stand on the 2000 photograph (re-run the aerial comparison; 1.3 GB cache).
2. **The chapters' houses of 1999 that are gone**: two traced (the Delta Upsilon and Kappa Alpha
   lots, `LOST72`, 4.7.10). The rest were looked at and left (report): ZTA and ΑΓΔ need
   the 2003–2008 photographs first (the 2000 photo shows buildings that are neither the 1972
   houses nor today's); TKE's 1972 house may be part of today's. `tools/data/map1972_report.md`, "Open"; then read
   the rest of the 1972 map (Home Park, Techwood).
3. **More Sanborn sheets of 1911** (would replace the schematic West Hemphill houses). Looked
   at on 2 December: volume 1 sheets **57, 65, 66, 73, 74** cover West Hemphill (Hemphill
   Avenue, State Street, West Third to Fifth Streets, McMillan, Marietta), 56 lies south of them
   and 79–80 north (Tenth Street, Home Park); 67–72 and 75–77 are west of Marietta Street
   (Exposition Cotton Mills); 60 is east of the Connector. The IIIF images are at
   `...g3924am_g0137819110` + `1:01378_01_1911-00NN` (image number = sheet number). The
   difficulty: almost none of their streets survive under West Campus, so few crossings of
   today's streets exist. The USGS 1954 map (fitted in the frame by `gen_topo.load`) still draws
   the old grid and can supply control points, but reading crossings off it by eye disagreed
   with the sheets' spacing by 10–40 m; a better way is needed (fit the sheet's street lines to
   the 1954 map's street channels automatically, e.g. by chamfer matching).
4. **Ends for 402 Sanborn buildings** shown only through 1911 or 1954 (1928/1949 aerials at Georgia
   State, or the 1932/1950 Sanborn volumes if a scan turns up).
5. **More photographs** (4.9g). First: run `python3 tools/gen_commons.py /tmp/cat.json` from a
   network Wikimedia does not throttle (categories matched for 48 buildings, 1,431 geotagged files
   over the campus are waiting), then `gen_openverse.py` again after its daily reset (the
   photographers' full sets in `CREATORS`, the chapter houses by chapter name). Not yet identified:
   the 1936 WPA "Chemistry Building" photographs (DLG, public domain; probably Emerson's
   addition). The Electronics Research building (1965, Fact Book 79) needs a footprint.
   Earlier note: photographs were missing for about 44 campus buildings of before 1975 (Emerson, Couch,
   Howell, Harrison, the 1961 and 1969 dormitories, Crosland Tower, Weber, the Greek houses).
   The Blue Prints are read through 1977 (4.9d, 4.9e: Boggs added; 1973 and 1975–77 print a
   copyright notice, and from 1978 all are protected). The Alumnus magazine 1940–1977 is read too
   (4.9f: Daniel, Rich, Cherry Emerson, Skiles). Next place to look: the Technique, the student
   weekly (search its text by building name; issues before 1978 without a notice). The Fact Book's "Electronic Research" building (1965, last listed 2007) has a 1974
   photograph but no catalogue record: give it a footprint first (2000–2007 aerials, 1972 map).
6. **Storeys from the Sanborn sheets** need OCR; heights are by material and size now.
7. **People**: traffic does not stop at signals or behind cars; walkers pass through each other.
   The owner said people are fine for now.
8. **The Fact Book disagreements** (Bill Moore 1992 vs 1996, seven more in
   `tools/data/factbook_report.md`).
9. Smaller: the stadium's upper-deck corners end square; the Clark Howell rows by Gresham Street;
   weathering by age only (a `cleaned` year could reset it).

## How to pick up

Read `CLAUDE.md`, then the guidebook's checklist (10.1) and pitfalls (10.2). Run
`python3 tools/stamp.py gatech` before every commit; run the tests in `tests/README.md` from a
scratch folder (at least `tour_test.js main tour`, `phone_ui.js`, `perf_phone.js`). Work on the
session branch; the owner has authorized pushing to `main`.
