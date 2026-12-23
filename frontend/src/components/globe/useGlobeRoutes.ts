import { useMemo } from 'react';
import { useAssessmentList } from '../../hooks/useAssessments';
import { useCountryLookup } from '../../hooks/useCountries';
import { buildGlobeRoutes } from './routes';
import { SIGNALS, type ReviewSignal } from './signals';

/** Routes and per-signal counts for the latest 100 saved assessments. */
export function useGlobeRoutes() {
  const query = useAssessmentList(0, 100);
  const lookup = useCountryLookup();
  const items = query.data?.items;
  const loading = query.isLoading;
  const shaped = useMemo(() => {
    const list = items ?? [];
    const { routes, illustrative } = buildGlobeRoutes(list, lookup);
    const counts: Partial<Record<ReviewSignal, number>> = {};
    for (const item of list) counts[item.review_signal] = (counts[item.review_signal] ?? 0) + 1;
    const summary = loading
      ? 'Globe. Loading routes from saved assessments.'
      : illustrative
      ? `Globe showing ${routes.length} illustrative example routes from Europe. No assessments are saved yet.`
      : `Globe showing ${routes.length} transfer route${routes.length === 1 ? "" : "s"} from saved assessments: ${(Object.keys(SIGNALS) as ReviewSignal[]).map((s) => `${counts[s] ?? 0} ${SIGNALS[s].label.toLowerCase()}`).join(', ')}.`;
    return { routes, illustrative: illustrative && !loading, counts, summary };
  }, [items, lookup, loading]);
  return { query, ...shaped };
}
