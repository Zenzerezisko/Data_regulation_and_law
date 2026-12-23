import { useEffect, useMemo, useRef } from 'react';
import { geoEqualEarth, geoGraticule10, geoInterpolate, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, zoomIdentity } from 'd3-zoom';
import { feature } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import topology from 'world-atlas/countries-110m.json';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAssessmentList } from '../../hooks/useAssessments';
import { routePoint } from '../../utils/countries';
import { useCountryLookup } from '../../hooks/useCountries';
import { GlobeLegend } from '../globe/GlobeLegend';
import { SIGNALS, SIGNAL_ORDER } from '../globe/signals';
import type { AssessmentSummary } from '../../types/models';

const width = 900; const height = 440;
type Placed = { item: AssessmentSummary; from: [number, number]; to: [number, number] };

/** Flat, zoomable map: one clickable line per saved assessment, coloured by the server's review signal. */
export function TransferAtlas() {
  const svgRef = useRef<SVGSVGElement>(null);
  const navigate = useNavigate();
  const list = useAssessmentList(0, 100);
  const typedTopology = topology as unknown as Topology;
  const shapes = useMemo(() => feature(typedTopology, typedTopology.objects.countries as never) as unknown as { features: Array<{ type: string; geometry: unknown }> }, []);
  const projection = useMemo(() => geoEqualEarth().fitExtent([[12, 14], [width - 12, height - 14]], { type: 'Sphere' } as never), []);
  const path = useMemo(() => geoPath(projection), [projection]);
  const countries = useCountryLookup();
  const items = list.data?.items ?? [];
  // Most serious last, so it is drawn on top.
  const placed = items
    .map((item) => ({ item, from: routePoint(item.exporter_country, countries), to: routePoint(item.destination_country, countries) }))
    .filter((route): route is Placed => Boolean(route.from && route.to))
    .sort((a, b) => SIGNAL_ORDER.indexOf(b.item.review_signal) - SIGNAL_ORDER.indexOf(a.item.review_signal));
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.review_signal] = (counts[item.review_signal] ?? 0) + 1;

  const zoomRef = useRef(zoom<SVGSVGElement, unknown>());
  useEffect(() => {
    const node = svgRef.current; if (!node) return;
    const svg = select(node); const layer = svg.select<SVGGElement>('.zoom-layer');
    const behavior = zoomRef.current.scaleExtent([1, 6]).on('zoom', (event) => layer.attr('transform', event.transform.toString()));
    svg.call(behavior);
    return () => { svg.on('.zoom', null); };
  }, []);
  const zoomBy = (amount: number) => { if (svgRef.current) zoomRef.current.scaleBy(select(svgRef.current), amount); };
  const pan = (x: number, y: number) => { if (svgRef.current) zoomRef.current.translateBy(select(svgRef.current), x, y); };
  const reset = () => { if (svgRef.current) zoomRef.current.transform(select(svgRef.current), zoomIdentity); };
  const keys: Record<string, () => void> = { '+': () => zoomBy(1.25), '=': () => zoomBy(1.25), '-': () => zoomBy(0.8), ArrowLeft: () => pan(24, 0), ArrowRight: () => pan(-24, 0), ArrowUp: () => pan(0, 24), ArrowDown: () => pan(0, -24) };

  return <div className="atlas-wrap">
    <div className="atlas-toolbar"><span>Drag to move, scroll or use the buttons to zoom. Select a line to open its assessment.</span><div><button className="icon-button" onClick={() => zoomBy(1.35)} aria-label="Zoom in"><ZoomIn size={15} /></button><button className="icon-button" onClick={() => zoomBy(0.74)} aria-label="Zoom out"><ZoomOut size={15} /></button><button className="icon-button" onClick={reset} aria-label="Reset map"><RotateCcw size={14} /></button></div></div>
    <svg ref={svgRef} className="atlas-svg" viewBox={`0 0 ${width} ${height}`} role="group" aria-label="World map with one line per saved assessment" tabIndex={0} onKeyDown={(event) => { if (event.target === event.currentTarget) keys[event.key]?.(); }}>
      <rect width={width} height={height} className="atlas-ocean" />
      <g className="zoom-layer">
        <path className="atlas-graticule" d={path(geoGraticule10()) ?? ''} />
        {shapes.features.map((country, index) => <path key={index} className="country-shape" d={path(country as never) ?? ''} />)}
        {placed.map(({ item, from, to }) => {
          const interpolate = geoInterpolate(from, to);
          const points = Array.from({ length: 41 }, (_, i) => projection(interpolate(i / 40))).filter(Boolean) as [number, number][];
          const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
          const style = SIGNALS[item.review_signal];
          const [start, end] = [projection(from), projection(to)];
          const label = `${countries.label(item.exporter_country)} to ${countries.label(item.destination_country)}`;
          const open = () => navigate(`/assessments/${item.assessment_id}`);
          return <g key={item.assessment_id} className="route-group" role="button" tabIndex={0} aria-label={`Open ${item.vendor_name} assessment: ${label}, ${style.label}`} onClick={open} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } }}>
            <path d={d} className="route-hit" />
            <path d={d} className="route-arc" stroke={style.colour} strokeWidth={style.width + 0.6} strokeDasharray={style.dash.length ? style.dash.map((n) => n * 1.4).join(' ') : undefined} />
            <circle cx={start?.[0]} cy={start?.[1]} r="3.5" fill={style.colour} /><circle cx={end?.[0]} cy={end?.[1]} r="3.5" fill={style.colour} />
            <title>{item.vendor_name}: {label}. {style.label}</title>
          </g>;
        })}
      </g>
    </svg>
    {!placed.length && <div className="atlas-empty"><strong>{list.isLoading ? 'Loading routes' : items.length ? 'These assessments use countries the map cannot place yet' : 'No routes yet'}</strong>{!list.isLoading && !items.length && <span>Each saved assessment appears here as a line.</span>}</div>}
    <div className="atlas-caption"><GlobeLegend counts={counts} illustrative={false} /><span>{placed.length} of {items.length} assessments placed on the map</span></div>
  </div>;
}
