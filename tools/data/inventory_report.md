# Building inventory

Made by `tools/gen_inventory.py` from Georgia Tech Facilities' campus map and building list of 2025 and the
USGS lidar survey of 2018. Re-run after changing the buildings: the counts below are from the last run.

- Official list: **211** building numbers.
- Map fitted to the model on 138 buildings, median miss 2.2 m.
- Georgia Tech buildings drawn on the map: **180**: OK 169, MISSING 4, STAND-IN 7.
- Decisions: 5 official names given to unnamed buildings; 51 machine-traced outlines with no building under them in the 2018 lidar removed. 264 buildings dated after 2018 stand in the lidar: listed below, not changed (see the method).

## The official list

| No. | Name | In the model |
| --- | --- | --- |
| 002 | William Vernon Skiles Classroom Building | by number: Skiles Building (r302115, 1959) |
| 003 | L.W. Robert Alumni House | by number: Alumni and Faculty House (w42706716, 1911) |
| 006 | John M. Smith Residence Hall | by number: Smith Hall (w42706741, 1947) |
| 007 | Julius Brown Residence Hall | by number: Brown Hall (w42706740, 1925) |
| 008 | Richard Peters Park Parking Deck | by number: Peters Parking Deck (w42706659, undated) |
| 009 | Flippen D. Burge Parking Deck | by number: Burge Parking Deck (w42706715, undated) |
| 010 | Clark Howell Residence Hall | by number: Howell Hall (w42706750, 1939) |
| 011 | Nathaniel E. Harris Residence Hall | by number: Harris Hall (w42706743, 1926) |
| 012 | Marion L. Brittain Dining Hall | by number: Brittain Dining Hall (w42706747, 1928) |
| 013 | Josiah Cloudman Residence Hall | by number: Cloudman Hall (w42706752, 1931) |
| 014 | George W. Harrison Jr. Residence Hall | by number: Harrison Hall (w42706759, 1939) |
| 015 | Donigan D. Towers Residence Hall | by number: Towers Hall (w42706762, 1947) |
| 016 | William H. Glenn Residence Hall | by number: Glenn Hall (w42706760, 1947) |
| 016A | GT Connector | by name: GT Connector (w454804208) |
| 017 | Bobby Dodd Stadium at Hyundai Field | drawn as the stadium (landmarks.js: the field and its stands, stand by stand) |
| 018 | Arthur B. Edge Intercollegiate Athletic Center | at the north end of Bobby Dodd Stadium, under the stands; drawn as the north end (its year is not recorded here) |
| 020 | WREK Transmitter and Tower | by number: WREK transmitter (w42872572, undated) |
| 022 | J.L. Daniel Laboratory | by number: Daniel Laboratory (w179212361, 1942) |
| 023A | 220 Bobby Dodd Way | by number: Georgia Tech Office of Information Technology Engineering Building (w42706681, undated) |
| 024 | David M. Smith | by number: D. M. Smith Building (w42830677, 1923) |
| 025 | Lloyd W. Chapin | by number: Chapin Building (w42830641, 1910) |
| 026 | Archibald D. Holland (Heating and Cooling) | by number: Holland Building (w42706690, 1914) |
| 029A | Lyman Hall | by number: Lyman Hall (w42706703, 1906) |
| 030 | Aaron French | by number: A. French Building (w42706702, 1898) |
| 031 | Bill Moore Student Success Center | by number: Bill Moore Student Success Center (w42706711, 1996) |
| 032 | ACC Network Production Center | by number: Facilities (w179213909, undated) |
| 033 | Daniel C. O'Keefe | by number: O’Keefe Building (w42726100, 1924) |
| 033A | O'Keefe Gym | by number: O’Keefe Gymnasium (w42726177, 1939) |
| 033B | Womens Softball Locker Room | by number: Custodial Services (w42726189, undated) |
| 035 | Lettie Pate Whitehead Evans Administration | by number: Tech Tower (w42706709, 1888) |
| 036 | Andrew Carnegie | by number: Carnegie Building (w42706710, 1906) |
| 038 | Domenico P. Savant | by number: Savant Building (w42830543, 1901) |
| 039 | Janie Austell Swann | by number: Swann Building (w42830610, 1900) |
| 040 | Daniel F. Guggenheim | by number: Guggenheim Building (w42831083, 1930) |
| 041 | Engineering Science and Mechanics | by number: ESM Building (w42831050, 1938) |
| 045 | John Saylor Coon | by number: Coon Building (w42831047, 1920) |
| 047 | William C. Jr. Center Wardlaw | by name: William Jefferson White Hall (w271024069) |
| 050 | Computing (COC) | by number: College of Computing Building (w42706125, undated) |
| 051 | Thomas P. Hinman Research | by number: Rich Computer Center (r4578449, 1955) |
| 051D | Rich Computer Center | by name: Rich Computer Center (r4578449) |
| 052 | Graduate Living Center | by number: Graduate Living Center (w42795626, 1992) |
| 054 | Student Center Parking Deck | by number: Student Center Parking Deck (w43332751, undated) |
| 055 | Instructional Center | by number: Instructional Center (w42872637, undated) |
| 056 | Colonel Frank F. Groseclose | by number: Groseclose Building (w42872633, undated) |
| 057 | ISyE Main | by number: ISyE Annex (w42872634, undated) |
| 058 | Civil Engineering (Old) | by number: Old Civil Engineering Building (w42706678, 1939) |
| 059 | Stephen C. Hall | by number: Hall Building (w42706679, 1924) |
| 060A | John A. & Joyce K. Caddell Building | by number: Caddell Building (w42706130, undated) |
| 061 | 430 Tenth Street (North) | by number: GTRI North Building (w43331393, undated) |
| 061A | 430 Tenth Street (South) | by number: GTRI South Building (w43331406, undated) |
| 064 | Kurt S. Nelson (West), Carolyn & Earl Shell (North) UG Liv Ctr | by number: Nelson-Shell Hall (w42872564, 1996) |
| 065 | Jeanette & William Maulding and Jack J & Leda L Zbar Res Hall | by number: Zbar Hall (w42825900, 1996) |
| 066 | Cherry L. Emerson | by number: Cherry Emerson Building (w42706121, 1959) |
| 071 | President's House | by number: President’s House (w42796721, 1949) |
| 073 | McCamish Pavilion | by number: McCamish Pavilion (w42726641, 2012) |
| 074 | W.C. & Sarah Bradley | by number: Bradley Building (w42706705, 1951) |
| 075 | Architecture (West) | by number: Architecture West (w179220688, 1980) |
| 076 | Architecture (East) | by number: Architecture East (w42829998, 1952) |
| 077 | Judge S. Price Gilbert Memorial Library | by number: Price Gilbert Library (r3178630, 1953) |
| 081 | Joseph H. Howey | by number: Howey Physics Building (r3178624, 1967) |
| 084 | Paul Weber Space Science & Technology (SST1) | by number: Weber SST I (r3178627, 1967) |
| 085 | Blake R. Van Leer | by number: Van Leer Building (w42706132, 1961) |
| 086 | Bunger-Henry | by number: Bunger-Henry Building (w43332735, 1964) |
| 090 | Floyd Field Residence Hall | by number: Field Hall (w42706769, 1961) |
| 091 | Kenneth G. Matheson Residence Hall | by number: Matheson Hall (r3249306, 1961) |
| 093 | Major John Hanson Residence Hall | by number: Hanson Hall (w42706772, 1961) |
| 094 | Issac S. Hopkins Residence Hall | by number: Hopkins Hall (w42706770, 1961) |
| 095 | Joseph M. Pettit Microelectronics Research | by number: Pettit Microelectronics Building (w42706129, 1988) |
| 098 | Paul Weber Space Science & Technology (SST3) | by number: Weber SST III (r3178625, 1967) |
| 099 | Harry L. Baker | by number: Baker Building (w43331465, 1969) |
| 100 | Dorothy M. Crosland Tower | by number: Crosland Tower (r3178620, 1968) |
| 101 | Montgomery Knight Aerospace Engineering (SST2) | by number: Knight Building (w42831079, 1968) |
| 103 | Gilbert Hillhouse Boggs | by number: Boggs Building (w88636657, 1970) |
| 104 | John Lewis Student Center | by number: Student Center (r3178621, 1970) |
| 105 | Robert C. Commander Commons | by number: Commander Building (w178658172, 1969) |
| 106 | Herman K. Fulmer Residence Hall | by number: Fulmer Hall (w42872573, 1969) |
| 107 | Ralph A. Hefner Residence Hall | by number: Hefner Hall (w178658174, 1969) |
| 108 | Arthur H. Armstrong Residence Hall | by name: Armstrong Hall (w178658173) |
| 109 | Hugh H. Caldwell Residence Hall | by number: Armstrong Hall (w178658173, 1969) |
| 110 | Edwin H. Folk Residence Hall | by number: Folk Hall (w42825621, 1969) |
| 111 | Jesse Mason | by number: Mason Building (w179223077, 1969) |
| 115 | J. Allen Couch | by number: Couch Building (w42825797, 1935) |
| 116 | Irene & George Woodruff Residence Hall | by number: Woodruff Hall (w178717765, 1984) |
| 117 | Y. Frank Freeman Jr. Residence Hall | by number: Freeman Hall (w42872604, 1972) |
| 118 | Harold E. Montag Residence Hall | by number: Montag Hall (w42872589, 1972) |
| 119 | Louise M. Fitten Residence Hall | by number: Fitten Hall (w42872575, 1972) |
| 123 | Charles A. Smithgall Jr. Student Services | by number: Flag Building (w42831367, undated) |
| 124 | Robert Ferst Center for The Arts | by number: Ferst Center for the Arts (w43332730, 1992) |
| 125 | Southern Regional Education Board | by number: Southern Regional Education Board (w42821538, undated) |
| 126 | Fuller E. Callaway Jr. Manufacturing Research Center | by number: Manufacturing Research Center (w42872682, 1990) |
| 129 | Paper Tricentennial | by number: Paper Tricentennial Building (w43330481, undated) |
| 130 | Eighth Street Apartments | by number: Eighth Street Apartments (w42822023, 1996) |
| 131 | John Patrick Crecine Residence Hall | by number: Crecine Hall (w43330499, 1996) |
| 132 | Center Street Apartments | by name: Eighth Street Apartments (w42822023) |
| 133 | Tenth Street Chiller Plant | read off the map: Tenth Street Chiller Plant (w43330608) |
| 134 | Stein, Goldin, Hayes, Gray House - Fourth Street Houses | by number: Stein and Goldin Houses (r3249305, undated) |
| 135 | Manufacturing Related Disciplines Complex | by number: MRDC (w42872689, 1995) |
| 136 | Tech Way Building | by number: Tech Way (w43335122, undated) |
| 137 | 781 Marietta Street N.W. | by number: Coll. Liberal Arts (w43335086, undated) |
| 138 | 811 Marietta Street N.W. | by number: Printing and Copying (w43335058, undated) |
| 139 | Curran Street Parking Deck | by number: Curran Street Parking Deck (w42825663, undated) |
| 142 | Human Resources | by number: HR (w43335055, undated) |
| 144 | J. Erskine Love Jr. Manufacturing | by number: Love Manufacturing Building (w42872649, 2000) |
| 145 | Lamar Allen Sustainable Education | by number: Allen Sustainable Education Building (w42706134, undated) |
| 146 | Parker H.Petit Biotechnology | by number: Petit Biotechnology Building (w42796745, 1999) |
| 147 | Ford Environmental Sciences and Technology | by number: Ford ES&T Building (w42796800, 2003) |
| 148 | North Campus Parking Deck | by number: North Campus Parking Deck (w42796811, undated) |
| 149 | Structural Engineering & Materials Research Lab | by number: Structures Lab (w43335124, undated) |
| 151 | Ben T. Zinn Laboratory | by number: Combustion Lab (w43335117, undated) |
| 152 | Aware Home | by number: Broadband Lab (w42825522, undated) |
| 153 | Christopher W. Klaus Advanced Computing | by number: Klaus Advanced Computing Building (w42706123, 2006) |
| 155 | 505 Tenth St | by number: GT Research Co. (w42825379, undated) |
| 155B | 505 Tenth St Addition | by number: Grants & Contracts (w43330347, undated) |
| 156 | 845 Marietta Street N.W. | by number: OIT Planning (w43335091, undated) |
| 158 | Digital Fabrication Lab | by number: AWPL (w42834630, undated) |
| 159 | Food Processing Technology Research | by number: Food Processing Tech. (w43335096, undated) |
| 160 | Campus Recreation Center | by number: Campus Recreation Center (w179224195, 1996) |
| 162 | CRC Parking Deck | by number: CRC Parking Deck (w42872520, undated) |
| 163 | 645 Northside Drive | by number: Grinnell (w43212470, undated) |
| 164 | Business Services | by number: Business Services (w43335057, undated) |
| 165 | U.A. Whitaker | by number: Whitaker Building (w43332682, undated) |
| 166 | Clough Undergraduate Learning Commons | by number: Clough Commons (r3178622, 2011) |
| 167 | Molecular Science and Engineering | by number: Molecular Science and Engineering Building (w42796728, undated) |
| 168 | Russ Chandler Baseball Stadium | by number: Russ Chandler Stadium (r3156682, undated) |
| 170 | Global Learning Center | by number: Global Learning Center (r3321073, 2003) |
| 171 | Hotel Retail Space | by number: Georgia Tech Hotel (r3321072, 2003) |
| 172 | College of Business | by number: Scheller College of Business (w42706834, 2003) |
| 173 | (no name on the list) | by number: Economic Development Building (w42706863, 2003) |
| 174 | Technology Square Parking Deck | by number: Technology Square Parking Deck (r3321074, 2003) |
| 175 | Technology Square Research | by number: TSRB (w42706824, 2003) |
| 176 | Centergy One | by number: Centergy One (w42706826, undated) |
| 177 | Joseph B. Whitehead Student Health Center | by number: Stamps Health Services (w42872499, undated) |
| 180 | Family Apartments | by number: Tenth and Home (w42727160, undated) |
| 181 | Marcus Nanotechnology | by number: Marcus Nanotechnology Building (w42796835, 2009) |
| 182 | Family Apartments Parking Deck | by number: Family Parking (w42726829, undated) |
| 184 | 831 Marietta Street N.W. | by number: Hopkins (Adv. Brain Imaging) (w43335093, undated) |
| 186 | 755 Marietta Street N.W. | by name: 55 Marietta (w262879648) |
| 187 | 793 Marietta Street N.W. | by name: 55 Marietta (w262879648) |
| 190 | North Avenue Apartments South Parking Deck | by number: North Ave. S. Parking (w43891100, 1996) |
| 191 | North Avenue Apartments | by number: North Avenue Apartments (r4041025, 1996) |
| 195 | Roger A. and Helen B. Krone Engineered Biosystems | by name: Engineered Biosystems Building (w560915363) |
| 196 | Shirley Clements Mewborn Softball Stadium | by number: Women’s Softball (w42726481, undated) |
| 198 | Academy of Medicine | by number: Academy of Medicine (w42725820, 1941) |
| 199 | Carbon-Neutral Energy Solutions Laboratory | by name: Daniel Laboratory (w179212361) |
| 200 | Mary R. & John F. Brock Football Practice Facility | by number: Brock Indoor Practice Facility (w42877900, undated) |
| 201 | Challenge Course Pavilion | by name: GT Leadership Challenge Course Pavilion (w367735715) |
| 203 | Ken Byers Tennis Complex | by name: Ken Byers Tennis Complex (w42877787) |
| 204 | Dalney Street Office Building | by name: Dalney Street Office Building (w977377066) |
| 205 | Dalney Street Parking Deck | by name: Curran Street Parking Deck (w42825663) |
| 207 | Coda | by name: Coda (w714119667) |
| 209 | West Village Dining Commons | by name: West Village (w516716115) |
| 210 | Kendeda Building for Innovative Sustainable Design | by name: Allen Sustainable Education Building (w42706134) |
| 211 | Georgia Tech Police Department | by name: Georgia Tech Office of Information Technology Engineering Building (w42706681) |
| 213 | Reck Garage | by name: Reck Garage (w1280334945) |
| 215 | Cafe | by name: Hard Rock Cafe (w871428767) |
| 216 | Pavilion | by name: McCamish Pavilion (w42726641) |
| 217 | Exhibition Hall | by name: Exhibition Hall (w837935643) |
| 220 | (no name on the list) | **not found by number or name** |
| 225 | (no name on the list) | **not found by number or name** |
| 236 | 600 Means Street | read off the map: 600 Means Street (w270006398) |
| 300 | Alpha Epsilon Pi | by number: ΑΕΠ (w42706799, 1956) |
| 302 | Alpha Tau Omega | by number: ΑΤΩ (w42706611, undated) |
| 303 | Beta Theta Pi | by number: ΒΘΠ (w42706636, 1926) |
| 304 | Chi Phi | by number: ΧΦ (w42706669, 1929) |
| 306 | Kappa Alpha Theta | by name: Kappa Alpha Theta (w977375254) |
| 307 | Delta Sigma Phi | by number: ΔΣΦ (r302113, undated) |
| 308 | Delta Tau Delta | by number: ΔΤΔ (w42830020, undated) |
| 309 | Delta Upsilon | by number: ΔΥ (w42725899, undated) |
| 310 | Kappa Alpha | by number: ΚΑ (w42725860, undated) |
| 311 | Kappa Sigma | by number: ΚΣ (w42726152, undated) |
| 312 | Lambda Chi Alpha | by number: ΛΧΑ (w42706787, undated) |
| 313 | Alpha Sigma Phi | **not found by number or name** |
| 314 | Phi Delta Theta | by number: ΦΔΘ (w42706665, 1945) |
| 315 | Phi Gamma Delta | by number: ΦΓΔ (w42726143, 1962) |
| 316 | Phi Kappa Sigma | by number: ΦΚΣ (w42706781, 1972) |
| 317 | Phi Kappa Tau | by number: ΦΚΤ (w42706786, undated) |
| 318 | Phi Kappa Theta | by number: ΦΚΘ (w42706610, undated) |
| 319 | Phi Sigma Kappa | by number: ΦΣK (w60980695, undated) |
| 320 | Pi Kappa Alpha | by number: ΠΚΑ (w42830320, undated) |
| 321 | Psi Upsilon | by number: ΨΥ (w42726125, undated) |
| 322 | Alpha Xi Delta (Mewborn & Dull House) | by number: ΑΞΔ (w42726110, undated) |
| 323 | Sigma Alpha Epsilon | by number: ΣΑΕ (w42830080, undated) |
| 324 | Sigma Chi | by number: ΣΧ (w42706784, undated) |
| 325 | Sigma Nu | by number: ΣΝ (w42706662, undated) |
| 326 | Sigma Phi Epsilon | by number: ΣΦΕ (w42725913, undated) |
| 327 | Tau Kappa Epsilon | by number: TKE (w42726021, undated) |
| 328 | Theta Chi | by number: ΘΧ (w42726049, 2003) |
| 329 | Theta XI | by name: Kappa Alpha Theta (w977375254) |
| 330 | Zeta Beta Tau | by number: ZBT (w42726048, undated) |
| 331 | Alpha Chi Omega | by number: ΑΧΩ (w42706816, undated) |
| 332 | Christian Campus Fellowship N | by number: CCF (w42706778, undated) |
| 333 | Alpha Gamma Delta | by number: ΑΓΔ (w42725969, undated) |
| 334 | Alpha Delta Pi | by number: ΑΔΠ (w42706808, 1995) |
| 335 | Delta Chi | by number: ΔΧ (w42725945, 2018) |
| 336 | Pi Kappa Phi | by number: ΠΚΦ (w42706609, undated) |
| 337 | Aplha Delta Chi | by number: ΑΔΧ (w42706814, undated) |
| 338 | Zeta Tau Alpha | by number: ZTA (w42725968, undated) |
| 339 | Baptist Collegiate Ministry | **not found by number or name** |
| 341 | Catholic Center | by number: Catholic Center (w42706813, undated) |
| 343 | Lutheran Campus Ministry | by number: Grace House (w42725942, undated) |
| 344 | Wesley Foundation Methodist Center | by number: Tech Wesley (w42706791, undated) |
| 345 | Rohr Chabad House | **not found by number or name** |
| 346 | Presbyterian Student Center | by number: Westminster Christian Fellowship (WCF) (w42706800, undated) |
| 361 | Alpha Phi | **not found by number or name** |
| 362 | Phi Mu | by number: ΦΜ (w42830212, undated) |
| 720 | Paul M. Heffernan House | by number: Heffernan House (w42725962, 1946) |
| 780 | GTRI-TEP Bullet | by number: (unnamed) (w42834651, undated) |
| 785 | Technology Enterprise Park #1 | by name: Technology Enterprise Park (w42834555) |
| 790 | Centennial Research Building | by number: Centennial Research Building (w43331463, undated) |
| 791 | R. Kirk Landon Learning Center | by number: Landon Learning Center (w178722004, undated) |
| 876 | Biltmore | by name: Biltmore at Midtown Apartments (w42792929) |

## Georgia Tech buildings on the map that are not plainly in the model

STAND-IN: covered only by unnamed or machine-traced outlines. MISSING: not covered. (Bobby Dodd Stadium's
stands are drawn as stands, not as buildings: they show as MISSING here.)

- MISSING, Area 1 (pink), at x -680, z -618 (164 m2, lidar roof under 0%): 
- STAND-IN, Area 2 (cyan), at x -703, z -951 (155 m2, lidar roof under 88%): w43330604 (unnamed) 100%
- STAND-IN, Area 2 (cyan), at x -710, z -923 (252 m2, lidar roof under 92%): w43330604 (unnamed) 57%; w43330608 (unnamed) 40%
- STAND-IN, Area 2 (cyan), at x -703, z -895 (138 m2, lidar roof under 100%): w43330608 (unnamed) 100%
- STAND-IN, Area 4 (green), at x -78, z -234 (10449 m2, lidar roof under 88%): r3178622 Clough Commons 30%; r4578449 Rich Computer Center 27%; r3178630 Price Gilbert Library 15%
- STAND-IN, Area 5 (orange), at x -1152, z -134 (1416 m2, lidar roof under 99%): w270006398 (unnamed) 100%
- STAND-IN, Area 5 (orange), at x -1176, z -134 (100 m2, lidar roof under 97%): w270006398 (unnamed) 100%
- MISSING, Area 5 (orange), at x -1147, z 21 (5156 m2, lidar roof under 3%): ml-f4416f80-1840-0 (unnamed) 2%
- STAND-IN, Athletics (blue), at x 81, z -614 (125 m2, lidar roof under 99%): w43332683 (unnamed) 93%
- MISSING, Athletics (blue), at x 202, z -23 (14761 m2, lidar roof under 60%): 
- MISSING, Athletics (blue), at x 116, z 14 (4956 m2, lidar roof under 35%): 

## Removed: machine-traced outlines with no building under them in the 2018 lidar

ml-1ffb4875-68ba-0, ml-3c5cd7ec-248c-0, ml-08e8e340-987e-0, ml-998dbfad-cf9a-0, ml-10442c04-0e7d-0, ml-92a6fbb9-642c-0, ml-e3bad30d-05ef-0, ml-b7c3ccb4-3fc5-0, ml-432b660a-2c62-0, ml-dcb99e95-489a-0, ml-abd686f8-85a6-0, ml-e6b2f549-eac1-0, ml-f9dc7166-e481-0, ml-e7ecbf7f-c348-0, ml-e06bfe48-a482-0, ml-60b60c44-e2c3-0, ml-064615e8-42ae-0, ml-86c9591e-34a8-0, ml-331acad4-715b-0, ml-c7d38265-88ff-0, ml-07514e58-0c6e-0, ml-d1ef2b52-54aa-0, ml-7a95d3d7-5c57-0, ml-58c8a862-1c16-0, ml-cb0f99f2-df7b-0, ml-13cd869c-5f28-0, ml-357753cc-6783-0, ml-bceafee8-656d-0, ml-d21e06e9-809c-0, ml-b920900a-c1cf-0, ml-ecca4800-24e7-0, ml-64028c73-a40e-0, ml-e4da1875-19d0-0, ml-9d53ec61-85c2-0, ml-5e648519-1331-0, ml-fedbbb49-e34f-0, ml-8b76e705-f78f-0, ml-afcf9cd9-b559-0, ml-57d26499-7dee-0, ml-5c211bb7-cfa5-0, ml-40d032d5-aeb0-0, ml-d9853c10-ae73-0, ml-851eb0b6-d82b-0, ml-3eb9060c-9fdf-0, ml-35c395e9-c4bb-0, ml-905c6ba9-cfc6-0, ml-a0cb8122-4d1e-0, ml-02e693a6-0d0e-0, ml-50359239-9381-0, ml-75906b53-9540-0, ml-0df94d7e-41f5-0

## In the lidar but dated after 2018 (not changed)

The lidar does not date buildings: its flights may be later than the collection's year, and a building may
stand where an older structure (a parking deck) stood. Look for a source for each.

w903976952 CAU Paschal Center, w823284400, w1008037168, w1223062894, w884945602, w972827326, w903973860, w884929932, w1159456715, w1159456716, w1159456717, w951568264, w362193158, w870590098 MBC Anderson Multi-Purpose Complex, w800491506, w823284396 Furber Cottage, w884928896, w884928899, w1026024038, w886581495 Paloma West Midtown (building 2), w886581513 Paloma West Midtown (Building 1), w1390290057 Kidtown, w751387124 CRC Competative Sports Storage, w886581515, w1507992220, w973196731 Waffle House, w884947338 Extra Space Storage, w884947335 Chipotle, w884947336 Mamoun's Falafel, w884947337, w971399886, w1265891873 76 Gas Express, w1021745204, w977377066 Dalney Street Office Building, w843080100 The Art Foundry at Atlantic Commons, w1315224093 Kuchar Teaching Center, w972180821 Smith & Porter Apartments, w972180822 Smith & Porter Apartments, w1262717727, w870838411 Silver Deck, w1522330069, w1231075948 Hyatt House Atlanta/Downtown, w1361234927, w1361234928, w1361234929, w1450101404, w1450102599, w40817466, w1450102600, w1222367314, w1159456711, w1564974906, w1565668996, w1565669014, w1565669015, w1565687244, w1565687248, w884897814 T3 West Midtown, w1562430039, w1564562834 Atlantic Stacks, w1564562840, w1565687241, w1565687251, w1565687252, w55552722 APS Parking Deck, w385738283 Government Center Parking Deck, w501389325, w884917712 Sam Nunn Atlanta Federal Center, w884920955 Sam Nunn Atlanta Federal Center, w1266333959, w1270453400, w680241799 Glenn Hotel, Autograph Collection, w888271237, w888271238, w1563150575, w1563150576, w28912103 Georgia Aquarium, w40711971 Embassy Suites, w40712193 House of Kube Atlanta, w260629515, w275015700 Georgia Aquarium Parking Deck, w829396461 SpringHill Suites Atlanta Downtown, w951519945 ΑΦ, w1564562760, w1564562761, w1564562762, w1564562763, w1564562764, w1564562765, w1564562766, w1564562767, w1564562768, w1564562769, w1564562771, w1564562772, w1564562773, w1564562774, w1564562775, w1564562776, w1564562777, w1564562778, w1564562779, w1564562780, w1564562781, w1564562782, w1564562783, w1564562784, w1564562785, w1564562786, w1564562787, w1564562788, w1564562789, w1564562790, w1564562791, w1564562801, w1565687235, w265352602 Underground Atlanta Parking, w385738282, w301958709 Hurt Plaza Garage, w800773152, w800773153, w800878282 90 Central Ave SW Garage, w840362899, w42738913 Lanier Parking System, w42740643 Courtyard Atlanta Downtown, w869729006, w870569672 The Theatrical Outfit, w870569679, w871428781, w883970289, w886357420, w886357422, w886357423, w886357424, w886357425, w886357426, w536736054 260/270 Peachtree Parking, w886353810, w886340450 Centennial House Neo-Classical Lofts, w886340457, w886340461 Generation Atlanta, w1343914370 Covenant Community, Inc., w1343914371 Midtown Assistance Center, w1343914372, w1343914373, w1343914374 Recovery Resources of Atlanta, Inc., w26795287 Midcity Lofts, w60980695 ΦΣK, w792229254, w792229255, w996610148 Elevance Health Technology Center, w26795281 NCR Global Headquarters, w159826034 Chevron, w234888044, w789976017, w791412997, w791850319 Modera Midtown, w886034001, w1453493453 NCR Parking, w505414297 Northside Medical Midtown, w269637904 One Atlantic Center Parking, w505414293 Whole Foods Market, w505421515 Regions Plaza Garage, w885667868 Amli Arts Center Apartments, w884939410 Canopy by Hilton Atlanta Midtown, w884939412 Ascent Midtown, w1450754083 18th St NW Parking, w802046231, w536778622 Woodruff Volunteer Center Parking Deck, w801359973, w801359976, w841030081, w317949470, w536725716, w536725918, w261043813 International Garage, w536694968, w871408413, w871428767 Hard Rock Cafe, w871428771 Truist, w871428783, w1391653987, w1454492387, w1455301065, w886044293, w886044295 Peachtree Building, w1312347484 Charity Hamidullah & Nicole King Ahn - Artists In Residence, w1312347485, w1312347488, w1339348309, w1456384008, w234938416 Crest On Peachtree, w234938709, w234939893 Windsor Resident/Customer Parking, w886044291, w234734218, w234734225 Cornerstone Village Resident Parking, w234938413 Circa 730, w234938419 Circa 730 Building Parking, w886036489, w789975430 Alexan on 8th, w789980819 Nine15 Midtown, w789980820, w789981190, w791410021, w795480472 Hanover Midtown, w795483893, w345612514 Peachtree Walk Resident and Guest Parking, w795486799 Sixty11th, w345612512, w505414294 Atlantic House, w885304559 Hampton Inn & Suites Atlanta Midtown, w885333830 Promenade Parking Deck, w885332924, w1450431119 Boundary Parking Garage, w802210716, w780261888 Piedmont Central, w780272218 The Mix, w841048591 Big Bethel Parking, w841048595 IOOF, w208355867, w381171272, w886044299 131 Ponce Apartments, w536670473, w886041066, w1355836111, w795480473, w1090427713, w1436985562, w1436985563, w1436985564, w1436985565, w1436985568, w796360049 Vireo Piedmont Park, w886024366, w886024372 Piedmont House, w885990067 Mayfair Royal, w885660354, w897345398 Pencil Factory Lofts, w809862976, w841048597 Pal's Lounge, w817015835, w817015837, w1469760619, w1469760620, w208355963, w1284551479, w1442889877, w1442889882, w1442889883, w1443116849, r17331059 Intown Apartments & Lofts, r11199168 Tens On West, r19580468 Spectrum On Spring, r11087629 200 Edgewood, r19716076 199 Twelfth Street, w1562430037, w1500953356, w1500953357, w1456782069, w1453246986, w1456370767, w886034007, w1443116875

