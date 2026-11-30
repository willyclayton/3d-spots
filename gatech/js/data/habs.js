// Photographs and drawings from the Historic American Buildings Survey (HABS),
// Library of Congress: Techwood Homes (GA-2257, item ga0662) and Clark Howell
// Homes (GA-2309, item ga0748). No known restrictions on publication. Copies
// (640 px) are kept in img/habs/; the captions are HABS's own, shortened.
// Each entry: [image, page, credit, licence, year, caption] (as data/photos.json).
const TW = 'https://www.loc.gov/item/ga0662/', CH = 'https://www.loc.gov/item/ga0748/';
const LIC = 'No known restrictions';
const P = (file, page, no, year, cap) => [`img/habs/${file}.jpg`, page, `HABS ${no}, Library of Congress`, LIC, year, cap];

export const HABS = {
  aerial1940: P('ga2309_332025', CH, 'GA-2309-2', 1940, 'Aerial view, about 1940: Clark Howell Homes going up (centre), Techwood Homes (left), Georgia Tech and Grant Field (bottom).'),
  tw: {
    b19: P('ga2257_331971', TW, 'GA-2257-13', 1940, 'Building 19 from the east, across Techwood Drive, June 1940.'),
    b16: P('ga2257_331972', TW, 'GA-2257-14', 1940, 'Building 16 from the northeast, across Techwood Drive, about 1940.'),
    store: P('ga2257_331973', TW, 'GA-2257-15', 1940, 'The store and administration building, Building 4 and Building 5, looking south along Techwood Drive, June 1940.'),
    play: P('ga2257_331974', TW, 'GA-2257-16', 1940, 'A playground behind one of the buildings, about 1940.'),
    pool: P('ga2257_331975', TW, 'GA-2257-17', 1940, 'The wading pool, Building 12 behind (left), about 1940.'),
    aerial1981: P('ga2257_331970', TW, 'GA-2257-12', 1981, 'Aerial view from the southeast, 1981.'),
    street1993: P('ga2257_042958', TW, 'GA-2257-3', 1993, 'Techwood Drive at Pine Street, looking north, June 1993.'),
    plan: P('ga2257_042965', TW, 'GA-2257-10', 1934, 'The architects’ site plan, Burge and Stevens, November 1934: the plan the buildings here are drawn from.'),
  },
  ch: {
    street: P('ga2309_332026', CH, 'GA-2309-3', 1945, 'A typical street, about 1945: two-storey rows of brick under tile roofs.'),
    building: P('ga2309_332027', CH, 'GA-2309-4', 1940, '219 and 199 Mills Street and 404 Lovejoy Street under construction, about 1940.'),
    opening: P('ga2309_332028', CH, 'GA-2309-5', 1940, 'The public opening, about July 1940; 411 Luckie Street at left.'),
    plan: P('ga2309_332029', CH, 'GA-2309-6', 1939, 'The architects’ site plan, Hentz, Adler and Shutze, May 1939: the plan the rows here are drawn from.'),
  },
};

// the photographs for a building of either project, its own first
export function habsFor(r) {
  const t = HABS.tw, c = HABS.ch;
  if (r.clarkhowell) return [c.street, c.building, c.opening, HABS.aerial1940, c.plan];
  if (!r.techwood) return null;
  const own = { 'Building 19': [t.b19], 'Building 4': [t.store], 'Building 5': [t.store], 'Store and Administration Building': [t.store], 'Building 12': [t.pool] }[r.habs] || [];
  return [...own, ...[t.b19, t.store, t.b16, t.play, HABS.aerial1940, t.aerial1981, t.street1993, t.plan].filter((p) => !own.includes(p))];
}
