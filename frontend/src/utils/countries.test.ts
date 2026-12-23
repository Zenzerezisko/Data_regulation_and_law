import { describe, expect, it } from 'vitest';
import { makeCountryLookup, routePoint } from './countries';
import data from '../test/fixtures/countries.json';

const lookup = makeCountryLookup(data.countries);

describe('country lookup (display only; validation happens on the server)', () => {
  it.each(['DE', 'de', 'Germany', 'Deutschland', ' germany '])('finds Germany from %s', (value) => {
    expect(lookup.find(value)?.code).toBe('DE');
  });
  it('shows names for codes and keeps unknown old values as written', () => {
    expect(lookup.label('IN')).toBe('India');
    expect(lookup.label('United States')).toBe('United States');
    expect(lookup.label('Asdfgh')).toBe('Asdfgh');
    expect(lookup.label(null)).toBe('Not provided');
  });
  it('searches by name, alias and code, best match first', () => {
    expect(lookup.search('deut').map((c) => c.code)).toContain('DE');
    expect(lookup.search('ind')[0].code).toBe('IN');
    expect(lookup.search('US')[0].code).toBe('US');
  });
});

describe('map positions use the same codes', () => {
  it('places codes, old free-text names and small EU states', () => {
    expect(routePoint('DE', lookup)).toEqual([10.35, 51.03]);
    expect(routePoint('United States', lookup)).toBeDefined();
    expect(routePoint('MT', lookup)).toBeDefined();
    expect(routePoint('Asdfgh', lookup)).toBeUndefined();
  });
});
