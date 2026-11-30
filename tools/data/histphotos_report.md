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
  HTTP 400, "Use thumbnail sizes listed on https://w.wiki/GHai"), so `thumb` is whatever standard
  width the API picks for a request of 400 px.

## Batch 1: Commons categories "Georgia Institute of Technology buildings" and "History of Georgia Tech"

Crawled to depth 4: 1,867 files (76 building categories, plus Bobby Dodd Stadium, McCamish
Pavilion, the Technique newspaper scans of 1911-1926, etc.); metadata fetched for the 1,410 not
in obviously modern event categories; 427 dated before 2001 or undated were read one by one.

Kept (see MANUAL): Tech Tower 5 (1899-1934), Carnegie Building 5 (1910-1921), Lyman Hall 5
(1910-1921), A. French Building 4 (1910-1921), Savant Building 5 (about 1900-1921), Swann
Building 5 (about 1900-1913), Chapin Building 2 (1913, 1921), Alumni and Faculty House 4
(1911-1917), Coon Building 2 (1913), Knowles Dormitory 1 (1913), the Shop of 1892 1 (about 1899),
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
  `File:Neely ...`-era portraits: photographs of people, not of the building.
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
