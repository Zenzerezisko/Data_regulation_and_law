import { Link } from 'react-router-dom';
import { ArrowUpRight, FilePlus2, Globe2, ShieldAlert, SquareActivity, UsersRound } from 'lucide-react';
import { useAssessmentList } from '../hooks/useAssessments';
import { EmptyState, ErrorState, Loading } from '../components/ui/States';
import { PageHeading, SectionTitle, StatusPill } from '../components/ui/Status';
import { formatDate, riskTone } from '../utils/display';
import { TransferAtlas } from '../components/map/TransferAtlas';
import { CountryName } from '../hooks/useCountries';

export default function OverviewPage() {
  const query = useAssessmentList(0, 100);
  const assessments = query.data?.items ?? [];
  const countries = new Set(assessments.map((item) => item.vendor_country).filter(Boolean));
  const vendors = new Set(assessments.map((item) => item.vendor_name));
  const needsAttention = assessments.filter((a) => ['high', 'critical', 'insufficient_information'].includes(a.risk_categories.residual) || ['high', 'critical'].includes(a.risk_categories.legal_uncertainty)).length;
  const scope = query.data && query.data.total > assessments.length ? `In the latest ${assessments.length}` : 'Across all assessments';
  const gaps: Array<[string, number | string, string, React.ElementType]> = [
    ['Assessments', query.data?.total ?? 0, 'Saved so far', SquareActivity],
    ['Vendors', vendors.size, scope, UsersRound],
    ['Vendor countries', countries.size, scope, Globe2],
    ['Need attention', needsAttention, 'High risk, high legal uncertainty, or missing key facts', ShieldAlert],
  ];
  return <>
    <PageHeading eyebrow="Global intelligence · EU / EEA" title="Global Data Intelligence" description="Understand your international data flows. Assess regulatory exposure. Strengthen your safeguards." action={<Link className="button button-primary" to="/assessments/new"><FilePlus2 size={16} /> New assessment</Link>} />
    {query.isLoading ? <Loading label="Loading assessment intelligence" /> : query.isError ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : <>
      <div className="metrics-grid">{gaps.map(([label, value, note, Icon]) => <div className="metric-panel" key={label}><div className="metric-top"><span>{label}</span><Icon size={16} /></div><strong>{value}</strong><small>{note}</small></div>)}</div>
      <div className="overview-grid"><section className="panel map-panel"><div className="panel-heading"><div><span className="section-kicker">Live global view</span><h2>Transfer landscape</h2></div><Link className="subtle-link" to="/map">Explore map <ArrowUpRight size={14} /></Link></div><TransferAtlas /></section>
        <section className="panel recent-panel"><div className="panel-heading"><div><span className="section-kicker">Workspace activity</span><h2>Recent assessments</h2></div><Link className="subtle-link" to="/assessments">View all <ArrowUpRight size={14} /></Link></div>
          {assessments.length === 0 ? <EmptyState title="No assessments yet">Create an assessment to see vendor and transfer findings here.</EmptyState> : <div className="recent-list">{assessments.slice(0, 6).map((item) => <Link className="recent-row" to={`/assessments/${item.assessment_id}`} key={item.assessment_id}><span className="recent-mark"><Globe2 size={16} /></span><span className="recent-main"><strong>{item.vendor_name}</strong><small><CountryName value={item.vendor_country} /> · {formatDate(item.created_at)}</small></span><span className={`risk-dot risk-${riskTone(item.risk_categories.residual)}`} /><StatusPill value={item.transfer_status} /><ArrowUpRight size={14} className="muted-icon" /></Link>)}</div>}
        </section>
      </div>
      <section className="panel lower-panel"><SectionTitle kicker="Assessment signals" title="Current review picture" trailing={<span className="data-source-note">Based on {query.data?.total ?? 0} saved records</span>} />
        {assessments.length ? <div className="signals-grid"><div><span className="signal-number">{assessments.filter((a) => ['high', 'critical'].includes(a.risk_categories.residual)).length}</span><span className="signal-label">High or critical residual risk categories</span></div><div><span className="signal-number">{assessments.filter((a) => a.transfer_status === 'indeterminate').length}</span><span className="signal-label">Transfer assessments marked indeterminate</span></div><div><span className="signal-number">{assessments.filter((a) => a.transfer_status === 'transfer_indicated').length}</span><span className="signal-label">Assessments where transfer is indicated</span></div></div> : <EmptyState title="Nothing to count yet">Save your first assessment to see how many transfers need attention.</EmptyState>}
      </section>
    </>}
  </>;
}
