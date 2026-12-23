import { geoInterpolate } from 'd3-geo';
import type { AssessmentSummary } from '../../types/models';
import { routePoint, type CountryLookup } from '../../utils/countries';
import { SIGNAL_ORDER, type RouteSignal } from './signals';

export type LonLat = [number, number];
export type GlobeRoute = { id: string; from: LonLat; to: LonLat; signal: RouteSignal; label: string; count: number };

/**
 * Example geography shown only when nothing is saved yet. These carry no
 * legal signal: they are drawn in a neutral colour and labelled "Illustrative".
 */
export const ILLUSTRATIVE_PAIRS: Array<[string, string]> = [
  ['DE', 'US'], ['FR', 'IN'], ['IE', 'BR'], ['NL', 'SG'], ['SE', 'JP'], ['ES', 'ZA'], ['IT', 'AU'],
];

const rank = (signal: RouteSignal) => (signal === 'illustrative' || signal === 'draft' ? 99 : SIGNAL_ORDER.indexOf(signal));

/** One route per exporter → destination pair; repeated pairs keep the most serious signal. */
export function buildGlobeRoutes(items: AssessmentSummary[], lookup: CountryLookup): { routes: GlobeRoute[]; illustrative: boolean } {
  const byPair = new Map<string, GlobeRoute>();
  for (const item of items) {
    const from = routePoint(item.exporter_country, lookup);
    const to = routePoint(item.destination_country, lookup);
    if (!from || !to) continue;
    const fromName = lookup.label(item.exporter_country);
    const toName = lookup.label(item.destination_country);
    const key = `${fromName}>${toName}`;
    const existing = byPair.get(key);
    if (existing) {
      existing.count += 1;
      if (rank(item.review_signal) < rank(existing.signal)) existing.signal = item.review_signal;
    } else byPair.set(key, { id: key, from, to, signal: item.review_signal, label: `${fromName} to ${toName}`, count: 1 });
  }
  if (byPair.size || items.length) return { routes: [...byPair.values()], illustrative: false };
  const routes = ILLUSTRATIVE_PAIRS.flatMap(([a, b]) => {
    const from = routePoint(a, lookup); const to = routePoint(b, lookup);
    return from && to ? [{ id: `${a}>${b}`, from, to, signal: 'illustrative' as const, label: `${lookup.label(a)} to ${lookup.label(b)}`, count: 0 }] : [];
  });
  return { routes, illustrative: true };
}

/** Where the globe should face to show a route: the great-circle midpoint. */
export function routeFocus(from?: LonLat, to?: LonLat): LonLat | undefined {
  if (from && to) return geoInterpolate(from, to)(0.5) as LonLat;
  return from ?? to;
}
