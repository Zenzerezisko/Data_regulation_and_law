import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { makeCountryLookup } from '../utils/countries';

/** The country list changes only with a server release, so it is fetched once. */
export function useCountries() {
  return useQuery({ queryKey: ['countries'], queryFn: ({ signal }) => api.countries(signal), staleTime: Infinity, gcTime: Infinity });
}

export function useCountryLookup() {
  const { data } = useCountries();
  return useMemo(() => makeCountryLookup(data?.countries ?? []), [data]);
}

/** Shows a country name for a stored code; older free-text values show as written. */
export function CountryName({ value }: { value?: string | null }) {
  return <>{useCountryLookup().label(value)}</>;
}
