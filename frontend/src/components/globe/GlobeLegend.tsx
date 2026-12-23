import { ILLUSTRATIVE, SIGNALS, SIGNAL_ORDER, type ReviewSignal } from './signals';

function Swatch({ colour, dash }: { colour: string; dash: number[] }) {
  return <svg className="legend-swatch" width="26" height="8" aria-hidden="true"><line x1="1" y1="4" x2="25" y2="4" stroke={colour} strokeWidth="2.4" strokeLinecap="round" strokeDasharray={dash.length ? dash.join(' ') : undefined} /></svg>;
}

/** Every route colour, always with its words and how many routes have it. */
export function GlobeLegend({ counts, illustrative }: { counts: Partial<Record<ReviewSignal, number>>; illustrative: boolean }) {
  if (illustrative) return <p className="globe-legend globe-legend-note"><Swatch colour={ILLUSTRATIVE.colour} dash={ILLUSTRATIVE.dash} /><span><strong>Illustrative routes.</strong> No assessments are saved yet, so these lines are examples, not results.</span></p>;
  return <ul className="globe-legend" aria-label="Route colours">
    {SIGNAL_ORDER.map((signal) => <li key={signal}><Swatch colour={SIGNALS[signal].colour} dash={SIGNALS[signal].dash} /><span className="legend-label">{SIGNALS[signal].label}</span><span className="legend-count">{counts[signal] ?? 0}</span></li>)}
  </ul>;
}
