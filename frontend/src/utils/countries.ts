import centroids from '../data/countryCentroids.json';
import type { Country } from '../types/models';

/** Same normalisation as the server: lower case, no accents, no dots, single spaces. */
export function normaliseCountryText(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('.', '').split(/\s+/).filter(Boolean).join(' ');
}

export type CountryLookup = {
  find: (value?: string | null) => Country | undefined;
  label: (value?: string | null) => string;
  search: (text: string, limit?: number) => Country[];
};

/**
 * Display helper built from GET /api/countries. It turns stored codes into
 * names, and lets older assessments saved with free-text names still show on
 * the map. It never decides anything legal: EU/EEA and adequacy values come
 * from the server as they are.
 */
export function makeCountryLookup(countries: Country[]): CountryLookup {
  const index = new Map<string, Country>();
  for (const country of countries) for (const label of [country.code, country.name, ...country.aliases]) index.set(normaliseCountryText(label), country);
  const find = (value?: string | null) => (value ? index.get(normaliseCountryText(value)) : undefined);
  return {
    find,
    label: (value) => (value ? find(value)?.name ?? value : 'Not provided'),
    search: (text, limit = 8) => {
      const query = normaliseCountryText(text);
      if (!query) return countries.slice(0, limit);
      const ranked: Array<[number, Country]> = [];
      for (const country of countries) {
        const name = normaliseCountryText(country.name);
        const aliases = country.aliases.map(normaliseCountryText);
        const rank = country.code.toLowerCase() === query ? 0 : name.startsWith(query) ? 1 : aliases.some((a) => a.startsWith(query)) ? 2 : name.includes(query) ? 3 : -1;
        if (rank >= 0) ranked.push([rank, country]);
      }
      return ranked.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map(([, country]) => country);
    },
  };
}

const points = centroids as unknown as Record<string, [number, number]>;

/** Map position for a stored country value (code, or an old free-text name). */
export function routePoint(value: string | null | undefined, lookup: CountryLookup): [number, number] | undefined {
  const country = lookup.find(value);
  return country ? points[country.code] : undefined;
}
