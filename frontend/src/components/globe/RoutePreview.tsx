import { useMemo } from 'react';
import { useWatch, type Control, type FieldValues } from 'react-hook-form';
import { useCountryLookup } from '../../hooks/useCountries';
import { routePoint } from '../../utils/countries';
import { Globe } from './Globe';
import { routeFocus, type GlobeRoute } from './routes';
import { DRAFT } from './signals';

/** Small globe beside the form that turns to the countries as they are chosen. */
export function RoutePreview({ control }: { control: Control<FieldValues> }) {
  const [exporter, destination] = useWatch({ control, name: ['exporter_country', 'destination_country'] }) as [string?, string?];
  const lookup = useCountryLookup();
  const from = routePoint(exporter, lookup); const to = routePoint(destination, lookup);
  const fromName = from ? lookup.label(exporter) : undefined; const toName = to ? lookup.label(destination) : undefined;
  const routes = useMemo<GlobeRoute[]>(() => (from && to ? [{ id: 'draft', from, to, signal: 'draft', label: `${fromName} to ${toName}`, count: 0 }] : []), [from?.join(), to?.join(), fromName, toName]); // eslint-disable-line react-hooks/exhaustive-deps
  const labels = [from && fromName ? { at: from, text: fromName } : null, to && toName ? { at: to, text: toName } : null].filter((x): x is { at: [number, number]; text: string } => Boolean(x));
  const summary = fromName && toName ? `Globe turned to the route from ${fromName} to ${toName}.` : fromName || toName ? `Globe turned to ${fromName ?? toName}.` : 'Globe. Choose the exporter and destination countries to see the route.';
  return <div className="route-preview">
    <Globe variant="panel" routes={routes} focus={routeFocus(from, to)} labels={labels} summary={summary} />
    <p className="route-preview-caption"><i style={{ background: DRAFT.colour }} aria-hidden="true" />{fromName && toName ? `${fromName} to ${toName}: not assessed yet` : 'Your route appears here as you choose countries'}</p>
  </div>;
}
