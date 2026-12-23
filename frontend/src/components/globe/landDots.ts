import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import land from 'world-atlas/land-110m.json';

/** Unit vectors (x, y, z) of dots on land, packed in one array for speed. */
export type DotField = Float32Array;

const cache = new Map<number, DotField>();
const W = 720; const H = 360; // half-degree raster

/**
 * Dots spaced evenly on the sphere (wider longitude steps near the poles),
 * kept where a half-degree raster of world-atlas land is filled. Rasterising
 * once is far cheaper than a point-in-polygon test per dot.
 */
export function landDots(stepDegrees: number): DotField {
  const hit = cache.get(stepDegrees);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return new Float32Array();
  const topology = land as unknown as Topology;
  const shape = feature(topology, topology.objects.land as never);
  const projection = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); geoPath(projection, ctx)(shape as never); ctx.fill();
  const pixels = ctx.getImageData(0, 0, W, H).data;

  const out: number[] = [];
  const rad = Math.PI / 180;
  for (let lat = -58; lat <= 82; lat += stepDegrees) {
    const lonStep = stepDegrees / Math.max(Math.cos(lat * rad), 0.2);
    // Offset alternate rows so the dots form a soft hex pattern.
    const start = -180 + ((Math.round(lat / stepDegrees) % 2) * lonStep) / 2;
    for (let lon = start; lon < 180; lon += lonStep) {
      const x = Math.floor(((lon + 180) / 360) * W); const y = Math.floor(((90 - lat) / 180) * H);
      if (pixels[(y * W + x) * 4 + 3] < 128) continue;
      const c = Math.cos(lat * rad);
      out.push(c * Math.sin(lon * rad), Math.sin(lat * rad), c * Math.cos(lon * rad));
    }
  }
  const dots = new Float32Array(out);
  cache.set(stepDegrees, dots);
  return dots;
}
