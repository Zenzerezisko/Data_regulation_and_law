import { lazy, Suspense } from 'react';
import { useAssessmentList } from '../hooks/useAssessments';
import { CountryName } from '../hooks/useCountries';
import { ErrorState, Loading, EmptyState } from '../components/ui/States';
import { PageHeading, SectionTitle, StatusPill } from '../components/ui/Status';
import { pretty } from '../utils/display';
const RiskDistributionChart = lazy(() => import('../components/charts/RiskDistributionChart'));

export default function RiskPage() {
  const query = useAssessmentList(0, 100); const items = query.data?.items ?? [];
  const counts = ['low', 'medium', 'insufficient_information', 'high', 'critical'].map((category) => ({ category: pretty(category), count: items.filter((item) => item.risk_categories.residual === category).length }));
  return <><PageHeading eyebrow="Risk intelligence" title="Risk analysis" description="How your saved assessments spread across residual-risk categories. A risk score is not a legal finding." />
    {query.isLoading ? <Loading /> : query.isError ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : !items.length ? <EmptyState title="Risk insights need assessments">Save an assessment to see how its risk compares.</EmptyState> : <>
      <div className="metrics-grid risk-metrics">{counts.map((x) => <div className="metric-panel" key={x.category}><div className="metric-top"><span>{x.category} residual risk</span><StatusPill value={x.category.toLowerCase().replaceAll(' ', '_')} /></div><strong>{x.count}</strong><small>{query.data && query.data.total > items.length ? `In the latest ${items.length}` : 'Saved assessments'}</small></div>)}</div>
      <section className="panel chart-panel"><SectionTitle kicker="Residual risk" title="Category distribution" /><Suspense fallback={<div className="chart-wrap state-panel">Loading chart…</div>}><RiskDistributionChart data={counts} /></Suspense><p className="chart-caption">Each assessment is counted once, by its residual-risk category.</p></section>
      <section className="panel table-panel"><div className="panel-heading"><div><h2>Risk by assessment</h2></div></div><div className="table-scroll"><table><thead><tr><th>Vendor</th><th>Destination</th><th>Inherent</th><th>Residual</th><th>Assessment uncertainty</th></tr></thead><tbody>{items.map((item) => <tr key={item.assessment_id}><td>{item.vendor_name}</td><td><CountryName value={item.destination_country} /></td><td><StatusPill value={item.risk_categories.inherent} /></td><td><StatusPill value={item.risk_categories.residual} /></td><td><StatusPill value={item.risk_categories.assessment_uncertainty} /></td></tr>)}</tbody></table></div></section>
    </>}
  </>;
}
