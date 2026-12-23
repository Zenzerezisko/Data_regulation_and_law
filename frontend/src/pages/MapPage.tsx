import { Link } from 'react-router-dom';
import { PageHeading, SignalBadge } from '../components/ui/Status';
import { TransferAtlas } from '../components/map/TransferAtlas';
import { useAssessmentList } from '../hooks/useAssessments';
import { EmptyState, ErrorState, Loading } from '../components/ui/States';
import { CountryName } from '../hooks/useCountries';

export default function MapPage() {
  const query = useAssessmentList(0, 100);
  const items = query.data?.items ?? [];
  return <><PageHeading eyebrow="Transfer map" title="Where your assessed data goes" description="Each line is one saved assessment, coloured by its review signal. Select a line or a row to open the result." />
    {query.isLoading ? <Loading /> : query.isError ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : <>
      <section className="map-page-panel" aria-label="Transfer map"><TransferAtlas /></section>
      <section className="route-register" aria-labelledby="register-title"><div className="section-title"><h2 id="register-title">Every route, in words</h2></div>
        {items.length ? <ol className="ledger">{items.map((item) => <li key={item.assessment_id}><Link to={`/assessments/${item.assessment_id}`}><span className="ledger-main"><strong>{item.vendor_name}</strong><span><CountryName value={item.exporter_country} /> to <CountryName value={item.destination_country} /></span></span><SignalBadge signal={item.review_signal} /></Link></li>)}</ol> : <EmptyState title="No routes yet">Save an assessment to see its route here.</EmptyState>}
      </section>
    </>}</>;
}
