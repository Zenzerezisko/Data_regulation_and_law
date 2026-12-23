import { useMemo } from 'react';
import { Globe } from './Globe';
import { isSmallScreen } from './motion';
import { useGlobeRoutes } from './useGlobeRoutes';

/** Dimmed globe behind ordinary pages. Phones skip it to save battery. */
export function AmbientGlobe() {
  const small = useMemo(isSmallScreen, []);
  const { routes, summary } = useGlobeRoutes();
  if (small) return null;
  return <div className="ambient-layer" aria-hidden="true"><Globe variant="ambient" routes={routes} summary={summary} /></div>;
}
