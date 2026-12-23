import { useEffect, useMemo, useRef, useState } from 'react';
import { geoInterpolate } from 'd3-geo';
import clsx from 'clsx';
import { landDots } from './landDots';
import { startLoop } from './loop';
import { isSmallScreen, useReducedMotion } from './motion';
import { styleOf } from './signals';
import type { GlobeRoute, LonLat } from './routes';

type Variant = 'hero' | 'ambient' | 'panel';
type Props = {
  routes: GlobeRoute[];
  /** Turn to face this point and stop spinning (e.g. the chosen countries). */
  focus?: LonLat;
  /** Country names drawn next to points, e.g. the two ends of a draft route. */
  labels?: Array<{ at: LonLat; text: string }>;
  variant?: Variant;
  /** Plain-language summary for screen readers; the canvas itself is decorative. */
  summary: string;
  className?: string;
};

const SETTINGS: Record<Variant, { step: number; phoneStep: number; fps: number; spin: number; fill: number }> = {
  hero: { step: 1.5, phoneStep: 2.6, fps: 60, spin: 4.5, fill: 0.94 },
  panel: { step: 2, phoneStep: 2.8, fps: 60, spin: 4, fill: 0.9 },
  ambient: { step: 2.2, phoneStep: 3.2, fps: 30, spin: 2.2, fill: 1.0 },
};
const DEG = Math.PI / 180;
const DEFAULT_VIEW = { lon: 12, lat: 24 }; // Europe in front: every route starts there
const ARC_STEPS = 48;

type Vec = [number, number, number];
const toVec = ([lon, lat]: LonLat): Vec => { const c = Math.cos(lat * DEG); return [c * Math.sin(lon * DEG), Math.sin(lat * DEG), c * Math.cos(lon * DEG)]; };
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Slowly turning dotted globe drawn on a canvas, with curved routes and pulses. */
export function Globe({ routes, focus, labels = [], variant = 'hero', summary, className }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ ...DEFAULT_VIEW });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const reduced = useReducedMotion();
  const small = useMemo(isSmallScreen, []);
  const settings = SETTINGS[variant];

  useEffect(() => {
    const node = wrapRef.current; if (!node) return;
    const measure = () => setSize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Great-circle points for each route, computed once per route list.
  const arcs = useMemo(() => routes.map((route) => {
    const interpolate = geoInterpolate(route.from, route.to);
    const points = Array.from({ length: ARC_STEPS + 1 }, (_, i) => toVec(interpolate(i / ARC_STEPS) as LonLat));
    const [a, b] = [points[0], points[ARC_STEPS]];
    const angle = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
    return { route, points, lift: 0.04 + 0.16 * Math.min(angle / Math.PI, 1), style: styleOf(route.signal) };
  }), [routes]);
  // Keyed by content, so a parent passing a new but equal array does not restart the loop.
  const labelKey = JSON.stringify(labels);
  const labelVecs = useMemo(() => labels.map((label) => ({ text: label.text, v: toVec(label.at) })), [labelKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [focusLon, focusLat] = focus ?? [];

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !size.w || !size.h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    canvas.width = Math.round(size.w * dpr); canvas.height = Math.round(size.h * dpr);
    const dots = landDots(small ? settings.phoneStep : settings.step);
    const radius = variant === 'ambient' ? Math.max(size.w, size.h) * 0.42 : (Math.min(size.w, size.h) / 2) * settings.fill;
    // The dimmed globe sits low and to the right, away from headings and text.
    const cx = variant === 'ambient' ? size.w * 0.82 : size.w / 2;
    const cy = variant === 'ambient' ? size.h * 0.7 : size.h / 2;
    let previous = 0;

    const draw = (time: number) => {
      const dt = previous ? Math.min((time - previous) / 1000, 0.1) : 0; previous = time;
      const v = view.current;
      if (focusLon !== undefined && focusLat !== undefined) {
        // Ease toward the chosen countries along the shortest way round.
        const ease = reduced ? 1 : Math.min(1, dt * 2.6);
        v.lon = wrap(v.lon + wrap(focusLon - v.lon) * ease);
        v.lat += (Math.max(-35, Math.min(50, focusLat)) - v.lat) * ease;
      } else if (!reduced) {
        v.lon = wrap(v.lon + settings.spin * dt);
        v.lat += (DEFAULT_VIEW.lat - v.lat) * Math.min(1, dt);
      }
      const yaw = -v.lon * DEG; const tilt = v.lat * DEG;
      const cY = Math.cos(yaw); const sY = Math.sin(yaw); const cT = Math.cos(tilt); const sT = Math.sin(tilt);
      // Rotate a unit vector into view space: x right, y up, z toward the viewer.
      const view3 = (x: number, y: number, z: number): Vec => {
        const x1 = x * cY + z * sY; const z1 = z * cY - x * sY;
        return [x1, y * cT - z1 * sT, y * sT + z1 * cT];
      };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.w, size.h);
      ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1b2c'; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = '#2a3f57'; ctx.stroke();

      // Land dots in three brightness bands: dimmer toward the edge.
      const dotSize = Math.max(1.1, radius / 230);
      const bands = [new Path2D(), new Path2D(), new Path2D()];
      for (let i = 0; i < dots.length; i += 3) {
        const [x, y, z] = view3(dots[i], dots[i + 1], dots[i + 2]);
        if (z <= 0.02) continue;
        bands[z > 0.6 ? 2 : z > 0.28 ? 1 : 0].rect(cx + x * radius - dotSize / 2, cy - y * radius - dotSize / 2, dotSize, dotSize);
      }
      ctx.fillStyle = '#8fa6bf';
      [0.28, 0.5, 0.78].forEach((alpha, band) => { ctx.globalAlpha = alpha; ctx.fill(bands[band]); });
      ctx.globalAlpha = 1;

      // Routes: arcs lifted off the surface, hidden where the globe is in front.
      for (const [index, arc] of arcs.entries()) {
        const screen = arc.points.map(([x, y, z], i) => {
          const k = 1 + arc.lift * Math.sin((Math.PI * i) / ARC_STEPS);
          const [vx, vy, vz] = view3(x, y, z);
          const hidden = vz < 0 && k * Math.hypot(vx, vy) < 1;
          return { x: cx + vx * radius * k, y: cy - vy * radius * k, hidden, front: vz > 0 };
        });
        ctx.strokeStyle = arc.style.colour; ctx.lineWidth = arc.style.width; ctx.setLineDash(arc.style.dash); ctx.lineCap = 'round';
        ctx.beginPath();
        screen.forEach((p, i) => { if (p.hidden) return; if (i === 0 || screen[i - 1].hidden) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = arc.style.colour;
        for (const end of [screen[0], screen[ARC_STEPS]]) if (end.front) { ctx.beginPath(); ctx.arc(end.x, end.y, 2.6, 0, Math.PI * 2); ctx.fill(); }
        if (!reduced) {
          // A pulse travels from exporter to destination, with a short fading tail.
          const head = ((time / 3600 + index * 0.37) % 1) * ARC_STEPS;
          for (let tail = 0; tail < 6; tail += 1) {
            const p = screen[Math.round(head - tail * 1.2)];
            if (!p || p.hidden) continue;
            ctx.globalAlpha = 1 - tail / 6; ctx.beginPath(); ctx.arc(p.x, p.y, 2.8 - tail * 0.3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      if (labelVecs.length) {
        ctx.font = '500 13px "Inter Variable", system-ui, sans-serif'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#0b1626'; ctx.fillStyle = '#efe9dc';
        for (const label of labelVecs) {
          const [x, y, z] = view3(...label.v);
          if (z <= 0.1) continue;
          const px = cx + x * radius + 8; const py = cy - y * radius;
          ctx.strokeText(label.text, px, py); ctx.fillText(label.text, px, py);
        }
      }
    };

    if (reduced) { draw(0); return; }
    return startLoop(draw, { fps: small ? 30 : settings.fps });
  }, [arcs, labelVecs, focusLon, focusLat, reduced, size, small, settings, variant]);

  return <figure ref={wrapRef} className={clsx('globe', `globe-${variant}`, className)} role="img" aria-label={summary}>
    <canvas ref={canvasRef} aria-hidden="true" style={{ width: size.w || '100%', height: size.h || '100%' }} />
  </figure>;
}
