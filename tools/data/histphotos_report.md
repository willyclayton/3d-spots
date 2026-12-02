# Historical photographs of Georgia Tech buildings: research log

Made by `tools/gen_histphotos.py` (the MANUAL list there is the record of what was chosen);
output `gatech/data/histphotos.json`. Work in progress is appended batch by batch below; the
summary at the end is the final state.

Relevance rule: a photograph is kept for a building only when its own title, description,
caption or categories name that building or a documented former name of it; a campus view only
when its caption or categories name the building as shown. Photographs only (no engravings,
lithographs, maps or drawings), taken or published before about 2000, with a public-domain or
free licence as the source states it. At most 5 per building, oldest first.

Former names used (from Wikipedia's *Main campus of the Georgia Institute of Technology* and
*Georgia Institute of Technology Historic District* articles and `gatech/js/data/history.js`):
Tech Tower = Academic Building (1888), Administration Building (1959), Lettie Pate Whitehead Evans
Administration Building; Carnegie Building = Carnegie Library (1907); Lyman Hall = Lyman Hall
Laboratory of Chemistry; Savant Building = Electrical (Engineering) Building (1901); Swann
Building = Janie Austell Swann Dormitory; Chapin Building = Joseph Brown Whitehead Memorial
Hospital (1911, renamed 1987); Alumni and Faculty House = (Rockefeller) YMCA Building (1911,
renamed 1979); Coon Building = New Shop Building / Mechanical Engineering Building; A. French
Building = A. French Textile School; Hall Building = Navy ROTC Building (1924); Van Leer =
New Electrical Engineering Building; Student Center = Fred B. Wenn Building; Ferst Center =
Georgia Tech Theatre for the Arts; Crecine = Hemphill Avenue Apartments; Zbar = Sixth Street
Apartments; Campus Recreation Center = Student Athletic Complex / Georgia Tech Aquatic Center;
McCamish Pavilion = Alexander Memorial Coliseum; O'Keefe Building = O'Keefe High School;
Architecture East = the Architecture Building (1952); Hinman = Engineering Research Building.

## Hosts

- Reachable: commons.wikimedia.org (heavy rate limiting: HTTP 429 with Retry-After 20-55 s even
  at one request every 3 s), en.wikipedia.org, www.loc.gov (occasional 503, retried),
  tile.loc.gov, repository.gatech.edu.
- **thumb.wikimedia.org is refused by the environment's proxy** (CONNECT 403). The Commons API now
  returns its thumbnail URLs on that host, so the JSON uses the same paths on
  upload.wikimedia.org (the long-standing Commons file host, which serves those paths).
- **upload.wikimedia.org answered HTTP 429 (Retry-After 600)** to this address for long stretches;
  see the URL check at the end for what could be verified.
- Wikimedia now serves only standard thumbnail widths (non-standard widths such as 400px give
  HTTP 400, "Use thumbnail sizes listed on https://w.wiki/GHai"), so `thumb` is the standard 500 px
  thumbnail and `src` the standard 1280 px one (or the original when narrower).

## Batch 1: Commons categories "Georgia Institute of Technology buildings" and "History of Georgia Tech"

Crawled to depth 4: 1,867 files (76 building categories, plus Bobby Dodd Stadium, McCamish
Pavilion, the Technique newspaper scans of 1911-1926, etc.); metadata fetched for the 1,410 not
in obviously modern event categories; 427 dated before 2001 or undated were read one by one.

Kept (see MANUAL): Tech Tower 5 (1899-1934), Carnegie Building 5 (1910-1921), Lyman Hall 5
(1910-1921), A. French Building 4 (1910-1921), Savant Building 5 (about 1900-1921), Swann
Building 5 (about 1900-1913), Chapin Building 2 (1913, 1921), Alumni and Faculty House 4
(1911-1917), Coon Building 2 (1913; one later removed, see "Review changes"), Knowles Dormitory 1 (1913), the Shop of 1892 1 (about 1899),
Brittain Dining Hall 2 (1934, 1945), Harris Hall 1 (1926), Hinman Research Building 1 (about
1951), Architecture East 1 (1952), Van Leer 1 (1967), Skiles 1 (1967), O'Keefe Building 1
(1967), Student Center 1 (1972), Alexander Memorial Coliseum / McCamish Pavilion 1 each (1980),
Neely Nuclear Research Center 1 (1960s), Campus Recreation Center 2 (1996).

Most are scans of the school's *Bulletin* (catalogue, July 1911-1921, via the Internet Archive),
the *Blue Print* yearbook (1908, 1910, 1934, 1967, 1972) and the *Technique* (1926), uploaded to
Commons as public domain (published before 1929, or without a copyright notice).

Over the cap of 5 (also valid, left out):
- Tech Tower: `File:Georgia Tech 1898-1899.jpg` (same description as `Tech Tower and Shop 1899.jpg`,
  probably the same photograph from another scan), `File:Georgia Tech 1900.jpg`,
  `File:Campus of the Georgia School of Technology, 1908.jpg`,
  `File:Partial view of the campus of the Georgia School of Technology, 1913.jpg` and `.png`
  (categories name Tech Tower, Savant, Swann, and in the .png Carnegie and Lyman Hall).
- Carnegie Building / Lyman Hall: `File:Partial view of the campus ... 1913.png`;
  Lyman Hall: `File:Carnegie Library and Lyman Hall, Georgia School of Technology.jpg` (Lyman Hall
  only in the background; used for the Carnegie Building).
- Savant: `File:Campus of the Georgia School of Technology, 1908.jpg`, `File:Partial view ... 1913`.

Rejected in batch 1:
- `File:Tech Tower Litho ca1892.gif` (Augustus Koch's bird's-eye lithograph of Atlanta, c.1892),
  `File:GeorgiaTechCampus1888-89.jpg` (engraving in the 1888-89 catalogue),
  `File:US-GA(1891) p189 ATLANTA, SCHOOL OF TECHNOLOGY.jpg` (King's Handbook illustration, 1891),
  `File:Georgia Tech Master Plan 1912.jpg`, `File:Bird's-eye map of Georgia Tech, 1941.png`,
  `File:Preliminary Sketch of Grant Field stadium, 1925.png`, `File:Grant Field diagram, 1923.jpg`:
  not photographs (engravings, lithographs, plans). The three early views of Tech Tower and the
  Shop are public domain and could be used as illustrations if wanted.
- `File:New Power Station and Engineering Laboratory, Georgia School of Technology, 1917.jpg`
  (Bulletin, July 1917): almost certainly the power plant of 1914 that is now the Holland
  Building, but neither its caption nor its categories name the Holland Building or a documented
  former name of it, so it is left out. Worth checking against the Campus Historic Preservation
  Plan (SMARTech) and adding to the Holland Building if confirmed.
- `File:Birds-eye view of Georgia Tech.jpg` (Technique, 12 Feb 1918) and
  `File:Georgia Tech student body, 1918.jpg`: campus views whose captions name no building.
- `File:Sigma Nu, Georgia School of Technology, 1913.jpg`: Sigma Nu house, not one of the 116
  buildings.
- `File:Ralph David Abernathy, circa 1972.png` (speech at the Student Center),
  `File:Kingston Trio, circa 1967.png`, `File:Nick Reynolds and John Stewart, circa 1967.png`,
  `File:Four Tops, 1967.png`, `File:The Temptations, 1967.png` (concerts in Alexander Memorial
  Coliseum), `File:Defense.gov News Photo 960730-G-4021I-001.jpg` (a guard at the Aquatic Center),
  and the GTRI staff portraits: photographs of people, not of the building.
- `File:Georgia Tech Aquatic Center (1996) (cropped).JPEG`: a crop of the photograph used.
- `File:Alexander Memorial Coliseum SE view.jpg`, `... SW view.jpg`, `File:Cherry Street2.jpg`,
  `File:GST CarnegieBldg.jpg`, `File:UncleHenieWay.jpg` and the panoramio uploads: undated
  (no date field; by their cameras and upload history, 2000s), so not shown as historical.
- `File:BobbyDoddStadium Oct85 S stands.jpg` (1985) and the Grant Field photographs of 1912-1949:
  the stadium is not one of the 116 buildings (Grant Field, circa 1945 is used for Brittain
  Dining Hall, which its caption names).
- `File:Neely Nuclear Research Building 2010.jpg`, `File:Former site of Neely Nuclear Research
  Center.jpg`: modern.
- `File:Georgia Tech Hinman Building.jpg` is kept, but its date ("Presumably near 1951, after the
  renovations to the building were complete") is the uploader's estimate; the year is 1951 and
  the caption says "about".

## Library of Congress (www.loc.gov)

25 searches of the Prints and Photographs catalogue (listed in SEARCHES). Only two items show
the Georgia Tech campus, and neither names a building, so neither is used:
- https://www.loc.gov/item/2007662065/ "Atlanta School of Technology, Atlanta, Ga." (Haines
  Photo Co., panoramic photograph, copyright 1909; No known restrictions on publication). Shows,
  left to right, the Swann Dormitory and Electrical Building(?), Lyman Hall(?), the Academic
  Building (Tech Tower) and the Carnegie Library(?), but the title names none of them.
- https://www.loc.gov/item/2025665202/ "Bird's eye view of campus and buildings, Georgia School of
  Technology, Atlanta, GA" (Curt Teich / Imperial Post Card Co. postcard, between 1908 and 1928;
  No known restrictions on publication). Tech Tower is plainly in the middle, but unnamed.
Both would make good campus-wide images (not tied to a building) if the site wants one.
Others found (football games of 1921-22 away from campus, a 1932 design for a class stained-glass
window, Techwood Homes HABS records, Carnegie Library of Atlanta downtown): not campus buildings
of this list. No HABS/HAER record of a Georgia Tech building was found.

## repository.gatech.edu (SMARTech)

Reachable. The Georgia Tech Archives' digitized photographs there (e.g. the exhibit "A Thousand
Wheels Are Set in Motion", handle 1853/0113, with photographs of the Academic Building, the Shop,
the Carnegie Library from 1888-1908; Tech Tower photographs of 1939-1943 such as 1853/67844;
"Georgia Tech campus (Swan Dormitory, Savant Building, Shop Building, Shop Annex, and Admin...)"
1853/03917) carry **no rights statement** in their metadata (no dc.rights) and are archival
prints, not necessarily published, so their status is unclear and none is used. The Blue Print
yearbooks 1908-1928 there (e.g. 1853/12286 for 1909, 1853/14387 for 1910) are public domain but
are PDFs; a page would have to be cut out and hosted, which this data file (image URLs only)
cannot do. Several of their pages are already on Commons (used above).

## Batch 2: Commons categories "Georgia Tech Blueprint", "School of Military Aeronautics", "ROTC", "Georgia Tech Research Institute", "Events at the Georgia Institute of Technology"

632 files. Nothing new kept beyond what batch 1 already had from these categories
(Tech Tower and Brittain Dining Hall 1934, Van Leer / Skiles / O'Keefe 1967, Student Center 1972,
Hinman and Neely from GTRI).

- Blue Print page scans: 1910 (131 pages in 5 subcategories), 1911 (132 pages), 1913 (208 pages),
  all "Public domain", uploaded from the Georgia Tech Library's scans. Their titles, descriptions
  and categories say only "A page from volume III/IV/VI of the Blueprint"; a building could be
  identified only by reading the caption printed on each page image, and upload.wikimedia.org
  was refusing this address (HTTP 429) so the pages could not be viewed. Not used. The 1910
  campus pages were already cropped into named files by the uploader (used in batch 1). A
  page-by-page reading of the 1911 and 1913 volumes (front matter, usually pages 5-30) is the
  most promising way to add early views of the Coon Building shops, the Knowles Dormitory, the
  Shop and the A. French Building.
- 1934 Blueprint: portraits (Brittain, Boggs, Bush-Brown, Floyd Field the dean, Knight, Skiles);
  `File:Grant Field, circa 1934.pdf` (the stadium is not one of the 116 buildings).
- 1967 / 1972 Blueprint: portraits, concerts and football; `File:Junior's Grill, circa 1972.png`
  (not one of the 116 buildings).
- School of Military Aeronautics (6 NARA photographs of 1918, public domain): cadets, a class,
  calisthenics, motor transport, an aeroplane engine room and a demonstration machine; no
  building named. ROTC (2): no building named.
- Georgia Tech Research Institute: `File:GTRI Solar Furnace 1979.jpg` (the Advanced Components
  Test Facility, not one of the 116), portraits, modern Centennial Research Building photographs.
- Events: 2016 hackathon photographs, Jimmy Carter's 1979 commencement (people), 2010-2011 visits.

## Review changes (built-year rule)

Rule added: a photograph dated more than a year before the building's recorded `built` year
(gt_buildings.json) is not attached, unless its caption says it shows the construction or the
building before a rebuilding, or a source says the earlier building is the same one. The
generator now prints a note for every such case. Applied to batch 1:

- Coon Building (built 1920 in gt_buildings.json): **removed**
  `File:Mechanical Engineering Building, Georgia School of Technology.jpg` (Bulletin, July 1913):
  nothing says the 1913 "Mechanical Engineering Building" is the present building; it may be the
  old Shop, which housed the mechanical engineering shops. **Kept**
  `File:New Engineering Shop Buildings, Georgia School of Technology.jpg` (1913), because two
  sources say the Coon Building's first units date from 1911-12 and that it was first called the
  New Shop Building: Wikipedia, *Main campus of the Georgia Institute of Technology*, section
  "Coon Building": "the John Saylor Coon Building was constructed in 1912 ... Originally called
  the New Shop Building, the building served as a home for shops and the mechanical engineering
  department ... The building gained its current name in 1922"; and Wikipedia, *Georgia Institute
  of Technology Historic District* (from the 1978 National Register nomination): "John Saylor Coon
  Building (five units completed between 1911–1938)". Commons also files both 1913 photographs in
  Category:John Saylor Coon Building. **The main session may prefer to drop this one too**, or to
  revisit the Coon Building's year (1912 for the first units, 1920 for the Mechanical Engineering
  front building per the 2009 Preservation Plan).
- McCamish Pavilion (built 2012): `File:Alexander Coliseum interior 1980 GA1.jpg` kept; its
  caption says it shows Alexander Memorial Coliseum before it was rebuilt as McCamish Pavilion.
- Neely Nuclear Research Center (built 1963): `File:Neely Nuclear Reactor.jpg` is dated only
  "1960s"; the earliest year of that, 1960, falls before the building was finished, so its year
  is set to **null** and the caption says "in the 1960s".
- Savant Building (built 1901): `File:Georgia Tech 1900.jpg` is dated "circa 1900" and its
  categories name the Savant (Electrical) Building; one year before `built`, so within the rule.
  If the photograph shows the Electrical Building it was taken in 1901 or later.
- All other entries are dated in or after their building's `built` year.

## Batch 3: Commons searches

99 full-text searches (first 100 hits each) and 7 title searches (all hits), listed in SEARCHES;
2,211 files not already seen. Their metadata was read through the Commons API, and some through
en.wikipedia.org's API, which answers for Commons files too. **Nothing new kept.** The hits were
portraits (1934/1967 Blue Print, Georgia Tech Alumnus 1945-1953), football and basketball games,
Internet Archive theses and books, NARA's 1917-18 School of Military Aeronautics photographs (no
building named), the 1935 "Address at Grant Field" transcript pages, HABS photographs of Techwood
Homes (not one of the 116), the Commons copy of the 1909 LOC panorama
(`File:Atlanta School of Technology, Atlanta, Ga LCCN2007662065.tif`, categories "1909 in
Atlanta; Georgia Institute of Technology", no building named), and modern photographs (2004 and
later) of the Academy of Medicine, Crum & Forster, Chi Phi, the Coda building, McCamish Pavilion,
the library and the residence halls.

Rejected from the searches, with reasons:
- `File:Dave Clark and Bill Bunting 1967.jpeg` (basketball at Alexander Memorial Coliseum, 1967,
  public domain): players, not the building.
- `File:HD.11C.056 (12460227784).jpg` (wind generator installation at Georgia Tech, about 1978):
  not one of the 116 buildings.
- `File:Colleges and Universities - Miscellaneous - Squad in bench wood working ... Georgia School
  of Technology ... NARA - 26431048.jpg` and the other NARA 1917-18 views: workshops and classes,
  no building named.
- `File:Alexander Memorial Coliseum SE view.jpg` / `SW view.jpg` (Scott Ehardt, public domain):
  undated, so not shown as historical.

## URL check

At the coordinator's request, **image files on upload.wikimedia.org were not downloaded or
HEAD-checked**; Wikimedia was answering this machine with HTTP 429 ("Too many requests ... use
thumbnail images in sizes listed on https://w.wiki/GHai"). Only one image request was made
before that instruction (`Tech_Tower_and_Shop_1899.jpg`: 200 image/jpeg). Instead, every URL was
checked against the Commons API metadata:
- every `src` is the standard 1280 px thumbnail (`/thumb/.../1280px-...`, or `page1-1280px-` for
  the two Blue Print PDFs), or the original file when the API says the original is narrower than
  1280 px;
- every `thumb` is the standard 500 px thumbnail, or the original when it is narrower than 500 px
  (the 340 px Architecture Building of 1952);
- all are on upload.wikimedia.org, without query strings (the API gives thumb.wikimedia.org, which
  this environment's proxy refuses; the paths are the same).
JSON validated with `json.load`; every key is an id in `tools/data/gt_buildings.json`; at most 5
entries a building, oldest first, no file twice for one building; no HTML in credits or captions.

## Summary

**52 photographs for 23 buildings, 1899-1996** (one, the Neely reactor, dated only "1960s", year
null). Licences as the sources state them: Public domain 47, CC BY-SA 4.0 3 (Harris Hall 1926 as
uploaded; the Coliseum 1980 interior x2), CC BY 3.0 2 (Hinman, Neely; GTRI photographs). All
from Wikimedia Commons; most are scans of the school's own publications (the *Bulletin* of July
1911-1921 via the Internet Archive, the *Blue Print* of 1908-1972, the *Technique* of 1926, the
*Georgia Tech Alumnus* of 1945-1952). The Library of Congress has no item that names a campus
building; repository.gatech.edu has many archive photographs but no rights statement.

Photographs listed under more than one building (the caption names each):
- `Academic Building and Carnegie Library ... .jpg` (1910): Tech Tower and Carnegie Building.
- `Tech Tower and Shop 1899.jpg` (about 1899): Tech Tower and the Shop (1892).
- `Georgia Tech 1900.jpg` (about 1900): Savant and Swann (its categories also name Tech Tower).
- `Swann Dormitory and Electrical Building ... .jpg` (1913): Savant and Swann.
- `Lyman Hall and A. French Building, Georgia Tech.jpg` (1917): Lyman Hall and A. French.
- `Alexander Coliseum interior 1980 GA1.jpg` (1980): Alexander Memorial Coliseum (lost) and
  McCamish Pavilion.
- `Grant Field, circa 1945.png` is under Brittain Dining Hall only; the stadium is its subject and
  the dining hall is in the background, as its caption says.

Years taken from a description rather than a date field: `Tech Tower and Shop 1899.jpg` (1899,
"circa 1899 ... published around 1899"), `Lyman Hall Laboratory of Chemistry 1913.gif` (1913,
"circa 1913"), `JO Atlanta 1996 - Piscine.jpg` (1996, "Creation Date: (1996)"). Uploader
estimates: `Georgia Tech Hinman Building.jpg` ("Presumably near 1951"). Captions say "about".

### Per building

| Building (id) | built | historical photos | years | notes |
|---|---|---|---|---|
| Tech Tower (`w42706709`) | 1888 | 5 | 1899, 1905, 1910, 1913, 1934 | Commons: Blue Print, Bulletin, Georgia Tech Library, 1905 news photograph |
| The Shop (1888) (`lost-shop1`) | 1888-1892 | 0 |  | none: only the 1888-89 catalogue engraving and the c.1892 Koch lithograph (not photographs); SMARTech 1853/04 "Tech's first two buildings (Tech Tower and the Shop), pre-1892" has no rights statement |
| The Shop (1892) (`lost-shop2`) | 1892-1968 | 1 | 1899 | Commons: Georgia Tech Library (published about 1899) |
| Knowles Dormitory (`lost-knowles`) | 1897-1992 | 1 | 1913 | Commons: Bulletin |
| A. French Building (`w42706702`) | 1898 | 4 | 1910, 1911, 1917, 1921 | Commons: Blue Print, Bulletin |
| Swann Building (`w42830610`) | 1900 | 5 | 1900, 1908, 1910, 1913 | Commons: Georgia Tech Archives, Blue Print, Bulletin |
| Savant Building (`w42830543`) | 1901 | 5 | 1900, 1910, 1911, 1913, 1921 | Commons: Georgia Tech Archives, Blue Print, Bulletin |
| Carnegie Building (`w42706710`) | 1906 | 5 | 1910, 1913, 1916, 1921 | Commons: Blue Print, Bulletin |
| Emerson Building (`w177021936`) | 1906 | 0 |  | Commons category has modern photographs only |
| Lyman Hall (`w42706703`) | 1906 | 5 | 1910, 1911, 1913, 1917, 1921 | Commons: Blue Print, Bulletin, Georgia Tech Library |
| Chapin Building (`w42830641`) | 1910 | 2 | 1913, 1921 | Commons: Bulletin |
| Alumni and Faculty House (`w42706716`) | 1911 | 4 | 1911, 1917 | Commons: Bulletin |
| Holland Building (`w42706690`) | 1914 | 0 |  | none kept: `New Power Station and Engineering Laboratory ... 1917` is probably this building but not named as it |
| Coon Building (`w42831047`) | 1920 | 1 | 1913 | Commons: Bulletin; the 1913 shop wings, kept on a cited source; the 1913 "Mechanical Engineering Building" left out (see review changes) |
| D. M. Smith Building (`w42830677`) | 1923 | 0 |  | Commons category has modern photographs only |
| Hall Building (`w42706679`) | 1924 | 0 |  | Commons category has modern photographs only |
| O’Keefe Building (`w42726100`) | 1924 | 1 | 1967 | Commons: Blue Print |
| Brown Hall (`w42706740`) | 1925 | 0 |  | none found |
| Harris Hall (`w42706743`) | 1926 | 1 | 1926 | Commons: Technique |
| ΒΘΠ (`w42706636`) | 1926 | 0 |  | none found |
| Brittain Dining Hall (`w42706747`) | 1928 | 2 | 1934, 1945 | Commons: Georgia Tech Alumnus, Blue Print |
| Crum & Forster Building (rear) (`lost-crum`) | 1928-2013 | 0 |  | none older than 2017 on Commons |
| ΧΦ (`w42706669`) | 1929 | 0 |  | Commons has a 2016 photograph only; the 1982 National Register nomination photographs are not on Commons |
| Guggenheim Building (`w42831083`) | 1930 | 0 |  | Commons category has modern photographs only |
| Cloudman Hall (`w42706752`) | 1931 | 0 |  | none found |
| Couch Building (`w42825797`) | 1935 | 0 |  | none found (Commons: modern) |
| Naval Armory (`lost-armory`) | 1935-1980 | 0 |  | none found on Commons or at the Library of Congress |
| Heisman Gymnasium (`lost-heisman`) | 1937-1995 | 0 |  | none found on Commons or at the Library of Congress |
| ESM Building (`w42831050`) | 1938 | 0 |  | none found |
| Harrison Hall (`w42706759`) | 1939 | 0 |  | none found |
| Hinman Research Building (`r4578450`) | 1939 | 1 | 1951 | Commons: Georgia Tech Research Institute |
| Howell Hall (`w42706750`) | 1939 | 0 |  | none found |
| Old Civil Engineering Building (`w42706678`) | 1939 | 0 |  | Commons category has modern photographs only |
| O’Keefe Gymnasium (`w42726177`) | 1939 | 0 |  | none found |
| Academy of Medicine (`w42725820`) | 1941 | 0 |  | Commons photographs are 2008 and later |
| Daniel Laboratory (`w179212361`) | 1942 | 0 |  | none found |
| ΦΔΘ (`w42706665`) | 1945 | 0 |  | none found |
| Heffernan House (`w42725962`) | 1946 | 0 |  | none found |
| Glenn Hall (`w42706760`) | 1947 | 0 |  | none found |
| Smith Hall (`w42706741`) | 1947 | 0 |  | none found |
| Towers Hall (`w42706762`) | 1947 | 0 |  | none found |
| Hightower Textile Building (`lost-hightower`) | 1949-2002 | 0 |  | none found (one Commons search hit, modern) |
| President’s House (`w42796721`) | 1949 | 0 |  | none found |
| Bradley Building (`w42706705`) | 1951 | 0 |  | none found |
| Architecture East (`w42829998`) | 1952 | 1 | 1952 | Commons: Georgia Tech Alumnus |
| Price Gilbert Library (`r3178630`) | 1953 | 0 |  | Commons photographs are 2007 and later (the 238 "UTC Library" images are of 2007) |
| Rich Computer Center (`r4578449`) | 1955 | 0 |  | none found |
| Alexander Memorial Coliseum (`lost-coliseum`) | 1956-2011 | 1 | 1980 | Commons: Acroterion (own slide, 1980) |
| ΑΕΠ (`w42706799`) | 1956 | 0 |  | none found |
| Cherry Emerson Building (`w42706121`) | 1959 | 0 |  | none found |
| Skiles Building (`r302115`) | 1959 | 1 | 1967 | Commons: Blue Print |
| Field Hall (`w42706769`) | 1961 | 0 |  | none found |
| Hanson Hall (`w42706772`) | 1961 | 0 |  | none found |
| Hopkins Hall (`w42706770`) | 1961 | 0 |  | none found |
| Matheson Hall (`r3249306`) | 1961 | 0 |  | none found |
| Perry Hall (`r3249307`) | 1961 | 0 |  | none found |
| Van Leer Building (`w42706132`) | 1961 | 1 | 1967 | Commons: Blue Print |
| ΦΓΔ (`w42726143`) | 1962 | 0 |  | none found |
| Neely Nuclear Research Center (`lost-neely`) | 1963-2000 | 1 | 1960s (year null) | Commons: Georgia Tech Research Institute |
| Bunger-Henry Building (`w43332735`) | 1964 | 0 |  | none found |
| Howey Physics Building (`r3178624`) | 1967 | 0 |  | none found |
| Weber SST I (`r3178627`) | 1967 | 0 |  | none found |
| Weber SST III (`r3178625`) | 1967 | 0 |  | none found |
| Crosland Tower (`r3178620`) | 1968 | 0 |  | none found |
| Knight Building (`w42831079`) | 1968 | 0 |  | none found |
| Armstrong Hall (`w178658173`) | 1969 | 0 |  | none found |
| Baker Building (`w43331465`) | 1969 | 0 |  | none found |
| Caldwell Hall (`w42825580`) | 1969 | 0 |  | none found |
| Commander Building (`w178658172`) | 1969 | 0 |  | none found |
| Folk Hall (`w42825621`) | 1969 | 0 |  | none found |
| Fulmer Hall (`w42872573`) | 1969 | 0 |  | none found |
| Hefner Hall (`w178658174`) | 1969 | 0 |  | none found |
| Mason Building (`w179223077`) | 1969 | 0 |  | none found |
| Boggs Building (`w88636657`) | 1970 | 0 |  | none found |
| Student Center (`r3178621`) | 1970 | 1 | 1972 | Commons: Blue Print |
| Fitten Hall (`w42872575`) | 1972 | 0 |  | none found |
| Freeman Hall (`w42872604`) | 1972 | 0 |  | none found |
| Montag Hall (`w42872589`) | 1972 | 0 |  | none found |
| ΦΚΣ (`w42706781`) | 1972 | 0 |  | none found |
| Architecture West (`w179220688`) | 1980 | 0 |  | none found |
| Woodruff Dining Hall (`w178717767`) | 1984 | 0 |  | none found |
| Woodruff Hall (`w178717765`) | 1984 | 0 |  | none found |
| Pettit Microelectronics Building (`w42706129`) | 1988 | 0 |  | none found |
| Manufacturing Research Center (`w42872682`) | 1990 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Ferst Center for the Arts (`w43332730`) | 1992 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Graduate Living Center (`w42795626`) | 1992 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| MRDC (`w42872689`) | 1995 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| ΑΔΠ (`w42706808`) | 1995 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Bill Moore Student Success Center (`w42706711`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Campus Recreation Center (`w179224195`) | 1996 | 2 | 1996 | Commons: U.S. Air Force aerial, CDC Public Health Image Library |
| Center St. Apts. (`w43330545`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Crecine Hall (`w43330499`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Eighth Street Apartments (`w42822023`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Maulding Hall (`w42872533`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Nelson-Shell Hall (`w42872564`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| North Ave. S. Parking (`w43891100`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| North Avenue Apartments (`w43890894`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| North Avenue Dining Hall (`r4041026`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Zbar Hall (`w42825900`) | 1996 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Petit Biotechnology Building (`w42796745`) | 1999 | 0 |  | none found |
| Love Manufacturing Building (`w42872649`) | 2000 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Barnes & Noble at Georgia Tech (`w179047236`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Economic Development Building (`w42706863`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Ford ES&T Building (`w42796800`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Georgia Tech Hotel (`r3321072`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Global Learning Center (`r3321073`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Scheller College of Business (`w42706834`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| TSRB (`w42706824`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Technology Square Parking Deck (`r3321074`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| ΘΧ (`w42726049`) | 2003 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Delta Chi house (2005) (`lost-deltachi2005`) | 2005-2017 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Klaus Advanced Computing Building (`w42706123`) | 2006 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Marcus Nanotechnology Building (`w42796835`) | 2009 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| Clough Commons (`r3178622`) | 2011 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |
| McCamish Pavilion (`w42726641`) | 2012 | 1 | 1980 | Commons: Acroterion (own slide, 1980); the Coliseum photograph (before the rebuilding) |
| ΔΧ (`w42725945`) | 2018 | 0 |  | none found (built after 1990, or only modern photographs on Commons) |

### Where the gaps could be filled (not reachable here, or rights not stated)

- **Georgia Tech Archives** (Library, Archives and Special Collections; finding-aids.library.gatech.edu,
  and the images on repository.gatech.edu): the richest source by far, including the Shop and
  Academic Building of 1888, the 1939-1943 light-tower views and the Alumni Association slide
  collection (VAC027). Their items carry no rights statement, or "All photograph copyright
  restrictions ..." for the slides; asking the Archives for permission or a rights statement
  would open most of the gaps (the 1920s-1960s buildings especially).
- **Blue Print page scans already on Commons** (1910, 1911, 1913; categories "1911 Georgia Tech
  Blueprint", "1913 Georgia Tech Blueprint"), and the full Blue Print volumes to 1928 and the
  *Bulletin* volumes to 1928 at the Internet Archive (archive.org) and HathiTrust: public domain,
  with captioned photographs of the Shop, Knowles, the Coon Building shops, the D. M. Smith
  Building (1923), Brown and Harris Halls (1925-26), the Emerson addition (1925) and Grant
  Field. Needs reading the captions on the page images (archive.org and hathitrust.org were not
  in the allowed hosts; upload.wikimedia.org was rate-limiting this machine).
- **National Archives** catalog (catalog.archives.gov; not reachable): Public Works
  Administration and WPA photographs (RG 69, RG 135) may cover the New Deal buildings: the
  Heisman Gymnasium (begun 1935), the Naval Armory, the Couch School (1935), Howell and Harrison
  Halls and the Hinman and Old Civil Engineering buildings (1939). Federal, so public domain.
- **NPS NPGallery** (npgallery.nps.gov; not reachable): the National Register nomination photographs
  of the Georgia Tech Historic District (1978) and of the Chi Phi house (1982).
- **Digital Library of Georgia** (dlg.usg.edu; not reachable): "Vanishing Georgia" (Georgia
  Archives) and postcard collections; rights vary by item.
- **Georgia State University Library digital collections** (Atlanta Journal-Constitution
  photographic archive, Lane Brothers and Tracy O'Neal collections; not reachable): many
  mid-century campus photographs, usually rights-restricted.
- **Atlanta History Center** (Kenan Research Center; not reachable): postcards and photographs;
  rights restricted.
- **Boston Public Library, Tichnor Brothers postcards** (Digital Commonwealth / Flickr; not
  reachable): mid-century linen postcards titled "Georgia School of Technology" or "Georgia
  Tech", typically "No known copyright restrictions". None are on Commons yet (Tichnor searches
  returned nothing).

## Batch 4 (1 December 2026): photographs cut from the scanned yearbooks, bulletins and catalogues

Recorded in the second section of `tools/gen_histphotos.py` (`LOCAL`, with `LOCAL_REJECTED`). Each
photograph was cut out of the page image (the printed halftone only, checked by eye), saved as
`gatech/img/hist/<source>_p<page>_<k>.jpg` (at most 1280 px wide, JPEG quality 82) with a 500 px
`_s.jpg` thumbnail. Year = publication year. Licence: published before 1929, or a U.S. government work.

### Hosts this time
- archive.org: search, metadata and `/stream/<id>/<id>_djvu.txt` (full text) answered. The
  `/download/..._djvu.txt` files redirect to a per-item host (`dn......ca.archive.org`) that the proxy
  refuses, so page-level text came from the IIIF content-search service
  (`iiif.archive.org/iiif/search/<id>?q=`, which gives the page and position of each word) and from
  reading the page images.
- iiif.archive.org: manifests, search and page images answered (redirects stay on iiif.archive.org).
- repository.gatech.edu (SMARTech): the Blue Print volumes 1908-1980 are there as PDFs with an extracted
  TEXT bitstream; downloaded the "Campus & Faculty" sections 1911-1930 and the whole 1908, 1909, 1913,
  1914, 1916 volumes and read them page by page (pdftotext per page, pages rendered with pdftoppm).
- catalog.hathitrust.org: the JSON API answered (used for rights: the Bulletin of the Georgia School of
  Technology, 1911/12-1921, University of Illinois copies, all "Full view"). **babel.hathitrust.org
  (page images, OCR, full-text search) and the catalogue search page answered with a Cloudflare challenge
  (HTTP 403, `cf-mitigated: challenge`)**; not worked around, so HathiTrust page images were not used.
- en.wikipedia.org answered with occasional 429 (waited).

### What the Internet Archive has
Searched: `title:("blue print") AND georgia`, `identifier:blueprint*geor*`, `"Georgia School of
Technology"`, creator/subject "Georgia Institute of Technology", Technique / Alumnus / catalogue
titles, postcards, the PWA books. Found: the Bulletin (July 1911-1921, 9 items, UIUC), two bound
volumes of the catalogue (1901/02-1903/04 and 1906/07-1907/08, UIUC), the Blue Print 1932, 1967, 1978,
1982 (Allen County Public Library; no rights statement in the metadata, so not used: published after
1928 and not marked public domain by the source), `blueprint0000geor` and `bwb_C0-AYN-811` (1938 Blue
Print): lending-library items (`access-restricted-item`), not used; three Newberry postcards (aerial
views and Grant Field, no building named); `publicbuildingss00unitrich` (PWA, *Public Buildings*,
1939; NOT_IN_COPYRIGHT; a U.S. government work).

### Added: 15 photographs for 10 buildings (now 67 photographs for 28 buildings)
| Building | Year | Source (page) | Printed caption |
|---|---|---|---|
| D. M. Smith Building (`w42830677`) | 1925 | Blue Print 1925, Campus & Faculty p. 9 (SMARTech 1853/14464) | "The Physics Building" (= the Carnegie Physics Building; HSR 2000, SMARTech 1853/67532; Preservation Plan 2009 "D.M. Smith (Old Physics) Building", citing this photograph) |
| Hall Building (`w42706679`) | 1927 | Blue Print 1927, Campus p. 9 (1853/15062) | "Ceramics Building" (= Old Ceramic Engineering Building, HSR title 1853/024656; Preservation Plan: Ceramic Engineering Building/Navy ROTC Armory, 1924) |
| Brown Hall (`w42706740`) | 1927 | Blue Print 1927, Campus p. 7 | "Julius Brown Dormitory" |
| Holland Building (`w42706690`) | 1916 | Bulletin July 1916, IA `bulletinofgeorgi1916geor` n20 | "The New Power Station and Engineering Laboratory" |
| Holland Building | 1920 | Blue Print 1920, Campus p. 13 (1853/14414) | "Power Plant" (page text: built after the 1914 Greater Tech campaign) |
| Heisman Gymnasium (`lost-heisman`) | 1939 | PWA *Public Buildings*, IA `publicbuildingss00unitrich` n353 (book p. 320), two photographs | "Auditorium and Gymnasium, Georgia School of Technology" (project Ga. 1112, completed January 1937; the text says the school never had a gymnasium before it) |
| Coon Building (`w42831047`) | 1920 | Blue Print 1920, Campus p. 11 | "Mechanical Building" (text: "the building now known as the Mechanical Engineering Building was begun in February, 1911"; Preservation Plan: Mechanical Engineering Building, now Coon) |
| Knowles Dormitory (`lost-knowles`) | 1908 | Blue Print 1908, p. 12 (1853/12285), detail of the campus panorama | "Knowles Dormitory" (labelled under the panorama) |
| The Shop (1892) (`lost-shop2`) | 1902 | Catalogue (Annual Announcement) 1901-02, IA `generalcatalo0104geor` n9, detail of the fold-out panorama | "Shops" |
| The Shop (1892) | 1925 | Blue Print 1925, Campus p. 12 | "Old Shop Building" |
| Chapin Building (`w42830641`) | 1925, 1927 | Blue Print 1925 p. 10; 1927 p. 10 | "Whitehead Memorial Hospital"; "The Hospital" |
| A. French Building (`w42706702`) | 1925 | Blue Print 1925, Campus p. 10 | "The Textile Building" |
| Alumni and Faculty House (`w42706716`) | 1918 | Blue Print 1918, Campus p. 15 (1853/14412) | "The John D. Rockefeller Young Men's Christian Association Building" |

Buildings that had none and now have photographs: D. M. Smith, Hall, Brown Hall, Holland, Heisman
Gymnasium. Two are details of a campus panorama whose printed labels name the building (Knowles 1908,
the Shop 1902); the whole 1908 panorama is the Commons file already used for the Swann Building.
The Heisman Gymnasium identification: the PWA caption calls it the school's "Auditorium and
Gymnasium" of 1937; `gatech/js/data/history.js` records the Heisman Gymnasium as the New Deal gymnasium
begun in 1935 (1937); and the Georgia Tech Archives photograph titled "Heisman Gymnasium"
(SMARTech 1853/015657, no rights statement, looked at only to compare, not used) shows the same Art Deco
front with the GST panels and chimney. **The main session may want to confirm this one.** The SMARTech
page links are the item handles (the PDFs are 50-170 MB); the MANUAL `note` gives the PDF and page.

### Rejected, with reasons
- Blue Print 1926 campus pages (Administration Building, Swann, Entrance to Library, Ceramics Building,
  Julius Brown Dormitory): pencil drawings (signed), not photographs.
- Blue Print 1927 "Chemistry Building" (Lyman Hall, already 5) and "Electrical and Commerce Building"
  (Savant, already 5); 1919-1921 views of Tech Tower, Carnegie, Swann, Savant, Lyman Hall: those
  buildings already have 5.
- Same photograph as one already used or chosen (`LOCAL_REJECTED`): Power Plant in the 1917 Blue Print
  (= July 1916 Bulletin) and in the 1919 Blue Print (= 1920); Mechanical Building 1919 (= 1920); the
  hospital in the 1916 Blue Print and the Bulletins of 1911/1913 (= the 1913 Commons file) and in the
  1917 Blue Print and Bulletins of 1918/1921 (= the 1921 Commons file); the Knowles Dormitory of the
  July 1911 Bulletin (= the 1913 Commons file); the YMCA of the 1916/1917 Blue Prints (probably the 1911
  Bulletin view; the building is full anyway).
- Blue Print 1914 p. 2 (labelled Swann, Electrical Building, Shops, Academic Building, Carnegie
  Library): the Shops are almost hidden by trees.
- 1916 and 1917 Blue Print "Mechanical Building", 1911-1913 Bulletin "New Shop Buildings" /
  "Mechanical Engineering Buildings": dated more than a year before the Coon Building's recorded 1920
  (the site would not show them); the 1911 "New Engineering Shop Buildings" is a drawing.
- Catalogue 1901-02 panorama, Knowles Dormitory end: cut by the page edge and a fold; the 1908 view is
  used instead.
- Blue Print 1918 "View from front of Knowles Dormitory", 1921-1922 campus views, the 1928 "Views" and
  1929 "Scenic" pages, the Bulletin "Campus looking east from Swann Dormitory": the caption names no
  building shown, or names a building only as the place the photograph was taken from.
- Blue Print 1930 "Sketches": drawings. Fraternity sections 1926-1930: no chapter-house captions
  (ΒΘΠ, ΧΦ not found).
- Blue Print 1931 and later (SMARTech, no rights statement; Internet Archive 1932/1967/1978/1982 without
  one): not public domain by these rules. (Note for the main session: 1929 and 1930 US publications are
  also public domain by now, after 95 years; they were looked at but have no captioned building
  photographs.)

### Still without photographs
Emerson Building, Old Civil Engineering, Guggenheim, Cloudman, Couch, ESM, the 1939-47 East Campus
halls, Naval Armory, Hightower, Price Gilbert Library, O'Keefe Gymnasium, the fraternity houses and
everything later, except as listed in the summary above. The Blue Prints of 1931-1965 on SMARTech show
many of them but carry no rights statement; HathiTrust (which records copyright review) could not be
reached from here.

## Batch 5 (1 December 2026): the Blue Prints after 1930

The owner decided to use the Blue Prints after 1930 (Batch 4 had left them out). Copyright
notices found in the volumes' own text (SMARTech TEXT bitstreams, OCR): 1931, 1932, 1935, 1940,
1941, 1942, 1943, 1947, 1948, 1963. Used first: volumes with none (published before 1978 without a
notice: public domain). The renewal databases were not reachable from the build machine.

Kept (in `LOCAL`; captions as printed, page numbers of the section PDFs):
1939 College p.16 "Guggenheim School of Aeronautics", p.17 "Cloudman Hall"; 1950 1 College p.20
"The Daniel Guggenheim School of Aeronautical Engineering"; 1953 Colleges and Grads p.19 "The
President's Home", p.26 "Hightower Building, School of Textile Engineering", p.27 "The Civil
Engineering Building"; 1954 Colleges and Faculty p.13 "Smith Dormitory", p.14 "Bradley Building",
"President's Home", p.15 "Glenn Dormitory", "Gymnasium" (the Heisman Gymnasium), p.17 "Naval
Armory"; 1955 School and Depts p.22 "Bradley Building", p.26 "Price Gilbert Library", "Towers
Dormitory", p.27 "the Hightower Textile Building".

Not used: 1939 "The Chemistry Building" and "Up from the Campus to the Library" (which building is
not certain); 1953 "The Research Building" (Hinman has photographs); 1954 "Price Gilbert Library"
(printed at a slant; 1955's used), "Aeronautical Engineering Building" (does not match the
Guggenheim Building of 1939 and 1950: not identified), "Mathematics Building", "Harris Gate",
"Civil Engineering Building" (at a slant), "Athletic Association Building", "Ceramic Engineering
Building", "Industrial Engineering Building", "Callaway Apartments", "Research Station", "Textile
Engineering Building" (the same photograph as 1955's Hightower); 1948 Cloudman and Harrison
Dormitory views (volume with a notice).

## Batch 7 (2 December 2026): the Blue Prints of 1971–1977

Copyright notices on the contents page: 1973, 1975, 1976, 1977 (not used). None in 1971, 1972,
1974 (text and title pages by eye). Read: Student Life, Academics and Greek sections of those three.

Kept: 1971 '4 1971 Academics.pdf' p.60 "Bogg's Laboratory of Chemistry opened in the fall of 1970"
(Boggs Building, `smartech-bp1971-academics_p60_1`).

Not used: 1974 '3 1974 Beauties & Academics.pdf' p.49, the Electronics Research building of the
Engineering Experiment Station (named on its sign; Fact Book no. 79, 1965, last listed 2007; not in
the catalogue), p.50 an unnamed EES building, p.49 the Neely reactor dome (has photographs); 1971
Academics pp.57-62 construction views; fraternity group photographs in front of houses (captions
name people only). 1972 Greeks p.49: Phi Kappa Sigma's "Old House — R.I.P. 1948-1971" (quoted
in the ΦΚΣ card's note).

## Batch 8 (2 December 2026): the Georgia Tech Alumnus, 1940–1977

111 issues with scans (SMARTech). Copyright: October 1958 prints a notice for the issue; other
hits are advertisements, reprinted supplements (1961, 1964) and OCR noise. Every issue's pages read
as contact sheets.

Kept: January-February 1944 cover "New Chemical Laboratory Building Corner Fowler and Third"
(Daniel Laboratory); July 1955 p.9 "The Rich Electronic Computer Center nears completion";
September 1956 p.20 (Rich Electronic Computer Center, name on the wall); February 1959 p.22
dedication of the Radioisotopes and Bioengineering Building at Sixth and Plum (Cherry Emerson
Building); February 1959 p.23 "Tech's new Classroom Building" (Skiles).

Not used: 1957-02 p.17 and 1964 p.33 (drawings); 1977 Student Athletic Complex (rebuilt 1996 as
the Campus Recreation Center); 1975 p.20 the YMCA (has five); 1946-47 Burge and Callaway apartments
(not in the catalogue); 1940s covers of buildings already photographed; 1960-09 p.12 (Rich's store).

## Batch 9 (2 December 2026): everywhere (guidebook 4.9g)

Kept (in `LOCAL`): SMARTech 1853/014837 (c.1888) and 1853/06102 (1888, partly retouched), the Shop
of 1888 and the Academic Building; 1853/015349 (c.1900) the French Textile Engineering Building;
Atlanta History Center athpc 13 (1890), 1664 (1895, the Shop of 1892 by elimination), 298 (1895),
1019 (1903), 1667 (1908); LoC 2007662065, Haines panorama of 1909 (Tech Tower); the Technique of
21 October 1966 p.8 (Crosland Tower, a publicity rendering) and 2 February 1968 p.6 (Crosland under
construction; Knowles); the System Summary 1966 p.60 (Space Science and Technology Center model,
tagged to both Weber buildings) and 1967 p.76 (the civil engineering building, Mason, rendering).

Not used: SMARTech 1853/03917 (1903-04, photographer J. H. McConnell named: term from his death);
the archives' photographs "circa 1905" and later; DLG "Vanishing Georgia" items (NoC-CR); the WPA
"Chemistry Building" 1936 set guan_wpa_wpaga57/58/80/96/97 (not matched to a footprint); LoC
2025665202 (a coloured drawing); the University System's annual reports 1935-1964 (text only).
Openverse and Commons rows are listed in `openverse_report.md` and `commons_report.md`.

