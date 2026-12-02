// Street names that are renamings, so the map does not write today's name on the streets of 1950.
// Source: Wikipedia, "List of former Atlanta street names" (fetched 1 December 2026), which takes
// most from Franklin Garrett, Atlanta and Environs (1954), and the city council's resolutions.
//   was:   the former name (shown before `since`)
//   since: the year of the renaming where the source gives it; without it the former name is not
//          shown and the street goes unnamed in the years before today (when it took today's name
//          is not recorded)
// Also unnamed before today: streets named for a person or event of recent decades that the list
// does not cover (the list says these renamings are known by the full name).
// Keys are today's names as OpenStreetMap writes them, without the quarter (Northwest, ...).
export const RENAMED = {
  'Joseph E. Boone Boulevard': { was: 'Simpson Street', since: 2008 },
  'John Portman Boulevard': { was: 'Harris Street', since: 2011 },
  'Park Avenue West': { was: 'Foundry Street', since: 2001 },
  'Andrew J. Hairston Place': { was: 'Newport Street', since: 2014 },
  'Courtland Street': { was: 'North Collins Street', since: 1886 },
  'Ted Turner Drive': { was: 'Spring Street' },
  'Ivan Allen Junior Boulevard': { was: 'Simpson Street' },
  'Andrew Young International Boulevard': { was: 'Cain Street' },
  'Donald Lee Hollowell Parkway': { was: 'Bankhead Avenue' },
  'Martin Luther King Junior Drive': { was: 'Hunter Street' },
  'Martin Luther King Jr Drive': { was: 'Hunter Street' },
  'Martin Luther King Jr. Drive': { was: 'Hunter Street' },
  'North Martin Luther King Junior Drive': { was: 'Hunter Street' },
  'John Wesley Dobbs Avenue': { was: 'Houston Street' },
  'Jesse Hill Junior Drive': { was: 'Butler Street' },
  'James P Brawley Drive': { was: 'Chestnut Street' },
  'Ralph McGill Boulevard': { was: 'Forrest Avenue' },
  'Joseph E. Lowery Boulevard': { was: 'Ashby Street' },
  'Peachtree Center Avenue': { was: 'Ivy Street' },
  'Central Park Place': { was: 'Bedford Place' },
  'Washington Street': { was: 'South Collins Street' },
  'Trinity Avenue': { was: 'Peters Street' },
  'Memorial Drive': { was: 'Fair Street' },
  'Hank Aaron Drive': { was: 'Capitol Avenue' },
  'Ralph David Abernathy Boulevard': { was: 'Gordon Street' },
  'Metropolitan Parkway': { was: 'Stewart Avenue' },
  'Hosea L. Williams Drive': { was: 'Boulevard Drive' },
  'Student Nonviolent Coordinating Committee Way': { was: 'Raymond Street', since: 2010 },
  // named for people and events of recent decades; not on the list
  'Bobby Dodd Way': {}, 'Ferst Drive': {}, 'Centennial Olympic Park Drive': {}, 'Atlanta Student Movement Boulevard': {},
  'Shirley Clarke Franklin Boulevard': {}, 'Cameron Madison Alexander Boulevard': {}, 'Uncle Heinie Way': {},
};

const QUARTER = / (Northwest|Northeast|Southwest|Southeast)$/;
// the renaming record for a street, and its quarter to put back on the old name
export function renamed(name) {
  const m = QUARTER.exec(name);
  const r = RENAMED[name.replace(QUARTER, '')];
  return r ? { ...r, quarter: m ? m[0] : '' } : null;
}

// Names the Sanborn sheets of 1911 write on streets still there (tools/gen_sanborn.py, the
// sheets' `streets`, and the crossings each sheet was fitted on, its `ctrl`), without the quarter and without a leading West/East. Today's other streets
// are drawn in every year where nothing says otherwise (guidebook 11.1), but what they were called
// then (or whether they were there) is not recorded: their names are not written before
// UNNAMED_UNTIL. A stop-gap, not a date: it keeps Tech Parkway off the field of 1885.
export const ON_SANBORN = new Set(['Plum Street', 'Third Street', 'Kimball Street', 'Hemphill Avenue', 'Williams Street',
  'Nesbit Street', 'Ellis Alley', 'Gresham Street', 'Venable Street', 'Orchard Avenue', 'McAfee Street', 'Fowler Street',
  'Lovejoy Street', 'Orme Street', 'Linden Avenue', 'Lizas Alley', 'Merritts Avenue', 'Linden Way', 'Moody Place',
  'Baltimore Place', 'Spring Street', 'Cherry Street', 'North Avenue', 'Luckie Street', 'Pine Street']);
export const UNNAMED_UNTIL = 1950;
export const onSanborn = (name) => ON_SANBORN.has(name.replace(QUARTER, '').replace(/^(West|East) /, ''));
