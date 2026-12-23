// Build src/data/countryCentroids.json: one [longitude, latitude] point per
// ISO 3166-1 alpha-2 code, used to draw routes on the map.
//
// Run: node scripts/build-centroids.mjs
// Geometry: world-atlas (Natural Earth), finest file first so small states
// such as Malta and Liechtenstein get a point. For countries with distant
// territories, the point is the centre of the largest landmass, so France
// is placed in Europe rather than pulled toward French Guiana.
// Country codes come from the backend's app/knowledge_base/countries.json.
// This file is geography only; it carries no legal classification.
import { readFile, writeFile } from 'node:fs/promises';
import { geoArea, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';

const load = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const countries = (await load('../../app/knowledge_base/countries.json')).countries;
const atlases = await Promise.all(['10m', '50m', '110m'].map((size) => load(`../node_modules/world-atlas/countries-${size}.json`)));

function mainPoint(geometry) {
  if (geometry.type !== 'MultiPolygon') return geoCentroid(geometry);
  const parts = geometry.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }));
  const largest = parts.reduce((best, part) => (geoArea(part) > geoArea(best) ? part : best));
  return geoCentroid(largest);
}

const byNumeric = new Map();
for (const topology of atlases) {
  for (const item of feature(topology, topology.objects.countries).features) {
    if (item.id && item.geometry && !byNumeric.has(item.id)) byNumeric.set(item.id, mainPoint(item.geometry));
  }
}

const output = {};
const missing = [];
for (const country of countries) {
  const point = byNumeric.get(country.numeric);
  if (point) output[country.code] = point.map((value) => Math.round(value * 100) / 100);
  else missing.push(country.code);
}
await writeFile(new URL('../src/data/countryCentroids.json', import.meta.url), `${JSON.stringify(output)}\n`);
console.log(`Wrote ${Object.keys(output).length} centroids. No geometry for: ${missing.join(', ')}`);
