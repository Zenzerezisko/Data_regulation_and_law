import type { Schemas } from '../../types/models';

export type ReviewSignal = Schemas['ReviewSignal'];
export type RouteSignal = ReviewSignal | 'illustrative' | 'draft';

type SignalStyle = {
  /** Words shown next to every use of the colour. */
  label: string;
  /** One line explaining the words, taken from the server's grouping rule. */
  description: string;
  colour: string;
  /** Line pattern, so colour is never the only difference. Empty = solid. */
  dash: number[];
  width: number;
};

/**
 * How each server signal looks. The server decides the signal
 * (app/services/review_signal.py); this file only picks colours and words.
 */
export const SIGNALS: Record<ReviewSignal, SignalStyle> = {
  serious_issue: { label: 'Serious issue', description: 'High residual risk or a critical action open', colour: '#e5765f', dash: [], width: 2.2 },
  unclear: { label: 'Unclear', description: 'Key facts or legal points still unresolved', colour: '#e2ad55', dash: [6, 5], width: 1.6 },
  transfer_indicated: { label: 'Transfer indicated', description: 'A Chapter V transfer, no serious issue found', colour: '#93c4a0', dash: [1.5, 4], width: 1.6 },
  no_transfer_indicated: { label: 'No transfer indicated', description: 'Chapter V rules do not appear to apply', colour: '#9aabbf', dash: [1.5, 7], width: 1.2 },
};

export const ILLUSTRATIVE: SignalStyle = { label: 'Illustrative route', description: 'An example only, not from your data', colour: '#d8ccb0', dash: [2, 5], width: 1.3 };

/** The route being typed into the form, before any assessment exists. */
export const DRAFT: SignalStyle = { label: 'Your route (not assessed yet)', description: 'The countries chosen in the form', colour: '#c9a45c', dash: [], width: 2 };

/** Order used in legends and counts: most urgent first. */
export const SIGNAL_ORDER: ReviewSignal[] = ['serious_issue', 'unclear', 'transfer_indicated', 'no_transfer_indicated'];

export const styleOf = (signal: RouteSignal) => (signal === 'illustrative' ? ILLUSTRATIVE : signal === 'draft' ? DRAFT : SIGNALS[signal]);
