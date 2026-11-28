// The Eiffel Tower, Champ de Mars, Paris, as built 1887–1889.
//
// World frame: x = east, y = up, z = south (metres); origin = centre of the
// tower at the level of the Champ de Mars (≈ 33.5 m above sea level).
// Tower frame: x and z along the tower's sides. The sides face the Seine and
// the Champ de Mars; the axis to the Trocadéro (across the Pont d'Iéna)
// runs at a bearing of about 308°, so the four pillars sit roughly north,
// east, south and west, which is how they are named.
//
// Sources: the tower's official site (dates, figures, construction method),
// Structurae (platform heights), Google Arts & Culture (scaffolds, parts).
// Approximate: the leg cross-sections, the member layout, the second-floor
// width and the heights between the dated milestones.

export const SITE = {
  name: 'Eiffel Tower',
  lat: 48.85826, lon: 2.29450,
  utcOffset: 1, timeZone: 'Europe/Paris',
  baseASL: 33.5,
};

// bearing of the tower's axis towards the Trocadéro
export const AXIS_BEARING = 308;

export const DIM = {
  base: 124.9,           // side of the base square, measured on the outer column axes
  pillar: 25.0,          // side of each pillar at the ground
  floor1: 57.63,         // first platform
  floor1Side: 70.69,     // first floor, on the axes of the outer columns
  floor2: 115.73,        // second platform
  floor2Side: 40.96,     // estimated
  landing: 196.5,        // intermediate landing of the Edoux lift (estimated height)
  floor3: 276.13,        // third platform
  floor3Side: 18.65,
  lantern: 290.0,
  top: 300.65,           // roof of the lantern
  flag: 312.27,          // total height with the flagpole, 1889
};

// the 1889 paint: "Venetian red" from the workshop, a thick reddish-brown coat on site
export const PAINT = { workshop: 0x8a3e2c, final: 0x6f3628 };

export const FACTS = { parts: 18038, rivets: 2500000, rivetsOnSite: 2500000 / 3, iron: 7300, drawings: 5300, engineers: 50, factory: 150, site: '150–300' };

// ---------------------------------------------------------- the calendar --
export const DAY0 = Date.UTC(1887, 0, 26);       // 26 January 1887: work begins
export const dayOf = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - DAY0) / 86400000);
export function dateOf(day) { return new Date(DAY0 + Math.round(day) * 86400000); }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = MONTHS.map((m) => m.slice(0, 3));
export function dateShort(day) { const d = dateOf(day); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }
export function dateText(day) { const d = dateOf(day); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }

export const MILESTONES = [
  { day: dayOf(1887, 1, 26), id: 'start', label: 'Work begins', text: 'Excavation begins for the foundations of the four pillars.' },
  { day: dayOf(1887, 3, 15), id: 'caissons', label: 'Caissons', approx: true, text: 'On the Seine side the ground is wet: iron caissons filled with compressed air let the diggers work below the water table.' },
  { day: dayOf(1887, 6, 30), id: 'foundations', label: 'Foundations done', text: 'Sixteen masonry blocks, one under each corner column, are finished in five months.' },
  { day: dayOf(1887, 7, 1), id: 'pillars', label: 'Pillars begin', text: 'The first iron is assembled: each part was drawn, cut and drilled at Levallois-Perret, and arrives ready to rivet.' },
  { day: dayOf(1887, 9, 1), id: 'scaffold30', label: '30 m scaffolds', approx: true, text: 'The pillars lean inwards over empty space: twelve timber scaffolds 30 m high hold them up.' },
  { day: dayOf(1887, 11, 1), id: 'scaffold45', label: '45 m scaffolds', approx: true, text: 'Four scaffolds 45 m high carry the great girders of the first floor.' },
  { day: dayOf(1887, 12, 7), id: 'junction', label: 'Junction', text: 'The main girders join the four pillars at the first level. Sand boxes and hydraulic jacks set each pillar to the millimetre.' },
  { day: dayOf(1888, 4, 1), id: 'floor1', label: 'First floor', text: 'The first floor is complete. Creeper cranes climb the lift tracks inside the pillars to carry on upwards.' },
  { day: dayOf(1888, 8, 14), id: 'floor2', label: 'Second floor', text: 'The second floor is complete, at 115.7 m. Above it the four legs rise as a single shaft.' },
  { day: dayOf(1888, 12, 26), id: 'shaft', label: 'The shaft', approx: true, text: 'The upper shaft climbs past 200 m. Cranes now ride the guides of the central lift.' },
  { day: dayOf(1889, 3, 31), id: 'done', label: 'Completion', text: 'Gustave Eiffel climbs the 1,710 steps and raises the French flag at the top: 312 m, the tallest structure in the world.' },
  { day: dayOf(1889, 5, 15), id: 'open', label: 'Opening', text: 'The Exposition Universelle opens; the tower welcomes its first visitors (the lifts from June).' },
];
export const END = dayOf(1889, 5, 15);

// Height reached by the iron at a given day (keyframes; the in-between
// heights are estimates from dated photographs).
export const HEIGHT_KEYS = [
  [dayOf(1887, 7, 1), 0],
  [dayOf(1887, 8, 25), 26],
  [dayOf(1887, 12, 7), DIM.floor1],
  [dayOf(1888, 1, 20), DIM.floor1 + 4],
  [dayOf(1888, 5, 15), 85],
  [dayOf(1888, 8, 14), DIM.floor2],
  [dayOf(1888, 10, 1), 150],
  [dayOf(1888, 12, 1), 200],
  [dayOf(1889, 2, 1), 250],
  [dayOf(1889, 3, 5), DIM.floor3],
  [dayOf(1889, 3, 25), DIM.top],
  [dayOf(1889, 3, 31), DIM.flag],
];
export function heightAtDay(day) {
  const K = HEIGHT_KEYS;
  if (day <= K[0][0]) return 0;
  for (let i = 1; i < K.length; i++) if (day <= K[i][0]) { const [d0, h0] = K[i - 1], [d1, h1] = K[i]; return h0 + ((day - d0) / (d1 - d0)) * (h1 - h0); }
  return K[K.length - 1][1];
}
export function dayAtHeight(h) {
  const K = HEIGHT_KEYS;
  if (h <= 0) return K[0][0];
  for (let i = 1; i < K.length; i++) if (h <= K[i][1]) { const [d0, h0] = K[i - 1], [d1, h1] = K[i]; return d0 + ((h - h0) / (h1 - h0)) * (d1 - d0); }
  return K[K.length - 1][0];
}
