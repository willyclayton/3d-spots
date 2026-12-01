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
// --full: the catalogue as the site builds it (with the maps, photographs, lidar and the rest),
// every outline included, but without the inventory's changes (it is what gen_inventory.py
// reads; add --inventory to apply them, as the site does)
const full = process.argv.includes('--full');
const opt = (f) => { try { return JSON.parse(fs.readFileSync(path.join(root, site, 'data', f))); } catch (e) { return null; } };
const recs = full
  ? buildCatalog(osm, { heightAt: () => 0 }, opt('topo.json'), { survey: opt('atlsurvey.json') || {}, aerial: opt('aerial.json'), lidar: opt('lidar.json'), roofs: opt('roofs.json'), wiki: opt('wiki.json') || {}, factbook: opt('factbook.json'), inventory: process.argv.includes('--inventory') ? opt('inventory.json') : null })
  : buildCatalog(osm, { heightAt: () => 0 }, null);
if (full) {
  process.stdout.write(JSON.stringify(recs.map((r) => ({ id: r.id, partOf: r.partOf || '', name: r.name || '', num: r.num || '', campus: !!r.campus, built: r.built, gone: r.gone < 9999 ? r.gone : null,
    undated: !!r.undated, hidden: !!r.hidden, from: r.from, src: r.src || '', h: Math.round(r.h), cx: Math.round(r.cx), cz: Math.round(r.cz), area: Math.round(r.area),
    ring: r.polys[0][0].map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]) }))), () => process.exit(0));   // (exit once written: a pipe takes 64 KB at a time)
} else {
  const out = recs.filter((r) => !r.techwood && !r.schematic).map((r) => ({
    id: r.id, partOf: r.partOf || null, name: r.name, num: r.num, campus: r.campus, built: r.built, gone: r.gone,
    undated: !!r.undated, seenBy: r.seenBy, nbhd: r.nbhd || '', lost: !!r.lost, cx: Math.round(r.cx), cz: Math.round(r.cz),
    area: Math.round(r.area), ring: r.lost ? r.polys[0][0].map(([x, z]) => [Math.round(x), Math.round(z)]) : undefined,
  }));
  process.stdout.write(JSON.stringify(out));
}
