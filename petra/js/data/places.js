// Points of interest. Their positions come from the layout (resolvePlaces),
// since the façades are fitted to the rock when the scene is built.
export const GROUPS = [
  { id: 'way', name: 'The way in' },
  { id: 'tombs', name: 'Tombs and façades' },
  { id: 'city', name: 'The city' },
  { id: 'heights', name: 'The heights' },
];

export const PLACES = [
  { id: 'obelisk', name: 'Obelisk Tomb', group: 'way', kind: 'tomb', prio: 2, anchor: 'obelisk', dy: 16, dist: 70,
    desc: 'Two tombs one above the other on the way to the Siq: the Obelisk Tomb, with four obelisks and a niche, over the Bab as-Siq Triclinium, a banqueting hall for the dead.',
    facts: [['Built', '1st century BCE–1st CE'], ['Obelisks', 'about 7 m']] },
  { id: 'siq', name: 'The Siq', group: 'way', kind: 'passage', prio: 1, anchor: 'siq', dy: 50, dist: 160,
    desc: 'A crack through the sandstone, 1.2 km long, 3 to 12 m wide and up to 80 m deep: the main way into Petra. Channels cut along its walls brought water to the city.',
    facts: [['Length', 'about 1.2 km'], ['Width', '3–12 m'], ['Walls', 'up to 80 m']] },
  { id: 'treasury', name: 'Al-Khazneh, “the Treasury”', group: 'tombs', kind: 'pyramid', prio: 1, anchor: 'treasury', dy: 22, dist: 75,
    desc: 'The façade that greets you at the end of the Siq: two storeys of columns, a round tholos between broken pediments, 39 m high, carved from the top down. Probably the tomb of King Aretas IV (9 BCE–40 CE); the name comes from a legend of treasure in the urn.',
    facts: [['Height', '39.1 m'], ['Width', '25.3 m'], ['Built', 'about 1st century CE']] },
  { id: 'facades', name: 'Street of Façades', group: 'tombs', kind: 'tomb', prio: 2, anchor: 'street', dy: 10, dist: 90,
    desc: 'Rows of tombs along the Outer Siq, crowned with crow-steps or double cornices: the older Nabataean style, before the classical façades.',
    facts: [['Tombs', 'more than 40']] },
  { id: 'theatre', name: 'Theatre', group: 'city', kind: 'temple', prio: 1, anchor: 'theatre', dy: 14, dist: 130,
    desc: 'Cut into the mountainside in the 1st century CE, slicing through older tombs whose chambers still gape above the seats: 45 rows in three bands for some 7,000 people.',
    facts: [['Rows', '45'], ['Seats', 'about 7,000–8,500']] },
  { id: 'urn', name: 'Urn Tomb', group: 'tombs', kind: 'tomb', prio: 1, anchor: 'urn', dy: 16, dist: 95,
    desc: 'The first of the Royal Tombs, high on its terrace over two storeys of vaults. The hall inside, 18 by 20 m, shows the rock’s bands of colour; in 446 CE it became a church.',
    facts: [['Hall', '18.7 × 20 m'], ['Church', '446 CE']] },
  { id: 'silk', name: 'Silk Tomb', group: 'tombs', kind: 'tomb', prio: 2, anchor: 'silk', dy: 10, dist: 55,
    desc: 'A small façade famous for its rock, swirled in rose, white, yellow and blue-grey.' },
  { id: 'corinthian', name: 'Corinthian Tomb', group: 'tombs', kind: 'tomb', prio: 2, anchor: 'corinthian', dy: 14, dist: 80,
    desc: 'Its upper storey repeats the Treasury’s tholos and broken pediments, much eroded.' },
  { id: 'palace', name: 'Palace Tomb', group: 'tombs', kind: 'tomb', prio: 2, anchor: 'palace', dy: 22, dist: 120,
    desc: 'The widest façade in Petra, three storeys of columns and pilasters, its top corner built up in masonry where the cliff ran out.',
    facts: [['Width', 'about 49 m']] },
  { id: 'street', name: 'Colonnaded Street', group: 'city', kind: 'temple', prio: 1, anchor: 'colonnade', dy: 6, dist: 120,
    desc: 'The city’s main street along the Wadi Musa, paved and lined with colonnades and shops; repaved after Rome annexed Petra in 106 CE.' },
  { id: 'greattemple', name: 'Great Temple', group: 'city', kind: 'temple', prio: 2, anchor: 'greattemple', dy: 18, dist: 140,
    desc: 'The largest freestanding building in Petra: a colonnaded lower court, stairs up to a temple with columns 15 m high, later given a small theatre inside.' },
  { id: 'qasr', name: 'Qasr al-Bint', group: 'city', kind: 'temple', prio: 1, anchor: 'qasr', dy: 18, dist: 120,
    desc: 'The city’s main temple, probably of Dushara, at the end of its sacred precinct; its walls still stand some 23 m high. Its altar faced the precinct.',
    facts: [['Plan', '32 × 32 m'], ['Height', 'about 23 m']] },
  { id: 'gate', name: 'Temenos Gate', group: 'city', kind: 'temple', prio: 3, anchor: 'gate', dy: 10, dist: 70,
    desc: 'A triple gateway between the street and the sacred precinct of Qasr al-Bint.' },
  { id: 'highplace', name: 'High Place of Sacrifice', group: 'heights', kind: 'chamber', prio: 2, anchor: 'highplace', dy: 4, dist: 70,
    desc: 'A court levelled on the summit of Jabal al-Madhbah, with a raised table and an altar cut from the rock, over the whole valley.' },
  { id: 'monastery', name: 'Ad Deir, “the Monastery”', group: 'heights', kind: 'pyramid', prio: 1, anchor: 'monastery', dy: 26, dist: 150,
    desc: 'Up some 800 steps, the largest of the classical façades: 47 m wide and 48 m high, its urn alone about 9 m. Inside, one hall with an altar niche; probably a temple or a meeting place for a deified king.',
    facts: [['Height', '48.3 m'], ['Width', '47 m'], ['Steps', 'about 800']] },
];

// compass heading (degrees from north) of a direction in x (east) / z (south)
const heading = (nx, nz) => (Math.atan2(nx, -nz) * 180) / Math.PI;

export function resolvePlaces(L, terrain) {
  const F = L.facades;
  const midSiq = L.siqMid;
  const anchors = {
    obelisk: F.obelisk, treasury: F.treasury, urn: F.urn, silk: F.silk, corinthian: F.corinthian, palace: F.palace, monastery: F.monastery,
    street: L.street[5], highplace: { ...F.highplace, nx: 0.6, nz: 0.8 },
    siq: { cx: midSiq.x, cz: midSiq.z, base: terrain.heightAt(midSiq.x, midSiq.z), nx: midSiq.tz, nz: -midSiq.tx },
    theatre: { cx: L.theatre.cx, cz: L.theatre.cz, base: L.theatre.y, nx: -L.theatre.ax, nz: -L.theatre.az },
    colonnade: { cx: -795, cz: -786, base: terrain.heightAt(-795, -786), nx: 0.3, nz: -0.95 },
    greattemple: { cx: -807, cz: -700, base: terrain.heightAt(-807, -760) + 7, nx: 0, nz: -1 },
    qasr: { cx: -1047, cz: -797, base: terrain.heightAt(-1047, -797), nx: 0, nz: -1 },
    gate: { cx: -946, cz: -800, base: terrain.heightAt(-946, -800), nx: 0.3, nz: -0.95 },
  };
  for (const p of PLACES) {
    const A = anchors[p.anchor];
    if (!A) continue;
    p.world = [A.cx + (A.nx || 0) * 2, A.base + p.dy, A.cz + (A.nz || 0) * 2];
    p.view = { dist: p.dist, yaw: heading(A.nx ?? 0, A.nz ?? 1), pitch: 12 };
  }
}
