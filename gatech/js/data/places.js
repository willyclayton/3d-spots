// Places: the landmarks with their stories, and every named building on
// campus (for search and for clicking on the map). A place carries a year:
// choosing it when its building is not standing sets the clock to a year
// it was.
import { TECHWOOD } from './history.js';
import { HABS } from './habs.js';
const ph = ([src, page, credit, licence, year, cap, thumb]) => ({ src, page, credit, licence, year, cap, thumb });

export const GROUPS = [
  { id: 'hill', name: 'The Hill, 1888–1919' },
  { id: 'growth', name: 'Between the wars, 1920–1945' },
  { id: 'postwar', name: 'The modern campus, 1946–1979' },
  { id: 'olympic', name: 'Toward the Olympics, 1980–1999' },
  { id: 'now', name: 'The 21st century' },
  { id: 'lost', name: 'Lost buildings' },
  { id: 'around', name: 'Around the campus' },
];

// Stories for the landmarks: keyed by building number (n:), record id or name.
const STORIES = {
  'n:35': { prio: 1, kind: 'pyramid', view: { dist: 150, yaw: 150, pitch: 16, ty: 8 },
    desc: 'The Academic Building, built from June 1887 to September 1888 in red brick with granite trim, was the first building of the Georgia School of Technology; it opened in October 1888 with the Shop beside it, for one course, mechanical engineering. Its seven-storey tower was one of a pair until the Shop burned in 1892. In 1918 the class of 1922 put a TECH sign on each of the tower’s four sides, wooden letters painted white and gold; bulbs went into them in the 1930s and neon by 1949, and new 4-foot letters in 2018. Stealing the T was a student prank for decades. Today it is the Lettie Pate Whitehead Evans Administration Building.',
    facts: [['Also called', 'Tech Tower; the Academic Building'], ['Architects', 'Bruce & Morgan'], ['Height', '145 ft (44 m) to the top of the tower'], ['TECH signs', '1918; lit in the 1930s; new letters 2018']] },
  'lost-shop1': { prio: 2, kind: 'tomb', view: { dist: 120, yaw: 210, pitch: 18 } },
  'lost-shop2': { prio: 3, kind: 'tomb', view: { dist: 120, yaw: 210, pitch: 18 } },
  'lost-knowles': { prio: 2, kind: 'tomb', view: { dist: 110, yaw: 150, pitch: 20 } },
  'n:30': { prio: 2, kind: 'temple', view: { dist: 90, yaw: 210, pitch: 18 },
    desc: 'Built in 1898 for the A. French Textile School, which opened in 1899. One of the twelve buildings of the Georgia Tech Historic District.' },
  'n:39': { prio: 3, kind: 'temple', desc: 'The Janie Austell Swann Dormitory of 1901, given by James Swann in memory of his wife (a plaque says so at the door). One of the historic district’s buildings.' },
  'n:38': { prio: 3, kind: 'temple', desc: 'Built in 1901 as the Electrical Engineering Building, and named for Domenico P. Savant.' },
  'n:36': { prio: 2, kind: 'temple', view: { dist: 90, yaw: 160, pitch: 18 },
    desc: 'Georgia Tech’s first library, paid for by Andrew Carnegie and finished in 1907 (begun in 1906). It was the library until the Price Gilbert Library opened in 1953; it now holds the President’s office.' },
  'n:29A': { prio: 3, kind: 'temple', desc: 'The Lyman Hall Laboratory of Chemistry, a two-storey red brick building of 1905–1906, named for Lyman Hall, president of the school from 1896 to 1905. The Emerson Building was added to it in 1925.' },
  'n:45': { prio: 3, kind: 'temple', desc: 'Built in 1920 as the Mechanical Engineering Building, the home of the school’s first discipline; now the Coon Building.' },
  'n:25': { prio: 3, kind: 'temple', desc: 'Built in 1910 as Georgia Tech’s first infirmary; now the Chapin Building.' },
  'stadium': { prio: 1, kind: 'pyramid', name: 'Grant Field', view: { dist: 300, yaw: 120, pitch: 24 },
    desc: 'Football has been played here since 1913. That year the trustee John W. Grant gave $15,000 for concrete stands on the west side, and the field was named for his son Hugh Inman Grant, who had died in 1906 aged ten. From 1913 to 1919 the stadium grew from 7,000 seats to 25,000; the east stands were completed in 1924 and the south stands of 1925 took it to 30,000. Here Tech beat Cumberland 222–0 in 1916, and here President Roosevelt dedicated Techwood Homes in 1935. Steel north stands followed in 1958, the east upper deck in 1962 and the west upper deck in 1967; the south stands came down for the Wardlaw Center in 1985. Renamed Bobby Dodd Stadium at Historic Grant Field in 1988, it got new two-deck north stands in 2003; the field has been Hyundai Field since 2023.',
    facts: [['First stands', '1913, west side, given by John W. Grant'], ['Capacity', '7,000 (1913), 25,000 (1919), 30,000 (1925), 55,000 (2003), 51,913 (2024)'], ['Names', 'Grant Field (1913–1988); Bobby Dodd Stadium at Historic Grant Field (1988–)']] },
  'n:12': { prio: 3, kind: 'temple', desc: 'The Collegiate Gothic dining hall of East Campus, built in 1928 to designs by Bush-Brown & Gailey.' },
  'n:7': { prio: 3, kind: 'temple', desc: 'Built in 1925, Brown is the oldest residence hall still in use at Georgia Tech.' },
  'n:40': { prio: 2, kind: 'temple', view: { dist: 90, yaw: 300, pitch: 20 },
    desc: 'A grant from the Daniel Guggenheim Fund in March 1930 founded the Daniel Guggenheim School of Aeronautics; this building was dedicated on 8 June 1931. Aerospace engineering has grown out of it since.' },
  'r4578450': { prio: 3, kind: 'temple', desc: 'The Hinman Research Building of 1939, paid for in part by the Works Progress Administration and designed by Paul M. Heffernan; enlarged in 1951 and rehabilitated in 2011.' },
  'lost-heisman': { prio: 3, kind: 'tomb' },
  'lost-armory': { prio: 3, kind: 'tomb' },
  'n:16': { prio: 3, kind: 'temple', desc: 'Glenn and Towers halls went up in 1947 for the students who came back from the war; restored to their 1947 character in 2014.' },
  'n:76': { prio: 2, kind: 'temple', view: { dist: 110, yaw: 200, pitch: 20 },
    desc: 'The Architecture Building of 1952, designed by Paul Heffernan: glass, steel and brick in the International Style.' },
  'n:77': { prio: 2, kind: 'temple', view: { dist: 150, yaw: 210, pitch: 22 },
    desc: 'The Price Gilbert Memorial Library opened in 1953, with the Graduate Addition behind it in 1968, renamed Crosland Tower in 1985. Both were rebuilt inside between 2016 and 2020.' },
  'lost-hightower': { prio: 2, kind: 'tomb', view: { dist: 150, yaw: 160, pitch: 24 } },
  'lost-coliseum': { prio: 2, kind: 'tomb', view: { dist: 200, yaw: 140, pitch: 22 } },
  'n:73': { prio: 1, kind: 'pyramid', view: { dist: 200, yaw: 140, pitch: 22 },
    desc: 'Alexander Memorial Coliseum opened in 1956 at Tenth and Fowler, 82 m across under a dome of 32 steel ribs, named for the coach William Alexander. It held the boxing of the 1996 Olympics. Between 2010 and 2012 everything but the dome was rebuilt, and it reopened as McCamish Pavilion.' },
  'n:2': { prio: 3, kind: 'temple', desc: 'Built in 1959 for the humanities and mathematics; named for William Vernon Skiles, the mathematician. A bridge from it, the Skiles Bridge, stood from 1959 to 2010.' },
  'n:85': { prio: 3, kind: 'temple', desc: 'The Electrical Engineering Building, occupied in January 1962 and named for Blake Van Leer, the president who opened Georgia Tech to women in 1952.' },
  'lost-neely': { prio: 2, kind: 'tomb', view: { dist: 140, yaw: 200, pitch: 24 } },
  'n:104': { prio: 2, kind: 'temple', view: { dist: 140, yaw: 30, pitch: 22 },
    desc: 'The Student Center opened in 1970, 100,000 square feet for a campus of 7,000 students; it was enlarged in the 1980s and for 1996, and renewed and renamed for John Lewis in 2022.' },
  'techwood': { prio: 1, kind: 'tomb', name: 'Techwood Homes', view: { dist: 330, yaw: 150, pitch: 28 } },
  'n:191': { prio: 2, kind: 'temple', name: 'North Avenue Apartments', view: { dist: 240, yaw: 150, pitch: 26 },
    desc: 'Built for the 1996 Olympic Village, the largest building project in Georgia Tech’s history; the athletes lived on campus, and the halls became student housing after the Games.' },
  'n:160': { prio: 2, kind: 'temple', view: { dist: 220, yaw: 200, pitch: 24 },
    desc: 'The Aquatic Center was built here for the swimming, diving, synchronized swimming and water polo of the 1996 Olympics; the Campus Recreation Center has grown round it.' },
  'campanile': { prio: 2, kind: 'pyramid', name: 'Kessler Campanile', view: { dist: 80, yaw: 120, pitch: 14, ty: 8 },
    desc: 'An 80-foot obelisk of 244 stainless-steel plates, each turned a little so that the surface spirals as it rises, its peak echoing Tech Tower’s; by the artist Richard Hill for the 1996 Olympics. It rises from a fountain in a tiered lawn between the Student Center and Tech Green.' },
  'techgreen': { prio: 2, kind: 'temple', name: 'Tech Green', view: { dist: 220, yaw: 140, pitch: 28 },
    desc: 'The green at the heart of campus was made after the Hightower Textile Building was demolished in 2002.' },
  'n:172': { prio: 1, kind: 'pyramid', name: 'Technology Square', view: { dist: 280, yaw: 240, pitch: 24 },
    desc: 'Begun in September 2001 and opened in October 2003 across the Downtown Connector, Technology Square (the College of Business, the Georgia Tech Hotel and Conference Center, the Global Learning Center, research buildings and shops on Fifth Street) joined the campus to Midtown. Coda followed in 2019.' },
  'n:153': { prio: 2, kind: 'temple' },
  'n:166': { prio: 2, kind: 'temple', view: { dist: 150, yaw: 120, pitch: 22 },
    desc: 'The G. Wayne Clough Undergraduate Learning Commons, dedicated on 24 September 2011 to the president who was a Tech alumnus: classrooms, study space and a green roof, joined to the library.' },
  'Kendeda Building for Innovative Sustainable Design': { prio: 2, kind: 'temple', view: { dist: 110, yaw: 160, pitch: 22 } },
  'CODA': { prio: 2, kind: 'temple', view: { dist: 260, yaw: 230, pitch: 18, ty: 40 } },
  'Rodger A. and Helen B. Krone Engineered Biosystems Building': { prio: 3, kind: 'temple' },
  'The Varsity': { prio: 2, kind: 'feature', group: 'around', desc: 'The drive-in on North Avenue since 1928: “What’ll ya have?”' },
  'Bank of America Plaza': { prio: 2, kind: 'feature', group: 'around', view: { dist: 650, yaw: 220, pitch: 12, ty: 150 }, desc: 'Finished in 1992, 312 m: the tallest building in the South, on the skyline of every view of campus since.' },
  'Fox Theatre': { prio: 3, kind: 'feature', group: 'around', desc: 'The movie palace on Peachtree Street, 1929.' },
  'Crum and Forster Building': { prio: 3, kind: 'feature' },
  'lost-crum': { prio: 3, kind: 'tomb' },
};

const groupFor = (r) => {
  if (r.lost || r.techwood || r.clarkhowell || r.schematic) return 'lost';
  if (!r.campus) return 'around';
  const y = r.built;
  return y < 1920 ? 'hill' : y < 1946 ? 'growth' : y < 1980 ? 'postwar' : y < 2000 ? 'olympic' : 'now';
};

export function yearText(r) {
  if (r.nbhd === 'homepark') return 'not recorded (Home Park was built up from 1901; shown from 1925)';
  if (r.undated && r.seenHow === 'sanborn' && !r.mapBy) return `not recorded; standing by ${r.seenBy} (Sanborn fire-insurance map)`;
  if (r.undated && r.mapBy) return r.mapAfter ? `not recorded; between ${r.mapAfter} and ${r.mapBy} (USGS maps)` : `not recorded; standing by ${r.mapBy} (USGS map)`;
  if (r.undated && r.seenHow === 'aerial') return `not recorded; standing by ${r.seenBy} (aerial photograph)`;
  if (r.undated && r.seenHow === 'lidar') return 'not recorded; standing by 2018 (lidar survey)';
  if (r.undated && r.seenHow === 'record' && /campus map of 1972/.test(r.src || '')) return `not recorded; standing by ${r.seenBy} (campus map)`;
  if (r.undated && r.seenHow === 'record' && /aerial photograph of/.test(r.src || '')) return `not recorded; standing by ${r.seenBy} (aerial photograph)`;
  if (r.undated) return r.seenBy ? `not recorded; standing by ${r.seenBy}` : 'not confirmed';
  return r.yt || String(r.built);
}

export function placeFor(r, terrain) {
  const y = terrain.heightAt(r.cx, r.cz) + Math.min(r.h, 40) + 4;
  const facts = [['Built', yearText(r)]];
  if (r.gone < 9999) facts.push(['Demolished', r.goneText || String(r.gone)]);
  if (r.arch) facts.push(['Architects', r.arch]);
  // whose it is (the GT switch marks them on the map too)
  facts.push(['Georgia Tech’s', r.campus && !r.sanborn ? (r.num ? `Yes, building no. ${r.num}` : 'Yes') : r.techwood || r.clarkhowell ? 'No (Atlanta Housing Authority)' : 'No']);
  if (r.fullName && r.fullName !== r.name) facts.push(['Full name', r.fullName]);
  if (r.src) facts.push(['Date from', r.src]);
  if (r.about && r.about !== r.src) facts.push(['Described in', r.about]);
  if (r.lidar) facts.push(['Height', `${Math.round(r.zoneTop ?? r.h + (r.rise || 0))} m to the top of the roof, measured by USGS lidar (2018)`]);
  const undated = r.nbhd === 'homepark'
    ? 'A house in Home Park, the neighbourhood laid out from 1901 for the workers of the Atlantic Steel mill (incorporated 1909; its school opened in 1911; bungalows and cottages of the 1910s–20s). This house’s own date is not recorded; it is shown from 1925.'
    : r.maplost
    ? ''
    : r.mapBy
    ? `The year this building went up is not recorded. It is on the USGS topographic map of ${r.mapBy}${r.mapAfter ? ` but not on that of ${r.mapAfter}, so it went up between those years` : ' (it stood by then, and may be older)'}; it appears from ${r.mapBy}.`
    : r.seenHow === 'sanborn'
    ? `The year this building went up is not recorded. It is on the Sanborn fire-insurance map of ${r.seenBy}, which drew every building in the city's built-up blocks for the fire insurers (it stood by then, and may be older); it appears from ${r.seenBy}.`
    : r.seenHow === 'aerial'
    ? `The year this building went up is not recorded. It is on Fulton County’s aerial photograph of ${r.seenBy}${r.seenBy <= 2000 ? ', the earliest the county has' : ', the first on which it can be made out'} (it stood by then, and may be much older); it appears from ${r.seenBy}. (Where a site was rebuilt, the photographs cannot always tell the building from an earlier one in the same place.)`
    : r.seenHow === 'lidar'
    ? 'The year this building went up is not recorded. It is in the USGS lidar survey of 2018 (it stood by then, and may be much older); it appears from 2018.'
    : r.seenHow === 'record'
    ? `The year this building went up is not recorded; it appears from ${r.seenBy}, when it is known to have stood.`
    : r.seenHow === 'gt'
    ? `The year this building went up is not recorded; it appears from ${r.seenBy}, when Georgia Tech’s own map of its buildings, which shows it, was added to OpenStreetMap (it stood by then, and may be much older).`
    : r.seenBy
    ? `The year this building went up is not recorded; it appears from ${r.seenBy}, when it was first mapped in OpenStreetMap (it stood by then, and may be much older).`
    : 'The year this building went up is not confirmed yet, so it appears only in today’s view.';
  const desc = r.undated ? (r.note ? (r.note + ' ' + undated).trim() : undated)
    : r.note || (r.campus ? `A Georgia Tech building of ${yearText(r)}.` : `Built in ${yearText(r)}.`);
  return {
    id: r.id, name: r.name || 'Building', group: groupFor(r), kind: r.lost || r.techwood || r.clarkhowell ? 'tomb' : 'feature', prio: 3,
    world: [r.cx, y, r.cz], view: { dist: Math.max(70, Math.sqrt(r.area) * 3 + r.h * 2.2), yaw: 160, pitch: 24 },
    desc, facts, year: r.built, gone: r.gone, rec: r.id,
    photos: (r.photos || []).map(ph),
  };
}

export function makePlaces(records, terrain, extras) {
  const out = [], used = new Set();
  const byKey = (r) => STORIES['n:' + r.num] || STORIES[r.id] || STORIES[r.fullName] || null;
  for (const r of records) {
    if (r.partOf || !r.name || r.techwood || r.clarkhowell) continue;
    if (!r.campus && !byKey(r)) continue;
    // (the fire-insurance maps' unnamed buildings stay on the map but out of the list: a list of
    // "Georgia Tech building" tells the visitor nothing)
    if (r.sanborn && !byKey(r) && /^(Georgia Tech building|House|Building)$/.test(r.name)) continue;
    const key = r.name + '|' + r.built + '|' + r.num;
    if (used.has(key)) continue;
    used.add(key);
    const p = placeFor(r, terrain);
    const s = byKey(r);
    if (s) {
      Object.assign(p, { prio: s.prio, kind: s.kind, group: s.group || p.group });
      if (s.name) p.name = s.name;
      if (s.desc) p.desc = s.desc;
      if (s.view) p.view = s.view;
      if (s.facts) p.facts = [...p.facts.filter(([k]) => !s.facts.some(([k2]) => k2 === k)), ...s.facts];
    }
    out.push(p);
  }
  // places that are not one footprint
  const story = (id) => STORIES[id];
  const { field, campanile, techgreen } = extras;
  if (field) out.push({ id: 'stadium', name: story('stadium').name, group: 'hill', kind: 'pyramid', prio: 1, world: [field.cx, terrain.heightAt(field.cx, field.cz) + 20, field.cz], view: story('stadium').view, desc: story('stadium').desc, facts: [['Built', '1913'], ...story('stadium').facts], year: 1913, photos: [ph(HABS.aerial1940)] });
  // Russ Chandler Stadium: drawn as stands (landmarks.js), so its place carries the story
  {
    const rc = records.find((r) => r.id === 'r3156682');
    if (rc) out.push({ id: 'russchandler', name: 'Russ Chandler Stadium', group: groupFor({ ...rc, built: 1930 }), kind: 'pyramid', prio: 2,
      world: [20, terrain.heightAt(20, -565) + 14, -565], view: { dist: 230, yaw: 210, pitch: 32 },
      desc: 'Georgia Tech’s baseball field since 1930, when it was built as Rose Bowl Field with the football team’s 1929 Rose Bowl money, behind a stone wall on Fifth and Fowler. Its grandstand came down in 1971 for the extension of Fifth Street (bleachers only until 1985); A. Russell Chandler III paid for an aluminium grandstand in 1985 (“the Rusty C”); rebuilt in brick in 2002; Champions Hall and new seating in 2020, when it was renamed Mac Nease Baseball Park at Russ Chandler Stadium. The stands from 2002 are as the 2018 lidar survey measured them; those before are drawn schematically.',
      facts: [['Field', '1930 (Rose Bowl Field)'], ['Grandstands', '1930–1971, 1985, 2002'], ['Renovated', '2020'], ['Source', 'Russ Chandler Stadium, Wikipedia']], year: 1930 });
  }
  const tw = records.find((r) => r.techwood);
  if (tw) {
    const cx = (TECHWOOD.x0 + TECHWOOD.x1) / 2, cz = (TECHWOOD.z0 + TECHWOOD.z1) / 2;
    out.push({ id: 'techwood', name: 'Techwood Homes', group: 'lost', kind: 'tomb', prio: 1, world: [cx, terrain.heightAt(cx, cz) + 14, cz], view: story('techwood').view,
      desc: 'The first federally funded public housing in the United States: 604 homes for white families only (until 1968), built on land cleared of an integrated neighbourhood, Tanyard Bottom or Techwood Flats, between Georgia Tech and downtown. President Franklin Roosevelt dedicated it at Grant Field on 29 November 1935; it was finished on 15 August 1936, with a dormitory for 300 Georgia Tech students. Demolished for the 1996 Olympics; Centennial Place and the North Avenue Apartments stand on the site. The buildings are drawn from the architects’ site plan of 1934 (Burge and Stevens), recorded by the Historic American Buildings Survey.',
      facts: [['Built', '1935–1936'], ['Homes', '604'], ['Architects', 'Burge and Stevens'], ['Demolished', 'for the 1996 Olympics'], ['Now', 'Centennial Place']], year: 1936, gone: 1996,
      photos: [HABS.tw.store, HABS.tw.b19, HABS.tw.b16, HABS.tw.play, HABS.tw.pool, HABS.aerial1940, HABS.tw.aerial1981, HABS.tw.street1993, HABS.tw.plan].map(ph) });
  }
  if (records.some((r) => r.clarkhowell)) {
    const cx = 15, cz = 470;
    out.push({ id: 'clarkhowell', name: 'Clark Howell Homes', group: 'lost', kind: 'tomb', prio: 2, world: [cx, terrain.heightAt(cx, cz) + 12, cz], view: { dist: 380, yaw: 200, pitch: 30 },
      desc: 'Public housing of 630 units, opened about July 1940 and built in 1941 beside Techwood Homes in a less institutional style, between North Avenue, Lovejoy, Mills and Luckie Streets; for white families only until 1968, with an all-Black counterpart at University Homes. It and Techwood were cleared for Centennial Place in the 1990s. The rows are drawn from the architects’ site plan of May 1939 (Hentz, Adler and Shutze), recorded by the Historic American Buildings Survey.',
      facts: [['Built', '1940–1941'], ['Homes', '630'], ['Now', 'Centennial Place']], year: 1941, gone: 1996,
      photos: [HABS.ch.street, HABS.ch.opening, HABS.ch.building, HABS.aerial1940, HABS.ch.plan].map(ph) });
  }
  if (records.some((r) => r.schematic)) {
    const cx = -900, cz = -430;
    out.push({ id: 'westhemphill', name: 'West Hemphill neighbourhood', group: 'lost', kind: 'tomb', prio: 2, world: [cx, terrain.heightAt(cx, cz) + 12, cz], view: { dist: 520, yaw: 150, pitch: 30 },
      desc: 'Until the 1960s a multi-racial, working-class neighbourhood of homes, churches and schools filled the land between Tenth Street, Hemphill Avenue, North Avenue and Marietta Street. Georgia Tech’s urban renewal projects (R-85 and R-111, planned from 1962 and approved in 1963) cleared it and more than doubled the campus; the West Campus halls opened in 1969. Its houses are drawn here schematically: the old street plan is not in the map data.',
      facts: [['Cleared', '1960s (urban renewal)'], ['Now', 'West Campus'], ['Drawn', 'schematically, 1905–1965']], year: 1950, gone: 1965 });
  }
  out.push({ id: 'campanile', name: 'Kessler Campanile', group: 'olympic', kind: 'pyramid', prio: 2, world: [campanile[0], terrain.heightAt(campanile[0], campanile[1]) + 26, campanile[1]], view: story('campanile').view, desc: story('campanile').desc, facts: [['Built', '1996'], ['Artist', 'Richard Hill'], ['Height', '80 ft (24 m)']], year: 1996 });
  out.push({ id: 'techgreen', name: 'Tech Green', group: 'now', kind: 'temple', prio: 2, world: [techgreen[0], terrain.heightAt(techgreen[0], techgreen[1]) + 4, techgreen[1]], view: story('techgreen').view, desc: story('techgreen').desc, facts: [['Laid out', '2002'], ['Before', 'The Hightower Textile Building (1949–2002)']], year: 2003 });
  return out;
}

export const SHORT = {
  'n:35': 'Tech Tower', stadium: 'Grant Field', techwood: 'Techwood Homes',
};
