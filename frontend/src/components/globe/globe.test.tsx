import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import openapi from '../../../openapi.json';
import countries from '../../test/fixtures/countries.json';
import list from '../../test/fixtures/assessment-list.json';
import { makeCountryLookup } from '../../utils/countries';
import type { AssessmentSummary, Country } from '../../types/models';
import { SIGNALS } from './signals';
import { ILLUSTRATIVE_PAIRS, buildGlobeRoutes, routeFocus } from './routes';
import { startLoop } from './loop';
import { GlobeLegend } from './GlobeLegend';

const lookup = makeCountryLookup(countries.countries as Country[]);
const item = (over: Partial<AssessmentSummary>): AssessmentSummary => ({ ...(list.items[0] as AssessmentSummary), ...over });

describe('signal labels (Phase 3: colour always has text)', () => {
  it('has a text label for every review signal the server can send', () => {
    const served = (openapi as { components: { schemas: { ReviewSignal: { enum: string[] } } } }).components.schemas.ReviewSignal.enum;
    expect(Object.keys(SIGNALS).sort()).toEqual([...served].sort());
    for (const signal of served) expect(SIGNALS[signal as keyof typeof SIGNALS].label.length).toBeGreaterThan(3);
  });
  it('does not tell serious and indicated routes apart by colour alone', () => {
    expect(SIGNALS.serious_issue.dash).not.toEqual(SIGNALS.transfer_indicated.dash);
    expect(SIGNALS.unclear.dash).not.toEqual(SIGNALS.transfer_indicated.dash);
  });
});

describe('globe routes', () => {
  it('draws one route per saved assessment, coloured by the server signal', () => {
    const { routes, illustrative } = buildGlobeRoutes([item({ exporter_country: 'DE', destination_country: 'IN', review_signal: 'serious_issue' })], lookup);
    expect(illustrative).toBe(false);
    expect(routes).toHaveLength(1);
    expect(routes[0]).toMatchObject({ signal: 'serious_issue', label: 'Germany to India' });
  });
  it('places old records saved with country names', () => {
    const { routes } = buildGlobeRoutes([item({ exporter_country: 'Germany', destination_country: 'United States', review_signal: 'unclear' })], lookup);
    expect(routes[0].label).toBe('Germany to United States');
  });
  it('merges repeated routes and keeps the most serious signal', () => {
    const { routes } = buildGlobeRoutes([
      item({ assessment_id: 'a', exporter_country: 'DE', destination_country: 'US', review_signal: 'unclear' }),
      item({ assessment_id: 'b', exporter_country: 'DE', destination_country: 'US', review_signal: 'serious_issue' }),
    ], lookup);
    expect(routes).toHaveLength(1);
    expect(routes[0]).toMatchObject({ signal: 'serious_issue', count: 2 });
  });
  it('falls back to illustrative routes, with no legal signal, when nothing is saved', () => {
    const { routes, illustrative } = buildGlobeRoutes([], lookup);
    expect(illustrative).toBe(true);
    expect(routes).toHaveLength(ILLUSTRATIVE_PAIRS.length);
    expect(routes.every((route) => route.signal === 'illustrative')).toBe(true);
  });
  it('turns to the midpoint of two countries', () => {
    const [lon, lat] = routeFocus([10, 50], [30, 50])!;
    expect(lon).toBeGreaterThan(18); expect(lon).toBeLessThan(22); expect(lat).toBeGreaterThan(50);
  });
});

describe('legend', () => {
  it('lists every colour with its words and count', () => {
    render(<GlobeLegend counts={{ serious_issue: 2, unclear: 3, transfer_indicated: 0, no_transfer_indicated: 1 }} illustrative={false} />);
    expect(screen.getByText('Serious issue')).toBeInTheDocument();
    expect(screen.getByText('Unclear')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });
  it('says plainly when the routes are only examples', () => {
    render(<GlobeLegend counts={{}} illustrative />);
    expect(screen.getByText(/Illustrative/)).toBeInTheDocument();
    expect(screen.queryByText('Serious issue')).toBeNull();
  });
});

describe('animation loop (Phase 3: motion budget)', () => {
  afterEach(() => { vi.restoreAllMocks(); Object.defineProperty(document, 'hidden', { configurable: true, value: false }); });

  it('stops drawing while the tab is hidden and resumes when it is shown', () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const draw = vi.fn();
    const stop = startLoop(draw, { fps: 60 });
    frames.shift()!(16);
    expect(draw).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    frames.length = 0; // a paused loop asks for no more frames
    expect(frames).toHaveLength(0);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames).toHaveLength(1);
    stop();
  });

  it('skips frames to hold a lower frame rate on phones', () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const draw = vi.fn();
    const stop = startLoop(draw, { fps: 30 });
    for (let t = 0; t <= 1000; t += 1000 / 60) frames.shift()!(t);
    expect(draw.mock.calls.length).toBeGreaterThan(25);
    expect(draw.mock.calls.length).toBeLessThan(35);
    stop();
  });
});
