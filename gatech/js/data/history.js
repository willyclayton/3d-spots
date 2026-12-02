// When each building went up (and came down).
//
// y: year completed (the clock shows it from then on); yt: how to say the
// date when it is less exact than a year ("the 1970s", "begun 1935"); g:
// year demolished (gone from then on); lv: storeys; h: height (m); look:
// facade style (see buildings.js); roof: hip | gable | flat | green | solar;
// nm: name to show; note: one line of history; arch: architects; src: where
// the date comes from, when it is not one of the general sources below.
//
// A building with no y has no confirmed date: it is shown only in today's
// view, and its card says so. Never put a guessed year here: a wrong date on
// the map reads as a fact (see docs/campus-history-playbook.md).
//
// Sources: the National Register nomination of the Georgia Tech Historic
// District (1978); the Campus Historic Preservation Plan update (2009);
// Georgia Tech Housing; the Georgia Tech Archives; Georgia Tech News; the
// athletics department (ramblinwreck.com); the Alumni Association; the
// Technique; OpenStreetMap's start_date / building:year_built tags; as
// reported by web search in November 2026.

// ---------------------------------------------- by Georgia Tech building number
export const BY_NUM = {
  // the Hill: the original campus
  '35': { y: 1888, lv: 4, look: 'oldbrick', roof: 'hip', parts: true, nm: 'Tech Tower', note: 'Built as the Academic Building, the first building of the school, with the Shop beside it. Now the Lettie Pate Whitehead Evans Administration Building.', arch: 'Bruce & Morgan' },
  '30': { y: 1898, lv: 3, look: 'oldbrick', nm: 'A. French Building', note: 'Built for the A. French Textile School, which opened in 1899.' },
  '38': { y: 1901, lv: 2, look: 'oldbrick', nm: 'Savant Building', note: 'Built as the Electrical Engineering Building; named for Domenico P. Savant.' },
  '39': { y: 1901, lv: 3, look: 'oldbrick', nm: 'Swann Building', note: 'The Janie Austell Swann Dormitory, given by James Swann in memory of his wife.' },
  '29A': { y: 1906, lv: 2, look: 'oldbrick', nm: 'Lyman Hall', note: 'The Lyman Hall Laboratory of Chemistry, begun in 1905.' },
  '36': { y: 1907, lv: 2, look: 'oldbrick', roof: 'hip', nm: 'Carnegie Building', note: 'The first library, paid for by Andrew Carnegie; the library until 1953, now the President’s office.' },
  '25': { y: 1910, lv: 2, look: 'oldbrick', nm: 'Chapin Building', note: 'Built as the first campus infirmary.' },
  '74': { y: 1951, lv: 3, look: 'brick', nm: 'Bradley Building', src: 'GT Campus Historic Preservation Plan, 2009; Georgia Tech Archives' },
  '45': { y: 1920, lv: 3, look: 'oldbrick', nm: 'Coon Building', note: 'Built as the Mechanical Engineering Building, the home of the school’s first discipline.', src: 'GT Campus Historic Preservation Plan, 2009' },
  '24': { y: 1923, lv: 3, look: 'oldbrick', nm: 'D. M. Smith Building', note: 'Built in 1923; renovated for its hundredth year.' },
  '29B': { y: 1925, lv: 3, look: 'oldbrick', nm: 'Emerson Building', note: 'Added to the Lyman Hall chemistry laboratories; named for William Henry Emerson, head of chemistry.' },
  '26': { y: 1914, lv: 2, look: 'oldbrick', nm: 'Holland Building', note: 'The campus power plant, built in 1914; now the Archibald D. Holland Plant.', src: 'GT Campus Historic Preservation Plan, 2009' },
  '22; 22A': { y: 1942, lv: 2, look: 'brick', nm: 'Daniel Laboratory', src: 'GT Campus Historic Preservation Plan, 2009' },
  '23A': { lv: 2, look: 'brick' },
  '58': { y: 1938, lv: 3, look: 'brick', nm: 'Old Civil Engineering Building', note: 'The Civil Engineering Building.' },
  '59': { lv: 3, look: 'brick', nm: 'Hall Building', note: 'The Stephen C. Hall Building, designed by the architecture faculty. (The archives also describe building work here in 1938–1939 for the Naval ROTC and Ceramic Engineering.)' },
  '40': { y: 1931, lv: 3, look: 'oldbrick', nm: 'Guggenheim Building', note: 'The Daniel Guggenheim School of Aeronautics, founded with a grant of March 1930; the building was dedicated on 8 June 1931.' },
  // its year is not recorded (a 1969 photograph of it was once taken for one); the 1954 USGS map already shows it
  '41': { lv: 3, look: 'concrete', nm: 'ESM Building', note: 'The Engineering Science and Mechanics Building.' },
  '101': { y: 1968, lv: 3, look: 'buff', nm: 'Knight Building', note: 'Completed in 1968 for aerospace engineering, joined to the Guggenheim Building; named for Montgomery Knight.' },
  '31': { y: 1996, lv: 3, look: 'brick', nm: 'Bill Moore Student Success Center', note: 'Built on the site of Knowles Dormitory (1897–1992) for the 1996 Olympics; it closes the west side of the stadium.' },
  '3': { y: 1911, lv: 2, look: 'oldbrick', nm: 'Alumni and Faculty House', note: 'Built in 1911 as the YMCA, opened on 7 June 1912; now the L. W. Robert Alumni and Faculty House.', src: 'GT Campus Historic Preservation Plan, 2009' },
  // East Campus residence halls
  '7': { y: 1925, lv: 3, look: 'oldbrick', nm: 'Brown Hall', note: 'The oldest residence hall still in use.' },
  '11': { y: 1926, lv: 4, look: 'oldbrick', nm: 'Harris Hall', src: 'Technique, 2023' },
  '12': { y: 1928, lv: 3, look: 'oldbrick', roof: 'gable', nm: 'Brittain Dining Hall', arch: 'Bush-Brown & Gailey', note: 'The Collegiate Gothic dining hall of East Campus, built in 1928.', src: 'Georgia Tech News' },
  '13': { y: 1931, lv: 4, look: 'oldbrick', nm: 'Cloudman Hall', arch: 'Bush-Brown & Gailey', note: 'Designed as the dormitory for co-op students.', src: 'SAH Archipedia' },
  '10': { y: 1939, lv: 3, look: 'brick', nm: 'Howell Hall' },
  '14': { y: 1939, lv: 3, look: 'brick', nm: 'Harrison Hall' },
  '6': { y: 1947, lv: 4, look: 'brick', nm: 'Smith Hall', note: 'Built in 1947, first for athletes.' },
  '15': { y: 1947, lv: 4, look: 'brick', nm: 'Towers Hall' },
  '16': { y: 1947, lv: 4, look: 'brick', nm: 'Glenn Hall' },
  '93': { y: 1961, lv: 4, look: 'buff', nm: 'Hanson Hall' },
  '90': { y: 1961, lv: 4, look: 'buff', nm: 'Field Hall', src: 'GT Campus Historic Preservation Plan, 2009; Georgia Tech Housing' },
  '91': { y: 1961, lv: 4, look: 'buff', nm: 'Matheson Hall', src: 'GT Campus Historic Preservation Plan, 2009; Georgia Tech Housing' },
  '92': { y: 1961, lv: 4, look: 'buff', nm: 'Perry Hall', src: 'GT Campus Historic Preservation Plan, 2009; Georgia Tech Housing' },
  '94': { y: 1961, lv: 4, look: 'buff', nm: 'Hopkins Hall', src: 'GT Campus Historic Preservation Plan, 2009; Georgia Tech Housing' },
  '134': { lv: 3, look: 'brick', nm: 'Stein and Goldin Houses' },
  '9': { lv: 3, look: 'deck', nm: 'Burge Parking Deck' },
  '8': { lv: 5, look: 'deck', nm: 'Peters Parking Deck' },
  // the core: library, classrooms, student center
  '77': { y: 1953, lv: 4, look: 'buff', nm: 'Price Gilbert Library', note: 'The library from 1953; designed by Bush-Brown, Gailey & Heffernan. Renewed with Crosland Tower in 2018–2020.' },
  '100': { y: 1968, lv: 8, look: 'concrete', nm: 'Crosland Tower', note: 'The library’s Graduate Addition, completed in 1968 and named for Dorothy Crosland in 1985.' },
  '75': { lv: 3, look: 'modern', nm: 'Architecture West' },
  '76': { y: 1952, lv: 3, look: 'modern', nm: 'Architecture East', note: 'The Architecture Building of 1952, the first home of the College of Architecture.' },
  '2': { y: 1959, lv: 4, look: 'buff', nm: 'Skiles Building', note: 'Built in 1959 for the humanities and mathematics.' },
  '85': { y: 1961, lv: 4, look: 'buff', nm: 'Van Leer Building', note: 'The Electrical Engineering Building, occupied in January 1962; named for President Blake Van Leer.' },
  '86': { y: 1964, lv: 4, look: 'buff', nm: 'Bunger-Henry Building', note: 'Chemical engineering; named for Harold Bunger and Arthur V. Henry.' },
  '81': { y: 1967, lv: 4, look: 'concrete', nm: 'Howey Physics Building', src: 'GT Campus Historic Preservation Plan, 2009' },
  '84': { lv: 3, look: 'concrete', nm: 'Weber SST I' },
  '98': { lv: 3, look: 'concrete', nm: 'Weber SST III' },
  '103': { lv: 4, look: 'concrete', nm: 'Boggs Building', note: 'Built for chemistry.' },
  '111': { y: 1969, lv: 4, look: 'concrete', nm: 'Mason Building', note: 'Civil engineering; built in 1969, renovated in 2013.' },
  '104': { y: 1970, lv: 3, look: 'concrete', nm: 'Student Center', note: 'Opened in 1970, 100,000 square feet for a campus of 7,000 students; enlarged in the 1980s and 1996; renewed and named for John Lewis in 2022.' },
  '54': { lv: 4, look: 'deck', nm: 'Student Center Parking Deck' },
  '123': { lv: 3, look: 'brick', nm: 'Flag Building' },
  '124': { y: 1992, lv: 3, look: 'brick', nm: 'Ferst Center for the Arts' },
  '55': { lv: 2, look: 'concrete', nm: 'Instructional Center' },
  '56': { lv: 4, look: 'concrete', nm: 'Groseclose Building' },
  '57': { lv: 3, look: 'concrete', nm: 'ISyE Annex' },
  '145': { lv: 2, look: 'brick', nm: 'Allen Sustainable Education Building' },
  '60A': { lv: 2, look: 'modern', nm: 'Caddell Building', note: 'Built on the site of the Naval Armory of about 1952.' },
  '166': { y: 2011, lv: 5, look: 'brickglass', roof: 'green', nm: 'Clough Commons', note: 'The G. Wayne Clough Undergraduate Learning Commons, dedicated on 24 September 2011, with a green roof.' },
  // research: the 1980s and after
  '50': { lv: 3, look: 'brick', nm: 'College of Computing Building' },
  '66': { lv: 3, look: 'brick', nm: 'Cherry Emerson Building' },
  '95': { y: 1988, lv: 3, look: 'brick', nm: 'Pettit Microelectronics Building' },
  '153': { y: 2006, lv: 4, look: 'brickglass', nm: 'Klaus Advanced Computing Building', note: 'Opened on 26 October 2006; Chris Klaus gave $15 million toward it in 2000.' },
  '126': { y: 1990, lv: 3, look: 'brick', nm: 'Manufacturing Research Center' },
  '135': { y: 1995, lv: 4, look: 'brick', nm: 'MRDC', note: 'The Manufacturing Related Disciplines Complex, opened in 1995.', src: 'Woodruff School of Mechanical Engineering' },
  '144': { y: 2000, lv: 4, look: 'brick', nm: 'Love Manufacturing Building', note: 'MRDC II, completed in August 2000 and dedicated in 2001.' },
  '146': { y: 1999, lv: 4, look: 'brickglass', nm: 'Petit Biotechnology Building', note: 'Home of the Parker H. Petit Institute for Bioengineering and Bioscience; it opened in 1999.', src: 'Parker H. Petit Institute for Bioengineering and Bioscience (Wikipedia)' },
  '165': { lv: 4, look: 'brick', nm: 'Whitaker Building' },
  '147': { y: 2003, lv: 4, look: 'brick', nm: 'Ford ES&T Building', note: 'The Ford Environmental Science and Technology Building, completed in 2003.', src: 'GT School of Civil and Environmental Engineering' },
  '167': { lv: 4, look: 'brick', nm: 'Molecular Science and Engineering Building' },
  '181': { y: 2009, lv: 4, look: 'glass', nm: 'Marcus Nanotechnology Building', note: 'Opened on 24 April 2009 on the site of the Neely Nuclear Research Center (1963–2000).' },
  '148': { lv: 5, look: 'deck', nm: 'North Campus Parking Deck' },
  '61': { lv: 3, look: 'concrete', nm: 'GTRI North Building' },
  '61A': { lv: 3, look: 'concrete', nm: 'GTRI South Building' },
  '99': { lv: 4, look: 'concrete', nm: 'Baker Building' },
  '790': { lv: 4, look: 'brick', nm: 'Centennial Research Building' },
  '791': { lv: 2, look: 'brick', nm: 'Landon Learning Center' },
  '129': { lv: 5, look: 'brick', nm: 'Paper Tricentennial Building' },
  '125': { lv: 3, look: 'concrete' },
  // athletics
  '73': { y: 2012, h: 14, look: 'modern', nm: 'McCamish Pavilion', note: 'Alexander Memorial Coliseum (1956) rebuilt round its 32-rib steel dome and reopened in 2012.' },
  '73A': { lv: 3, look: 'brick' },
  '73B': { lv: 2, look: 'brick', nm: 'Zelnak Basketball Center' },
  // a practice hall: one tall space under its roof, a band of windows high up
  '200': { h: 26, lv: 1, storey: 26, look: 'shed', nm: 'Brock Indoor Practice Facility' },
  '196': { lv: 2, look: 'brick', nm: 'Mewborn Field building' },
  '160': { y: 1996, lv: 4, look: 'concrete', nm: 'Campus Recreation Center', note: 'Home of the Aquatic Center built for the swimming and diving of the 1996 Olympics.' },
  '162': { lv: 5, look: 'deck', nm: 'CRC Parking Deck' },
  '33': { lv: 3, look: 'oldbrick', nm: 'O’Keefe Building', note: 'Built as O’Keefe School and later taken over by Georgia Tech.' },
  '33A': { lv: 2, look: 'brick', nm: 'O’Keefe Gymnasium' },
  '33B': { lv: 1, look: 'brick' },
  '33C': { lv: 1, look: 'brick' },
  // West Campus
  '106': { y: 1969, lv: 3, look: 'buff', nm: 'Fulmer Hall' },
  '107': { y: 1969, lv: 4, look: 'buff', nm: 'Hefner Hall' },
  '110': { y: 1969, lv: 4, look: 'buff', nm: 'Folk Hall' },
  '105': { lv: 2, look: 'buff', nm: 'Commander Building' },
  '117': { lv: 3, look: 'buff', nm: 'Freeman Hall' },
  '118': { lv: 3, look: 'buff', nm: 'Montag Hall' },
  '119': { y: 1972, lv: 4, look: 'buff', nm: 'Fitten Hall' },
  '115': { lv: 2, look: 'oldbrick', nm: 'Couch Building', note: 'Built as Couch School; now the School of Music.' },
  '116': { y: 1984, lv: 5, look: 'brick', nm: 'Woodruff Hall' },
  '116A': { y: 1984, lv: 2, look: 'brick', nm: 'Woodruff Dining Hall' },
  '130': { y: 1996, lv: 5, look: 'brick', nm: 'Eighth Street Apartments', note: 'Built for the 1996 Olympic Village.' },
  '131': { y: 1996, lv: 5, look: 'brick', note: 'Built for the 1996 Olympic Village.' },
  '133': { lv: 4, look: 'brick' },
  '133A': { lv: 4, look: 'brick' },
  '64': { y: 1996, lv: 5, look: 'brick', nm: 'Nelson-Shell Hall', note: 'Built for the 1996 Olympic Village.' },
  '65': { y: 1996, lv: 5, look: 'brick', nm: 'Zbar Hall', note: 'Built for the 1996 Olympic Village.' },
  '65A': { y: 1996, lv: 5, look: 'brick', nm: 'Maulding Hall', note: 'Built for the 1996 Olympic Village.' },
  '139': { lv: 5, look: 'deck', nm: 'Curran Street Parking Deck' },
  '177': { lv: 3, look: 'brick', nm: 'Stamps Health Services' },
  '177J': { lv: 1, look: 'brick' },
  '20': { lv: 1, look: 'shed', nm: 'WREK transmitter' },
  '71': { y: 1949, lv: 2, look: 'house', roof: 'hip', nm: 'President’s House', note: 'Completed on Tenth Street in 1949 for President Blake Van Leer.', src: 'Georgia Tech Alumni Association' },
  '71A': { lv: 1, look: 'house', roof: 'gable' },
  '52': { y: 1992, lv: 6, look: 'brick', nm: 'Graduate Living Center' },
  '180': { lv: 5, look: 'brick', nm: 'Tenth and Home' },
  '182': { lv: 5, look: 'deck' },
  // North Avenue Research Area and service buildings
  '136': { lv: 2, look: 'shed' }, '149': { lv: 2, look: 'shed' }, '151': { lv: 2, look: 'shed' },
  '158': { lv: 2, look: 'shed' }, '159': { lv: 2, look: 'shed' }, '163': { lv: 2, look: 'shed' },
  '780': { lv: 2, look: 'shed' }, '137': { lv: 3, look: 'concrete' }, '138': { lv: 2, look: 'shed' },
  '156': { lv: 2, look: 'concrete' }, '184': { lv: 2, look: 'concrete' }, '164': { lv: 2, look: 'brick' },
  '142': { lv: 2, look: 'brick' }, '32': { lv: 1, look: 'shed' }, '67': { lv: 1, look: 'shed' },
  '67A': { lv: 1, look: 'shed' }, '83C': { lv: 1, look: 'shed' }, '161': { lv: 1, look: 'shed' },
  '152': { lv: 2, look: 'house' }, '155': { lv: 2, look: 'house' }, '155B': { lv: 2, look: 'house' },
  '168': { lv: 1, look: 'brick' }, '185': { lv: 1, look: 'shed' }, '189': { lv: 1, look: 'shed' },
  '198': { y: 1941, lv: 2, look: 'oldbrick', roof: 'hip', nm: 'Academy of Medicine', note: 'The Medical Association of Atlanta’s neoclassical hall of 1941, now Georgia Tech’s.' },
  '720': { lv: 2, look: 'house', roof: 'gable', nm: 'Heffernan House' },
  // Technology Square, across the Connector
  '170': { y: 2003, lv: 4, look: 'brickglass', nm: 'Global Learning Center' },
  '171': { y: 2003, lv: 8, look: 'brickglass', nm: 'Georgia Tech Hotel' },
  '172': { y: 2003, lv: 4, look: 'brickglass', nm: 'Scheller College of Business' },
  '172A': { y: 2003, lv: 3, look: 'brickglass', nm: 'Barnes & Noble at Georgia Tech' },
  '173': { y: 2003, lv: 4, look: 'brickglass', nm: 'Economic Development Building' },
  '174': { y: 2003, lv: 5, look: 'deck', nm: 'Technology Square Parking Deck' },
  '175': { y: 2003, lv: 5, look: 'brickglass', nm: 'TSRB' },
  '176': { lv: 14, look: 'glass', nm: 'Centergy One' },
  '190': { y: 1996, lv: 5, look: 'deck' },
  '191': { y: 1996, look: 'brick', nm: 'North Avenue Apartments', note: 'Built as part of the 1996 Olympic Village.' },
  '191A': { y: 1996, lv: 2, look: 'brick', nm: 'North Avenue Dining Hall' },
};

// Greek houses and campus ministries: the look for all; years only where a source gives one
// (the rest appear from the first map that shows them). Many chapters rebuilt their houses in
// the years before the 1996 Olympics (Georgia Tech Sorority and Fraternity Life), so a chapter's
// "since" year is the year it has had a house on that lot, not always today's building.
const GREEK = { lv: 2, look: 'house', roof: 'hip' };
for (const n of ['300', '302', '303', '304', '305', '307', '308', '309', '310', '311', '312', '314', '315', '316', '317', '318', '319', '320', '321', '322', '323', '324', '325', '326', '327', '328', '329A', '330', '331', '332', '333', '334', '335', '336', '337', '338', '341', '343', '344', '346', '362']) BY_NUM[n] = { ...GREEK };
Object.assign(BY_NUM, {
  '304': { ...GREEK, y: 1929, note: 'The Omega Chapter of Chi Phi’s house at 720 Fowler Street, built from June 1928 to the autumn of 1929 to designs by William Parsons, a 1922 graduate of the architecture school; Tudor Revival. On the National Register of Historic Places since 1982.', src: 'National Register of Historic Places (Omega Chapter of the Chi Phi Fraternity)' },
  '303': { ...GREEK, y: 1926, yt: 'a Beta house on Fowler since 1926', note: 'Beta Theta Pi built its house on Fowler Street in 1926, starting the fraternities’ move to Fowler from the Williams and Spring Street area; the chapter is at 764 Fowler Street. Whether today’s building is the 1926 house is not recorded here.', src: 'Omega Chapter of the Chi Phi Fraternity (Wikipedia, from its National Register nomination)' },
  '314': { ...GREEK, y: 1945, yt: 'the 1940s', note: 'Phi Delta Theta’s house at 734 Fowler Street. The National Register nomination of the Chi Phi house next door (1982) gives the Phi Delta Theta house to its north as built in the 1940s (shown from 1945); whether today’s building is that house is not recorded here.', src: 'National Register nomination of the Chi Phi house (1982)' },
  '315': { ...GREEK, y: 1962, yt: 'a chapter house here since 1962', note: 'Phi Gamma Delta (FIJI) at 841 Fowler Street: its house, Creighton-Vail Hall, was built here in 1962. The architects Hodges & Hicks later designed a new three-storey house of 46 beds for the chapter; its year is not recorded here.', src: 'Phi Gamma Delta graduates’ capital campaign (gtfijigrads.com)' },
  '316': { ...GREEK, y: 1972, note: 'Phi Kappa Sigma’s house at 783 Techwood Drive, built and opened in 1972; remodelled for the 1996 Olympics. The chapter’s page in the 1972 Blue Print, photographed in 1971, holds a mock funeral with a tombstone for the “Old House — R.I.P. 1948-1971”; where that house stood is not recorded here.', src: 'Phi Kappa Sigma housing corporation (gtskulls.org); the Blue Print 1972, p. 406' },
  '300': { ...GREEK, y: 1956, yt: 'a chapter house here since 1956', note: 'Alpha Epsilon Pi has had its house at 714 Techwood Drive since 1956. It was rebuilt after a fire in 1973, and in 2016 the chapter chose to rebuild again rather than renovate; the present building’s own year is not recorded here.', src: 'Atlanta Jewish Times' },
  '328': { ...GREEK, y: 2003, note: 'Theta Chi’s house on Techwood Drive, built in 2003.', src: 'Theta Chi chapter page (Georgia Tech Engage)' },
  '334': { ...GREEK, y: 1995, yt: 'begun 1995', note: 'Alpha Delta Pi (Zeta Omicron) took its first house on campus, a house of 1932, in 1980, and began this new house in 1995.', src: 'Alpha Delta Pi, Zeta Omicron chapter history' },
  '335': { ...GREEK, y: 2018, note: 'Delta Chi’s house at 176 Fifth Street, finished in 2018 in place of the chapter’s house of 2005 on the same lot. Before 2005 the chapter lived in a house of 1920 that it bought in 1997.', src: 'Georgia Tech Delta Chi (gtdeltachi.com)' },
  '318': { ...GREEK, by: 2002, note: 'Phi Kappa Theta’s house at 800 Fowler Street.', src: 'reported by someone who knew the campus: the Fowler Street fraternity houses stood before 2003' },
  '302': { ...GREEK, by: 1972, note: 'Alpha Tau Omega, the first fraternity at Georgia Tech (1888), at 205 Fourth Street. Georgia Tech’s campus map of 1972 draws this house in today’s outline, so it stood by then; the archives also hold drawings for renovating it dated February 1992.', src: 'Georgia Tech campus map of 1972 (Georgia Tech Archives, Campus Map Collection VAC355); Georgia Tech Archives (house renovation drawings, 1992)' },
});
// Houses that Georgia Tech's campus map of 1972 draws in today's outline (the map was fitted to the
// campus and each house compared by eye: same shape, same place; tools/data/map1972_report.md).
// The map draws Georgia Tech's buildings filled and everyone else's in outline. It shows the
// houses stood by 1972, not when they went up.
const MAP72 = { by: 1972, src: 'Georgia Tech campus map of 1972 (Georgia Tech Archives, Campus Map Collection VAC355)' };
for (const [n, who] of [['308', 'Delta Tau Delta'], ['307', 'Delta Sigma Phi'], ['311', 'Kappa Sigma'], ['312', 'Lambda Chi Alpha'], ['323', 'Sigma Alpha Epsilon'], ['326', 'Sigma Phi Epsilon'], ['317', 'Phi Kappa Tau'], ['321', 'Psi Upsilon']]) {
  BY_NUM[n] = { ...GREEK, ...MAP72, note: `${who}’s house. Georgia Tech’s campus map of 1972 draws it in today’s outline, so it stood by then; when it went up is not recorded here.` };
}
// on the county's aerial photograph of 2000 in today's outline (compared by eye; the photograph
// comparison of gen_aerial.py had left them undated)
for (const [n, who] of [['331', 'Alpha Chi Omega'], ['329A', 'Theta Xi']]) {
  BY_NUM[n] = { ...GREEK, by: 2000, src: 'Fulton County aerial photograph of 2000 (compared by eye)', note: `${who}’s house. It is on Fulton County’s aerial photograph of 2000, the earliest the county has, in today’s outline, so it stood by then; when it went up is not recorded here.` };
}

// ---------------------------------------- by name (buildings without a number)
export const BY_NAME = {
  'Caldwell Residence Hall': { y: 1969, lv: 4, look: 'buff', nm: 'Caldwell Hall' },
  'Armstrong Residence Hall': { y: 1969, lv: 3, look: 'buff', nm: 'Armstrong Hall' },
  'Center Street Apartments': { y: 1996, lv: 5, look: 'brick' },
  'John Patrick Crecine Apartments': { y: 1996, lv: 5, look: 'brick', nm: 'Crecine Hall' },
  'Kendeda Building for Innovative Sustainable Design': { y: 2019, lv: 2, look: 'modern', roof: 'solar', nm: 'Kendeda Building', note: 'Dedicated on 24 October 2019; designed by Lord Aeck Sargent with The Miller Hull Partnership to make more energy and collect more water than it uses. Certified a Living Building in 2021.' },
  'Rodger A. and Helen B. Krone Engineered Biosystems Building': { y: 2015, lv: 5, look: 'brickglass', nm: 'Engineered Biosystems Building', note: 'Opened in 2015 and dedicated on 11 September.' },
  'West Village Dining Commons': { look: 'modern', nm: 'West Village' },
  'Exhibition Hall': { lv: 2, look: 'modern' },
  'The Pavilion': { lv: 1, look: 'modern' },
  "Jimmy John's": { lv: 1, look: 'modern' },
  "Dunkin'": { lv: 1, look: 'modern' },
  'Dalney Street Office Building': { lv: 4, look: 'modern' },
  'Dalney Street Parking Deck': { lv: 6, look: 'deck' },
  'Georgia Tech Police': { lv: 2, look: 'modern', note: 'The Campus Safety Building at Tenth and Hemphill, on the site of a former church demolished in 2017.' },
  'Carbon Neutral Energy Solutions Lab': { lv: 2, look: 'modern' },
  'Science Square Labs': { lv: 7, look: 'glass' },
  'The Grace Residences': { lv: 8, look: 'modern' },
  "Veteran's Resource Center": { lv: 1, look: 'house' },
  'Environmental Science, Health, and Safety': { lv: 2, look: 'shed' },
  'Capital Assets Accounting Staging': { lv: 1, look: 'shed' },
  'Ken Byers Tennis Complex': { h: 12, look: 'shed' },
  'Wardlaw Center': { y: 1988, lv: 4, look: 'brick', nm: 'Wardlaw Center', note: 'Finished in 1988 at the south end of the stadium, where the south stands stood until 1985.', src: 'History of the Georgia Institute of Technology (Wikipedia)' },
  'Hayes and Gray Houses': { lv: 3, look: 'brick' },
  'Glenn-Towers Connector': { lv: 2, look: 'modern' },
  'Alpha Phi': GREEK, 'Phi Mu': GREEK,
  'Kappa Alpha Theta': { ...GREEK, lv: 3, y: 2019, note: 'Kappa Alpha Theta’s three-storey house, completed in 2019.', src: 'Treanor (architects)' },
  'George Tower | Scheller Tower': { y: 2026, look: 'glass', nm: 'Scheller Tower', note: 'Part of the third phase of Technology Square, completed in 2026.' },
  'CODA': { y: 2019, lv: 21, look: 'glass', nm: 'Coda', note: 'Opened in May 2019: John Portman & Associates’ 21-storey tower for computing research and companies, keeping the front of the Crum & Forster Building.' },
  'High Performance Computing Center': { y: 2019, lv: 5, look: 'glass', nm: 'Coda data center' },
  'Crum and Forster Building': { y: 1928, look: 'oldbrick', lv: 2, nm: 'Crum & Forster Building (front)', note: 'The front third of the 1928 office building, kept when the rest was demolished in 2013 for Coda.' },
  'Shirley Clements Mewborn Field': { lv: 2, look: 'brick' },
  // landmarks round the campus
  'The Varsity': { y: 1928, note: 'The drive-in on North Avenue since 1928.' },
  'Bank of America Plaza': { y: 1992, note: 'At 312 m the tallest building in the South.' },
  'One Coca-Cola Plaza': {},
  'Coca-Cola USA Building': {},
  'Fox Theatre': { y: 1929, look: 'buff' },
  'Federal Reserve Bank of Atlanta': { y: 2001 },
  'NCR Global Headquarters': {},
  'Square on 5th': { y: 2015 },
  'Renaissance Atlanta Midtown Hotel': {},
  'Biltmore Innovation Center': { y: 1924, look: 'brick', nm: 'The Biltmore', note: 'The Atlanta Biltmore hotel of 1924.' },
  'Turner Broadcasting System': {},
  'Alexan on 8th': {}, 'Nine15 Midtown': {}, 'University House Apartments': { y: 2015 },
  'Modera Midtown': {}, 'Hub Atlanta': {}, 'The Standard': { y: 2018, note: 'Student housing; it opened to residents in 2018, later than planned.' },
  'Elevance Health Technology Center': {}, 'Rambler Atlanta': {}, 'Spire': {},
  'Crest On Peachtree': {}, 'Trace Midtown': {}, 'Midcity Lofts': {},
  'Biltmore at Midtown Apartments': {}, '10 10th': {}, 'MAA Midtown': {},
  '77 12th Street': {}, 'Southern Company Gas': {}, 'Home2 Suites by Hilton Atlanta Midtown': {},
  'The Mark Atlanta': {}, 'Momentum Midtown': {}, 'Kinetic': {},
  'Ten Twenty Spring': {}, '100 Midtown Student Apartments': {}, 'Inspire Atlanta 1': {},
  'Inspire Atlanta 2': {}, 'Inspire Atlanta 3': {}, 'Hampton Inn Atlanta-Georgia Tech Downtown': {},
  'Arthur M. Blank Family Youth YMCA': {}, 'Paloma West Midtown (building 2)': {}, 'Paloma West Midtown (Building 1)': {},
  '765 Echo': {}, 'The Rive Atlanta': {}, 'Centergy Parking Deck': {},
  'Cotting Court Midtown': { y: 2001 }, 'Peachtree Lofts': {}, 'Plaza Midtown': {},
  'Midtown Center': { y: 2001 }, 'Tower Square': { y: 1980 }, 'The Exchange at Tower Square': {},
  'AT&T Midtown Center II': { y: 2002 }, 'Circa 730': {}, 'Windsor Over Peachtree': { y: 1964 },
  '712 West Peachtree': { y: 2020 }, 'The Connector Apartments': { y: 2021 }, 'Sora at Spring Quarter': { y: 2024 },
  'Midtown Transit Station': {}, 'North Avenue Train Station': { y: 1981 },
};

// ---------------------------------------- lost buildings (no longer on the map)
// at: centre [x, z]; w × d (m) along / across rot (degrees from east, anticlockwise
// seen from above); positions from where the sources say they stood. `map`: the
// outline is taken from the USGS topographic maps (data/topo.json, the shape of that
// kind), which replaces the approximate box.
// Houses on Georgia Tech's campus map of 1972 (Georgia Tech Archives, Campus Map Collection
// VAC355) that stand no longer: traced by eye from the fitted map (gen_map1972.py; 5.8 m west and
// 4.5 m north of where the map draws them, its local offset on the fraternity row) and checked on
// Fulton County's aerial photograph of 2000. The map has no labels, so whose house each was is not
// recorded; when it went up is not either (shown from 1972, when it stood). `g`: the year by which
// it was gone, and `gt` the evidence (tools/data/map1972_report.md).
export const LOST72 = [
  { id: 'du72', ring: [[227.0, -464.0], [235.5, -464.0], [235.5, -460.5], [239.5, -460.5], [239.5, -442.5], [226.5, -442.5]], g: 2000,
    gt: 'by 2000 (the present house stands on its ground on the county’s aerial photograph of 2000)',
    note: 'A house on the lot of today’s Delta Upsilon house, drawn on Georgia Tech’s campus map of 1972; by the county’s aerial photograph of 2000 the present, larger house stood on its ground. The map has no labels, so whose house it was then is not recorded here, nor its height.' },
  { id: 'ka72', ring: [[261.8, -468.5], [286.5, -468.5], [286.5, -462.0], [288.0, -462.0], [288.0, -457.0], [286.5, -457.0], [287.0, -430.0], [278.0, -430.0], [278.0, -426.5],
    [269.0, -426.5], [269.0, -430.5], [265.0, -430.5], [265.0, -451.5], [263.0, -451.5], [263.0, -463.5], [261.8, -463.5]],
    hole: [[272.5, -461.0], [280.0, -461.0], [280.0, -453.0], [272.5, -453.0]], roof: 'flat', g: 2000,
    gt: 'by 2000 (its ground is a car park and a smaller building on the county’s aerial photograph of 2000)',
    note: 'A large house round a courtyard at the corner of Fifth Street, on the lot of today’s Kappa Alpha house, drawn on Georgia Tech’s campus map of 1972. By the county’s aerial photograph of 2000 its northern half was a car park and a smaller building stood to the south-west. The map has no labels, so whose house it was is not recorded here, nor its height.' },
];

export const LOST = [
  { id: 'shop1', map: 'Shop', nm: 'The Shop (1888)', y: 1888, g: 1892, at: [-46, -12], w: 58, d: 15, rot: 90, lv: 2, look: 'oldbrick', roof: 'gable', spire: true,
    note: 'The workshop where students made goods that helped pay for the school. Its tower was the twin of the Academic Building’s; both burned with the Shop in 1892.' },
  { id: 'shop2', map: 'Shop', nm: 'The Shop (1892)', y: 1892, g: 1968, at: [-46, -12], w: 58, d: 15, rot: 90, lv: 2, look: 'oldbrick', roof: 'gable',
    note: 'Rebuilt in 1892 after the fire, without the spire; it burned again more than once and was demolished in 1968. Its site is Harrison Square.' },
  { id: 'knowles', map: 'Knowles', nm: 'Knowles Dormitory', y: 1897, g: 1992, at: [76, 24], w: 42, d: 14, rot: 0, lv: 3, look: 'oldbrick', roof: 'hip',
    note: 'The first permanent residence hall, finished in September 1897 and named for Clarence Knowles; no electricity or steam heat at first. Offices from 1947; demolished in 1992. The Bill Moore Student Success Center stands on its site.' },
  { id: 'armory', map: 'Naval Armory', nm: 'Naval Armory', y: 1935, yt: 'the mid-1930s', g: 1980, at: [228, -92], w: 46, d: 26, rot: 0, h: 11, look: 'brick', roof: 'gable',
    note: 'A 1,150-seat hall built in the mid-1930s on the site of the temporary gym, used by the Navy ROTC and for basketball. Torn down in 1980 for the Edge Athletic Center.' },
  { id: 'heisman', map: 'Heisman', nm: 'Heisman Gymnasium', y: 1937, yt: 'begun 1935', g: 1995, at: [168, -88], w: 52, d: 34, rot: 0, h: 14, look: 'brick', roof: 'gable',
    note: 'The gymnasium named for coach John Heisman, a New Deal project begun in 1935, where the first intercollegiate basketball game televised in the South was played. It stood at the north end of the stadium, where the North Stands and Callaway Plaza are now, until it was demolished in 1995.' },
  { id: 'hightower', map: 'Hightower', nm: 'Hightower Textile Building', y: 1949, g: 2002, at: [-236, -226], w: 82, d: 44, rot: 8, lv: 3, look: 'buff',
    note: 'The Hightower Textile Engineering Building, finished in 1949. It flooded whenever it rained; it was demolished in 2002 to make Tech Green.' },
  { id: 'neely', map: 'Neely', nm: 'Neely Nuclear Research Center', y: 1963, g: 2000, at: [-350, -690], w: 46, d: 36, rot: 0, lv: 3, look: 'concrete', reactor: true,
    note: 'Georgia Tech’s research reactor, completed in 1963; it was shut down after the 1996 Olympics and the building demolished in 2000. The Marcus Nanotechnology Building stands on its site.' },
  { id: 'crum', nm: 'Crum & Forster Building (rear)', y: 1928, g: 2013, at: [605, -335], w: 34, d: 26, rot: 0, lv: 2, look: 'oldbrick',
    note: 'Two-thirds of the 1928 office building on Spring Street were demolished in September 2013 to clear the site for Coda; a court made Georgia Tech keep the front.' },
  { id: 'deltachi2005', nm: 'Delta Chi house (2005)', y: 2005, g: 2017, gt: 'for the house of 2018', fp: 'w42725945', lv: 2, look: 'house', roof: 'hip',
    note: 'Delta Chi’s house at 176 Fifth Street, opened in 2005 and torn down for the chapter’s present house of 2018. (Drawn on the present house’s outline; its own is not recorded.)' },
  { id: 'coliseum', nm: 'Alexander Memorial Coliseum', y: 1956, g: 2011, at: [184, -858], round: 41, h: 14, look: 'concrete', dome: true,
    note: 'Opened in 1956 at Tenth and Fowler, 82 m across under a dome of 32 steel ribs; named for coach William Alexander. Rebuilt inside its dome as McCamish Pavilion, 2011–2012.' },
];

// Techwood Homes (1936–1996), the first federally funded public housing in
// the United States, between Georgia Tech and Coca-Cola: bounded by North
// Avenue, Williams, Parker and Lovejoy Streets (HABS GA-2257). Dedicated by
// President Roosevelt at Grant Field on 29 November 1935, finished on 15
// August 1936 (Wikipedia). The dormitory, Buildings 1-3, the store and the
// garage were recorded by HABS in 1993 for demolition for the Olympic
// Village; the rest came down in 1996. The buildings are drawn from the 1934
// site plan (data/techwood.js, made by tools/gen_techwood.py).
export const TECHWOOD = { y: 1936, g: 1996, gNorth: 1995, x0: 140, x1: 420, z0: 150, z1: 830 };

// Grant Field / Bobby Dodd Stadium, built up and rebuilt stand by stand round
// the pitch (pitch x 152–203, z -41–70 in the map data). After the
// athletics department's history and the Atlanta Journal-Constitution:
// concrete west stands paid for by John W. Grant in 1913; 25,000 seats by
// 1919; south stands in 1925 (removed in 1985 for the Wardlaw Center);
// steel north stands in 1958; the east upper deck in 1962; the west upper
// deck in 1967 (some sources say 1968); the north end cleared in 1995
// (with the Heisman Gymnasium) and rebuilt with two decks in 2003, when
// seats were added at the south end in front of the Wardlaw Center.
// East stands completed 1924 (GT Campus Historic Preservation Plan, 2009).
export const STADIUM = {
  field: 1913,
  stands: [
    { side: 'W', y: 1913, g: 2003, rows: 22 },
    { side: 'E', y: 1924, g: 2003, rows: 22 },
    { side: 'S', y: 1925, g: 1985, rows: 26 },
    { side: 'N', y: 1958, g: 1995, rows: 24 },
    { side: 'E2', y: 1962, g: 2003, rows: 20 },
    { side: 'W2', y: 1967, g: 2003, rows: 20 },
    // from 2003, as measured by the 2018 lidar survey (data/lidar.json `stadium`): the front row's
    // distance from the middle of the field (out), the rake (tread, riser), the deck's foot (y0),
    // and the length; the lower bowl's corners close at 45 degrees (mitre)
    { side: 'W', y: 2003, rows: 35, out: 32, tread: 0.88, riser: 0.4, len: 112, mitre: 1, key: 'W03' },
    { side: 'E', y: 2003, rows: 19, out: 32, tread: 0.9, riser: 0.36, len: 112, mitre: 1, key: 'E03' },
    { side: 'N', y: 2003, rows: 31, out: 56, tread: 0.9, riser: 0.34, len: 64, mitre: 1, key: 'N03' },
    { side: 'S', y: 2003, rows: 18, out: 56, tread: 0.9, riser: 0.36, len: 64, mitre: 1, key: 'S03' },
    { side: 'W2', y: 2003, rows: 27, out: 62, y0: 14, tread: 0.9, riser: 0.7, len: 140, shift: 5 },
    { side: 'E2', y: 2003, rows: 24, out: 47, y0: 6.5, tread: 0.9, riser: 0.7, len: 130, shift: 3 },
    { side: 'N2', y: 2003, rows: 38, out: 84, y0: 10.5, tread: 0.95, riser: 0.6, len: 96, shift: 26 },
  ],
};

// The ballparks: the diamond painted on the field, and the stands. Home plate is the field's
// cut corner (the OpenStreetMap pitch) moved out to the plate; centre field is the farthest point
// of the pitch from it (Russ Chandler: 122 m, its 400 ft); the stands are set along the field's
// walls (the pitch's edges), facing in. From 2002 the stands are as the 2018 lidar survey measured
// them (a grandstand behind home and down the third-base side, 6-9 m high; low bleachers down
// the first-base side); before, drawn schematically after the history (the sizes not recorded).
// Russ Chandler Stadium (Wikipedia): Rose Bowl Field from 1930, built with the football team's
// 1929 Rose Bowl money, behind a stone wall on Fifth and Fowler; its permanent grandstand torn down
// in 1971 for the extension of Fifth Street (bleachers only until 1985); A. Russell Chandler III's
// aluminium grandstand of 1985; rebuilt in brick in 2002; Champions Hall and new seating in 2020.
export const BALLPARKS = [
  { id: 'russchandler', name: 'Russ Chandler Stadium', from: 1930, home: [-25.2, -523.3], plate: 12, cf: [0.807, -0.591],
    bases: 27.43, mound: 18.44, skin: 29, fences: [100, 122, 102],
    stands: [
      { y: 1930, g: 1971, a: [-46, -545], b: [-4, -501], off: 4, rows: 12, note: 'grandstand' },
      { y: 1971, g: 1985, a: [-31, -540], b: [-20, -568], off: 3, rows: 6 },
      { y: 1971, g: 1985, a: [-12, -512], b: [18, -512], off: 3, rows: 6 },
      { y: 1985, g: 2002, a: [-46, -545], b: [-4, -501], off: 3, rows: 14 },
      { y: 1985, g: 2002, a: [-31, -540], b: [-15, -580], off: 3, rows: 12 },
      { y: 1985, g: 2002, a: [-4, -512], b: [30, -512], off: 3, rows: 10 },
      { y: 2002, a: [-46, -545], b: [-4, -501], off: 3, rows: 16, riser: 0.42 },
      { y: 2002, a: [-27, -550], b: [-2, -614], off: 3, rows: 18, riser: 0.45 },
      { y: 2002, a: [-15, -512], b: [35, -512], off: 2, rows: 6, riser: 0.4 },
    ] },
  // Mewborn Field, the softball field: shown with the softball team's building (2009); fences of
  // 200-220 ft (softball standard); its seating is not drawn
  { id: 'mewborn', name: 'Mewborn Field', from: 2009, home: [148, -732], plate: 6, cf: [0.498, 0.867],
    bases: 18.29, mound: 13.11, skin: 18, fences: [61, 67, 61], stands: [] },
];
