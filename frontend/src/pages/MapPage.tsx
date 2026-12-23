import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { PageHeading, StatusPill } from '../components/ui/Status';
import { TransferAtlas } from '../components/map/TransferAtlas';
import { assessmentKeys, useAssessmentList } from '../hooks/useAssessments';
import { api } from '../services/api';
import { EmptyState, ErrorState, Loading } from '../components/ui/States';
import { CountryName } from '../hooks/useCountries';

export default function MapPage() {
  const query = useAssessmentList(0, 100);
  const details = useQueries({ queries: (query.data?.items.slice(0, 20) ?? []).map((item) => ({ queryKey: assessmentKeys.detail(item.assessment_id), queryFn: ({ signal }: { signal: AbortSignal }) => api.get(item.assessment_id, signal), staleTime: 60_000 })) });
  return <><PageHeading eyebrow="Global flow observatory" title="Transfer landscape" description="Where your assessed data goes. Each line is one saved assessment; select it to open the result." />
    {query.isLoading ? <Loading /> : query.isError ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : <>
      <div className="panel map-page-panel"><TransferAtlas large /></div>
      <div className="map-legend"><span><i className="legend-dot dot-cyan" /> Transfer indicated</span><span><i className="legend-dot dot-amber" /> Unclear: facts missing</span><span><i className="legend-dot dot-muted" /> No transfer indicated</span></div>
      {!query.data?.items.length && <EmptyState title="No transfer routes to display">Saved assessments will appear in the route register after their details are loaded.</EmptyState>}
      <section className="panel route-register"><div className="panel-heading"><div><h2>Routes in your latest 20 assessments</h2></div></div>{details.some((item) => item.isLoading) ? <Loading label="Loading route details" /> : details.length ? <div className="route-rows">{details.flatMap((result) => result.data ? [result.data] : []).map((item) => <Link className="route-row" to={`/assessments/${item.assessment_id}`} key={item.assessment_id}><span><CountryName value={item.questionnaire.exporter_country} /> → <CountryName value={item.transfer_analysis.destination_country} /></span><span className="route-line"><i /></span><strong>{item.vendor_details.name}</strong><StatusPill value={item.transfer_status} /></Link>)}</div> : <EmptyState title="No routes yet">Save an assessment to see its route here.</EmptyState>}</section>
    </>}</>;
}
