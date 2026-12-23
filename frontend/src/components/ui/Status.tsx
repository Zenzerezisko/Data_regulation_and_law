import { CheckCircle2, CircleHelp, Clock3, CircleAlert } from 'lucide-react';
import clsx from 'clsx';
import { statusTone } from '../../utils/status';
import { SIGNALS, type ReviewSignal } from '../globe/signals';

const sentenceCase = (value: string) => { const text = value.replaceAll('_', ' '); return text.charAt(0).toUpperCase() + text.slice(1); };

export function StatusPill({ value, label }: { value?: string | null; label?: string }) {
  const tone = statusTone(value);
  const Icon = tone === 'teal' ? CheckCircle2 : tone === 'coral' ? CircleAlert : tone === 'muted' ? CircleHelp : Clock3;
  return <span className={clsx('status-pill', `tone-${tone}`)}><Icon size={13} aria-hidden="true" />{label ?? (value ? sentenceCase(value) : 'Not provided')}</span>;
}

/** The server's review signal: the same colour as on the globe, always with its words. */
export function SignalBadge({ signal }: { signal: ReviewSignal }) {
  return <span className={`signal-badge signal-${signal}`}><i aria-hidden="true" />{SIGNALS[signal].label}</span>;
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="page-dek">{description}</p>}</div>{action && <div className="heading-action">{action}</div>}</div>;
}

export function SectionTitle({ kicker, title, trailing, titleId }: { kicker?: string; title: string; trailing?: React.ReactNode; titleId?: string }) { return <div className="section-title"><div>{kicker && <p className="section-kicker">{kicker}</p>}<h2 id={titleId}>{title}</h2></div>{trailing}</div>; }
