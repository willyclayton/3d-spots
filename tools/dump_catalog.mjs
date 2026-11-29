// Print a spot's building catalogue as JSON (for the map tools): the dates
// from sources only (no map-derived dates), with the outlines of lost buildings.
//
// Usage:  node tools/dump_catalog.mjs gatech > catalog.json
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = process.argv[2] || 'gatech';
const { buildCatalog } = await import(pathToFileURL(path.join(root, site, 'js', 'catalog.js')));
const osm = JSON.parse(fs.readFileSync(path.join(root, site, 'data', 'osm.json')));
const recs = buildCatalog(osm, { heightAt: () => 0 }, null);
const out = recs.filter((r) => !r.techwood && !r.schematic).map((r) => ({
  id: r.id, partOf: r.partOf || null, name: r.name, num: r.num, campus: r.campus, built: r.built, gone: r.gone,
  undated: !!r.undated, seenBy: r.seenBy, nbhd: r.nbhd || '', lost: !!r.lost, cx: Math.round(r.cx), cz: Math.round(r.cz),
  area: Math.round(r.area), ring: r.lost ? r.polys[0][0].map(([x, z]) => [Math.round(x), Math.round(z)]) : undefined,
}));
process.stdout.write(JSON.stringify(out));
