import { Link } from 'react-router-dom';
import { ArrowRight, FilePlus2 } from 'lucide-react';
import { EmptyState, ErrorState } from '../components/ui/States';
import { SignalBadge } from '../components/ui/Status';
import { formatDate } from '../utils/display';
import { CountryName } from '../hooks/useCountries';
import { Globe } from '../components/globe/Globe';
import { GlobeLegend } from '../components/globe/GlobeLegend';
import { useGlobeRoutes } from '../components/globe/useGlobeRoutes';
import { SIGNALS, SIGNAL_ORDER } from '../components/globe/signals';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function OverviewPage() {
  const { query, routes, illustrative, counts, summary } = useGlobeRoutes();
  const assessments = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const scope = query.data && total > assessments.length ? ` (counts cover the latest ${assessments.length})` : '';
  const sentence = total
    ? `${plural(total, 'transfer assessment')} saved: ${counts.serious_issue ?? 0} with a serious issue, ${counts.unclear ?? 0} unclear, ${counts.transfer_indicated ?? 0} with a transfer indicated and no serious issue${scope}.`
    : 'No assessments saved yet. Start one to see where your data goes and what needs a closer look.';

  return <>
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow">GDPR Chapter V · cross-border transfers</p>
        <h1 id="hero-title">Where personal data leaves the EU, and what needs a second look.</h1>
        <p className="hero-dek">{query.isLoading ? 'Loading your saved assessments…' : sentence}</p>
        <div className="hero-actions">
          <Link className="button button-primary" to="/assessments/new"><FilePlus2 size={16} /> New assessment</Link>
          {total > 0 && <Link className="button button-quiet" to="/assessments">All assessments <ArrowRight size={15} /></Link>}
        </div>
        {query.isError ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : !query.isLoading && <GlobeLegend counts={counts} illustrative={illustrative} />}
      </div>
      <div className="hero-globe"><Globe variant="hero" routes={routes} summary={summary} /></div>
    </section>

    {!query.isLoading && !query.isError && <div className="overview-columns">
      <section aria-labelledby="recent-title">
        <div className="section-title"><h2 id="recent-title">Latest assessments</h2>{total > 0 && <Link className="subtle-link" to="/assessments">View all <ArrowRight size={14} /></Link>}</div>
        {assessments.length === 0 ? <EmptyState title="Nothing saved yet">Each assessment you save appears here and as a route on the globe.</EmptyState> : <ol className="ledger">
          {assessments.slice(0, 6).map((item) => <li key={item.assessment_id}><Link to={`/assessments/${item.assessment_id}`}>
            <span className="ledger-main"><strong>{item.vendor_name}</strong><span><CountryName value={item.exporter_country} /> to <CountryName value={item.destination_country} /> · {formatDate(item.created_at)}</span></span>
            <SignalBadge signal={item.review_signal} />
          </Link></li>)}
        </ol>}
      </section>
      <section aria-labelledby="signals-title">
        <div className="section-title"><h2 id="signals-title">What the colours mean</h2></div>
        <dl className="signal-key">{SIGNAL_ORDER.map((signal) => <div key={signal}><dt><SignalBadge signal={signal} /></dt><dd>{SIGNALS[signal].description}.</dd></div>)}</dl>
        <p className="field-note">The grouping is worked out by the assessment service from each saved result. It is a screening aid, not a legal finding.</p>
      </section>
    </div>}
  </>;
}
