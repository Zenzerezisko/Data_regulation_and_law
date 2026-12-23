import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, FilePlus2, Search } from 'lucide-react';
import { useAssessmentList } from '../hooks/useAssessments';
import { CountryName, useCountryLookup } from '../hooks/useCountries';
import { ErrorState, Loading, EmptyState } from '../components/ui/States';
import { PageHeading, SignalBadge } from '../components/ui/Status';
import { formatDate, pretty, riskTone } from '../utils/display';

export default function AssessmentsPage() {
  const [page, setPage] = useState(0); const [filter, setFilter] = useState(''); const [sortByRisk, setSortByRisk] = useState(false);
  const query = useAssessmentList(page * 20, 20); const countries = useCountryLookup();
  const rows = [...(query.data?.items ?? [])].filter((item) => `${item.vendor_name} ${countries.label(item.exporter_country)} ${countries.label(item.destination_country)} ${item.title}`.toLowerCase().includes(filter.toLowerCase()));
  if (query.isLoading) return <><PageHeading eyebrow="Register" title="Assessments" description="Every saved assessment, newest first." /><Loading label="Loading assessments" /></>;
  return <><PageHeading eyebrow="Register" title="Assessments" description="Every saved assessment, newest first." action={<Link className="button button-primary" to="/assessments/new"><FilePlus2 size={16} /> New assessment</Link>} />
    {query.isError ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : <section className="panel table-panel"><div className="table-toolbar"><label className="search-box table-search"><Search size={16} /><input placeholder="Filter by vendor, title or country" aria-label="Filter assessments" value={filter} onChange={(event) => setFilter(event.target.value)} /></label><button className="button button-quiet" onClick={() => setSortByRisk(!sortByRisk)}>Residual risk <ArrowDown size={14} /></button></div>
      {rows.length === 0 ? <EmptyState title="No matching assessments">Try a different search or create a new assessment.</EmptyState> : <div className="table-scroll"><table><thead><tr><th>Assessment / vendor</th><th>Route</th><th>Review signal</th><th>Residual risk</th><th>Created</th><th aria-label="Open" /></tr></thead><tbody>{(sortByRisk ? rows.sort((a, b) => ['low','medium','insufficient_information','high','critical'].indexOf(b.risk_categories.residual) - ['low','medium','insufficient_information','high','critical'].indexOf(a.risk_categories.residual)) : rows).map((item) => <tr key={item.assessment_id}><td><Link className="table-primary" to={`/assessments/${item.assessment_id}`}>{item.vendor_name}</Link><small>{item.title}</small></td><td><CountryName value={item.exporter_country} /> to <CountryName value={item.destination_country} /></td><td><SignalBadge signal={item.review_signal} /></td><td><span className={`risk-text risk-${riskTone(item.risk_categories.residual)}`}>{pretty(item.risk_categories.residual)}</span></td><td>{formatDate(item.created_at)}</td><td><Link className="icon-button" aria-label={`Open ${item.vendor_name} assessment`} to={`/assessments/${item.assessment_id}`}><ArrowUpRight size={17} /></Link></td></tr>)}</tbody></table></div>}
      <div className="pagination"><span>Showing {query.data?.total ? page * 20 + 1 : 0}–{Math.min((page + 1) * 20, query.data?.total ?? 0)} of {query.data?.total ?? 0}</span><div><button className="button button-quiet" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><button className="button button-quiet" disabled={!query.data || (page + 1) * 20 >= query.data.total} onClick={() => setPage(page + 1)}>Next</button></div></div>
    </section>}</>;
}
