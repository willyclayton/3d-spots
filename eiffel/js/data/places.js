// Points of interest, in world coordinates (computed from the tower frame:
// a towards the Trocadéro, b across). A place may carry a `day`: choosing
// it sets the build clock to that date, so the view shows the stage it is
// about.
import { toWorldT, RIVER } from '../terrain.js';
import { DIM, dayOf } from './site.js';
import { W, I, PILLARS } from '../profile.js';

const at = (a, y, b) => { const [x, z] = toWorldT(a, b); return [x, y, z]; };
// compass heading (degrees, 0 = from the north) from which to look at tower-frame point (a, b)
const from = (a, b) => { const [x, z] = toWorldT(a, b); return (Math.atan2(x, -z) * 180) / Math.PI; };
const pil = (id) => PILLARS.find((p) => p.id === id);
const pillarAt = (id, h) => { const p = pil(id), m = (W(h) + I(h)) / 2; return at(p.sx * m, h, p.sz * m); };

export const GROUPS = [
  { id: 'tower', name: 'The tower' },
  { id: 'build', name: 'How it was built' },
  { id: 'around', name: 'Paris, 1889' },
];

export const PLACES = [
  {
    id: 'tower', name: 'The Eiffel Tower', group: 'tower', kind: 'pyramid', prio: 1,
    world: at(0, 170, 0), view: { dist: 480, yaw: from(-1, 1), pitch: 14, ty: -60 }, day: dayOf(1889, 5, 15),
    desc: 'Built for the Exposition Universelle of 1889, the centenary of the French Revolution, by Gustave Eiffel’s company to a design by his engineers Maurice Koechlin and Émile Nouguier, with the architect Stephen Sauvestre. It took two years, two months and five days. At 312 m with its flagpole it was the tallest structure in the world until 1930.',
    facts: [['Built', '26 January 1887 – 31 March 1889'], ['Height', '312.27 m in 1889 (330 m today)'], ['Iron', '7,300 tonnes of puddled iron'], ['Parts', '18,038, joined by 2.5 million rivets'], ['Drawings', '5,300 workshop drawings'], ['Workforce', '150 in the Levallois-Perret works, 150–300 on site']],
  },
  {
    id: 'north-pillar', name: 'North pillar', group: 'tower', kind: 'temple', prio: 2,
    world: pillarAt('north', 22), view: { dist: 90, yaw: from(1, 2), pitch: 10 },
    desc: 'Each pillar is a square of four great columns, braced on every face by crossed lattice girders and tied by belts. The north and west pillars stand nearest the Seine, on wet ground: their foundations had to be dug with compressed-air caissons. In 1889 an Otis lift climbed the curve of this pillar to the second floor.',
  },
  {
    id: 'east-pillar', name: 'East pillar', group: 'tower', kind: 'temple', prio: 3,
    world: pillarAt('east', 22), view: { dist: 90, yaw: from(-1, 2), pitch: 10 },
    desc: 'On the Champ de Mars side the ground is firmer: the foundations are concrete and masonry on compacted gravel a few metres down. In 1889 the east and west pillars had lifts by Roux, Combaluzier and Lepape.',
  },
  {
    id: 'arches', name: 'The arches', group: 'tower', kind: 'temple', prio: 3,
    world: at(W(48), 46, 0), view: { dist: 120, yaw: from(1, 0), pitch: 8 },
    desc: 'The great arches under the first floor carry nothing: they were added by the architect Stephen Sauvestre to make the base read as a monumental gateway to the Exposition. Above them, round the first floor, the names of 72 French scientists and engineers are written in gold.',
  },
  {
    id: 'floor1', name: 'First floor', group: 'tower', kind: 'chamber', prio: 2,
    world: at(0, DIM.floor1 + 4, W(54)), view: { dist: 110, yaw: from(-0.4, 1), pitch: 20 }, day: dayOf(1889, 5, 15),
    walk: { local: at(W(54) - 6, DIM.floor1, 0), yaw: 0 },
    desc: 'At 57.6 m, a platform round a great square opening, carried by girders 7 m deep. In 1889 four restaurants stood on it, one on each side.',
    facts: [['Height', '57.63 m'], ['Side', '70.69 m (on the outer columns)'], ['Area', 'about 4,400 m²']],
  },
  {
    id: 'floor2', name: 'Second floor', group: 'tower', kind: 'chamber', prio: 2,
    world: at(0, DIM.floor2 + 3, W(114)), view: { dist: 90, yaw: from(-0.4, 1), pitch: 18 }, day: dayOf(1889, 5, 15),
    walk: { local: at(W(114) - 4, DIM.floor2, 0), yaw: 0 },
    desc: 'At 115.7 m the four pillars, still separate, carry the second platform. From here a vertical lift by Léon Edoux rose to the top in two stages, changing at a landing halfway up, and a spiral staircase wound round its guides.',
    facts: [['Height', '115.73 m'], ['Completed', '14 August 1888']],
  },
  {
    id: 'floor3', name: 'Third floor', group: 'tower', kind: 'chamber', prio: 2,
    world: at(0, DIM.floor3 + 2, 0), view: { dist: 60, yaw: from(-1, 1), pitch: 20 }, day: dayOf(1889, 5, 15),
    walk: { local: at(6, DIM.floor3 + 3.1, 6), yaw: 45 },
    desc: 'A glazed room 16.5 m square at 276 m, and a terrace on its roof. Above it, four lattice ribs rise to the lantern at the top. Eiffel kept a small apartment up here.',
    facts: [['Height', '276.13 m'], ['Side', '18.65 m']],
  },
  {
    id: 'top', name: 'The lantern and the flag', group: 'tower', kind: 'temple', prio: 3,
    world: at(0, 300, 0), view: { dist: 45, yaw: from(-1, 1), pitch: 10 }, day: dayOf(1889, 4, 2),
    desc: 'On 31 March 1889 Gustave Eiffel climbed the 1,710 steps to the top with a small party of officials and workers and raised a French flag on the pole, 312 m above the Champ de Mars. The lantern below it carried a beacon for the Exposition.',
  },
  {
    id: 'foundations', name: 'Foundations and caissons', group: 'build', kind: 'tomb', prio: 2,
    world: pillarAt('north', 2), view: { dist: 80, yaw: from(2, -1), pitch: 30 }, day: dayOf(1887, 4, 20),
    desc: 'Each pillar stands on four masonry blocks, one under each column: sixteen in all, finished in five months. On the Seine side water was met close to the surface, so iron caissons were sunk, with compressed air pumped in to keep the water out while men dug beneath them.',
    facts: [['Begun', '26 January 1887'], ['Finished', '30 June 1887']],
  },
  {
    id: 'scaffolds', name: 'The scaffolds', group: 'build', kind: 'tomb', prio: 2,
    world: pillarAt('south', 22), view: { dist: 110, yaw: from(-1, 0.6), pitch: 12 }, day: dayOf(1887, 11, 25),
    desc: 'The pillars lean in over empty space, so as they rose they were propped by twelve timber scaffolds 30 m high, and then the first-floor girders were assembled on four scaffolds 45 m high. Sand boxes and hydraulic jacks under the pillars let the engineers move each one to bring the girders together to the millimetre.',
  },
  {
    id: 'cranes', name: 'Creeper cranes', group: 'build', kind: 'tomb', prio: 3,
    world: pillarAt('west', 80), view: { dist: 60, yaw: from(1, -1.5), pitch: 6 }, day: dayOf(1888, 5, 20),
    desc: 'Above the first floor, small steam cranes crept up the inclined tracks laid for the lifts inside each pillar, lifting the parts as the tower grew; above the second floor they climbed the guides of the central lift. Every part arrived drilled and ready, so that on site the work was mostly riveting.',
  },
  {
    id: 'junction', name: 'The junction', group: 'build', kind: 'tomb', prio: 3,
    world: at(W(54), 54, 0), view: { dist: 95, yaw: from(1, 0.5), pitch: 10 }, day: dayOf(1887, 12, 10),
    desc: 'On 7 December 1887 the great girders of the first floor met over the scaffolds and joined the four pillars into one structure.',
  },
  {
    id: 'pont-iena', name: 'Pont d’Iéna', group: 'around', kind: 'temple', prio: 2,
    world: at((RIVER.a0 + RIVER.a1) / 2, 2, 0), view: { dist: 170, yaw: from(0.4, 1), pitch: 14 },
    desc: 'A stone bridge of five arches, opened in 1814 and named after Napoleon’s victory at Jena. The tower stands on its axis, between the Champ de Mars and the Trocadéro.',
  },
  {
    id: 'trocadero', name: 'Palais du Trocadéro', group: 'around', kind: 'temple', prio: 1,
    world: at(700, 70, 0), view: { dist: 260, yaw: from(-1, 0.3), pitch: 12 },
    desc: 'Built for the Exposition of 1878 on the Chaillot hill: a great rotunda between two towers, with curved wings embracing the gardens. It was replaced by the Palais de Chaillot for the Exposition of 1937.',
  },
  {
    id: 'galerie', name: 'Galerie des Machines', group: 'around', kind: 'temple', prio: 2,
    world: at(-925, 30, 0), view: { dist: 330, yaw: from(1, 0.5), pitch: 15 }, day: dayOf(1889, 5, 15),
    desc: 'The other iron marvel of 1889: a hall 420 m long spanned by three-hinged arches 115 m wide, with no column inside. It stood at the far end of the Champ de Mars until it was demolished in 1910.',
  },
  {
    id: 'champ', name: 'Champ de Mars', group: 'around', kind: 'temple', prio: 3,
    world: at(-300, null, 0), view: { dist: 240, yaw: from(0.3, 1), pitch: 20 },
    desc: 'The old parade ground of the École Militaire, the site of the Exposition. The tower was its entrance: visitors passed beneath it to the palaces of the Exposition laid out along the Champ de Mars.',
  },
];
