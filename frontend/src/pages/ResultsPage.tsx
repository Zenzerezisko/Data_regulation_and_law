import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, ExternalLink, ShieldAlert } from 'lucide-react';
import { useAssessment } from '../hooks/useAssessments';
import { ErrorState, EmptyState, Loading } from '../components/ui/States';
import { SectionTitle, SignalBadge, StatusPill } from '../components/ui/Status';
import type { ReviewSignal } from '../components/globe/signals';
import { formatDate, pretty, riskTone } from '../utils/display';
import { CountryName } from '../hooks/useCountries';

function JsonGap({ name }: { name: string }) { return <EmptyState title={`${name}: none`}>This saved assessment has nothing listed here.</EmptyState>; }

const TOP_RECOMMENDATIONS = 5;

export default function ResultsPage() {
  const { id = '' } = useParams(); const query = useAssessment(id); const result = query.data;
  if (query.isLoading) return <Loading label="Retrieving saved assessment" />;
  if (query.isError) return <ErrorState message={query.error.message} retry={() => void query.refetch()} />;
  if (!result) return <JsonGap name="Assessment" />;
  const copyLink = () => navigator.clipboard?.writeText(window.location.href);
  return <>
    <div className="result-back"><Link className="subtle-link" to="/assessments"><ArrowLeft size={14} /> All assessments</Link><button className="button button-quiet" onClick={() => void copyLink()}><Copy size={14} /> Copy link</button></div>
    <Answer result={result} />

    <div className="result-layout"><div className="result-main">
      <section className="panel result-section" id="transfer"><SectionTitle kicker="Transfer analysis" title="Chapter V transfer" trailing={<StatusPill value={result.transfer_status} />} /><div className="result-facts"><div><span>Destination</span><strong><CountryName value={result.transfer_analysis.destination_country} /></strong></div><div><span>Adequacy coverage</span><strong>{pretty(result.transfer_analysis.adequacy_coverage)}</strong></div><div><span>Exporter role</span><strong>{pretty(result.transfer_analysis.exporter_role)}</strong></div><div><span>Importer role</span><strong>{pretty(result.transfer_analysis.importer_role)}</strong></div><div><span>Article 3 recipient status</span><strong>{pretty(result.transfer_analysis.recipient_subject_to_gdpr_article_3)}</strong></div></div>
        <div className="criteria-callout"><strong>EDPB criteria</strong><p>A transfer needs all three criteria. The first two are your answers; the third depends on the destination, explained in the reasoning below.</p><div className="criteria-list"><StatusPill value={result.questionnaire.transfer_context?.exporter_subject_to_gdpr ?? 'unknown'} label="Exporter subject to GDPR · reported" /><StatusPill value={result.questionnaire.transfer_context?.personal_data_made_available ?? 'unknown'} label="Personal data made available · reported" /><StatusPill value="unknown" label="Recipient outside the EU/EEA · see reasoning" /></div></div>
        <div className="detail-columns"><div><h3>Reasoning</h3>{result.transfer_analysis.reasoning.map((line, i) => <p className="detail-text" key={i}>{line}</p>)}</div><div><h3>Possible Article 46 mechanisms</h3>{result.transfer_analysis.possible_article_46_mechanisms.length ? result.transfer_analysis.possible_article_46_mechanisms.map((m, i) => <div className="mechanism-item" key={i}><strong>{m.name}</strong><small>{m.provision}</small><p>{m.applicability_note}</p></div>) : <JsonGap name="Possible Article 46 mechanisms" />}</div></div>
        <div className="onward-list"><h3>Onward transfers and subprocessors</h3>{result.transfer_analysis.onward_transfers.length ? result.transfer_analysis.onward_transfers.map((item, index) => <div key={`${item.recipient}-${index}`}><strong>{item.recipient}</strong><span>{item.locations?.length ? item.locations.join(', ') : 'Location not provided'}</span><StatusPill value={item.location_status} /></div>) : <p className="muted-copy">No onward transfer details returned.</p>}</div>
        {result.transfer_analysis.adequacy_scope && <p className="field-note">Scope reported by the configured transfer rules: {result.transfer_analysis.adequacy_scope}</p>}
        {result.transfer_analysis.missing_information.length > 0 && <div className="gap-list"><h3>Missing transfer information</h3>{result.transfer_analysis.missing_information.map((gap, i) => <p key={i}><span className="gap-bullet" />{gap}</p>)}</div>}
      </section>

      <section className="panel result-section" id="legal"><SectionTitle kicker="Legal findings" title="Findings for professional review" /><div className="finding-list">{result.legal_findings.map((finding) => <details className="finding-item" key={finding.rule_id}><summary><span className="finding-chevron">›</span><span className="finding-article">{finding.provision}</span><span className="finding-title">{finding.title}</span><StatusPill value={finding.status} label={pretty(finding.status)} /></summary><div className="finding-content"><p>{finding.reasoning}</p><div className="detail-columns"><div><h3>Triggering facts</h3>{finding.triggering_facts.length ? <ul>{finding.triggering_facts.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p>None returned.</p>}</div><div><h3>Evidence needed</h3>{finding.missing_evidence.length ? <ul>{finding.missing_evidence.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p>No evidence gap listed by this finding.</p>}</div></div><p className="reference-line">{finding.legal_reference} · {finding.source_version}</p><a href={finding.source_url} target="_blank" rel="noreferrer" className="subtle-link">Source reference <ExternalLink size={13} /></a></div></details>)}</div></section>

      <section className="panel result-section" id="safeguards"><SectionTitle kicker="Safeguards and security" title="Reported safeguards" trailing={<StatusPill value={result.safeguards.status} />} /><div className="safeguard-grid">{[['Encryption in transit', result.questionnaire.encryption_in_transit], ['Encryption at rest', result.questionnaire.encryption_at_rest], ['Key ownership', result.questionnaire.encryption_key_ownership], ['Vendor plaintext access', result.questionnaire.vendor_can_access_plaintext], ['Pseudonymisation', result.questionnaire.pseudonymisation], ['Access controls', result.questionnaire.access_controls], ['Retention', result.questionnaire.retention_period], ['Deletion capability', result.questionnaire.data_deletion_capabilities], ['Subprocessor use', result.vendor_details.uses_subprocessors], ['Subprocessors', result.vendor_details.subprocessors.join(', ') || 'Not listed']].map(([label, value]) => <div className="safeguard-cell" key={String(label)}><span>{label}</span><strong>{value == null || value === '' ? 'Not provided' : Array.isArray(value) ? value.join(', ') : pretty(String(value))}</strong></div>)}</div><div className="detail-columns"><div><h3>Risks addressed</h3><ListOrEmpty items={result.safeguards.risks_addressed} /></div><div><h3>Residual risks and limitations</h3><ListOrEmpty items={[...result.safeguards.residual_risks, ...result.safeguards.limitations]} /></div></div></section>

      <section className="panel result-section" id="risk"><SectionTitle kicker="Vendor risk" title="Risk factors and score explanation" /><div className="risk-score-grid">{([{ label: 'Inherent risk', score: result.inherent_risk }, { label: 'Residual risk', score: result.residual_risk }, { label: 'Legal uncertainty', score: result.legal_uncertainty }, { label: 'Assessment uncertainty', score: result.assessment_uncertainty }]).map(({ label, score }) => <div className="score-tile" key={label}><span>{label}</span><strong className={`risk-${riskTone(score.category)}`}>{score.score}</strong><StatusPill value={score.category} /></div>)}</div><p className="methodology">Each score is the sum of the points below. The point values are the project author's screening judgement, not official values.</p><FactorGroup title="Inherent risk contributors" factors={result.inherent_risk.factors} /><FactorGroup title="Residual risk contributors" factors={result.residual_risk.factors} /></section>

      <section className="panel result-section" id="evidence"><SectionTitle kicker="Evidence gaps" title="Evidence to collect" /><EvidenceChecklist result={result} /></section>
      <Recommendations items={result.recommendations} />

      <section className="panel review-panel" id="review"><div className="review-icon"><ShieldAlert size={20} /></div><div><p className="section-kicker">Human review</p><h2>Professional review required</h2><p>This decision-support output does not certify GDPR compliance or replace legal advice. Review the unresolved facts, evidence gaps, and legal questions with a qualified privacy professional.</p>{result.human_review_indicators.length ? <ul>{result.human_review_indicators.map((item, i) => <li key={i}><strong>{pretty(item.category)}:</strong> {item.issue}</li>)}</ul> : <p>No specific human review indicators were returned. This does not remove the need for review.</p>}</div></section>
    </div><aside className="result-toc"><strong>On this page</strong>{[['The answer', '#answer'], ['Transfer analysis', '#transfer'], ['Legal findings', '#legal'], ['Safeguards', '#safeguards'], ['Risk assessment', '#risk'], ['Evidence gaps', '#evidence'], ['Recommendations', '#recommendations'], ['Human review', '#review']].map(([label, href]) => <a key={href} href={href}>{label}</a>)}</aside></div>
  </>;
}

type Result = NonNullable<ReturnType<typeof useAssessment>['data']>;

/** Plain words for the server's review signal. The signal itself is decided in Python. */
const ANSWER: Record<ReviewSignal, { headline: string; next: string }> = {
  serious_issue: { headline: 'Serious issue found', next: 'Start with the actions here, then review the details with a privacy professional.' },
  unclear: { headline: 'Unclear: facts still needed', next: 'The outcome depends on facts or legal points that are not settled yet. The actions here say what to confirm first.' },
  transfer_indicated: { headline: 'Transfer indicated, no serious issue found', next: 'Your answers point to a Chapter V transfer. Check that the mechanism and safeguards below match your documents.' },
  no_transfer_indicated: { headline: 'No transfer indicated', next: 'On the answers given, Chapter V transfer rules do not appear to apply. Check the findings below if any answer was a guess.' },
};
const TOP_IN_ANSWER = 3;

/** The answer first: what the result means, the route, and where to start. */
function Answer({ result }: { result: Result }) {
  const words = ANSWER[result.review_signal];
  const risk = result.residual_risk;
  return <section className="answer" id="answer" aria-labelledby="answer-title">
    <p className="eyebrow">{result.vendor_details.name} · assessed {formatDate(result.created_at)}</p>
    <h1 id="answer-title">{words.headline}</h1>
    <p className="answer-route"><SignalBadge signal={result.review_signal} /><span><CountryName value={result.questionnaire.exporter_country} /> to <CountryName value={result.transfer_analysis.destination_country} /></span></p>
    <p className="answer-dek">{[...result.review_reasons, words.next].join(' ')}</p>
    <div className="answer-grid">
      <div className="answer-start"><h2>Start here</h2>{result.recommendations.length ? <ol>{result.recommendations.slice(0, TOP_IN_ANSWER).map((item) => <li key={item.recommendation_id}><span className={`priority priority-${item.priority}`}>{pretty(item.priority)}</span><span>{item.action}</span></li>)}</ol> : <p className="muted-copy">No actions were returned for this assessment.</p>}{result.recommendations.length > TOP_IN_ANSWER && <a className="subtle-link" href="#recommendations">All {result.recommendations.length} actions</a>}</div>
      <dl className="answer-facts">
        <div><dt>Transfer status</dt><dd><StatusPill value={result.transfer_status} /></dd></div>
        <div><dt>Residual risk</dt><dd><span className={`risk-text risk-${riskTone(risk.category)}`}>{pretty(risk.category)}</span> · score {risk.score}</dd></div>
        <div><dt>Legal uncertainty</dt><dd>{pretty(result.legal_uncertainty.category)}</dd></div>
        <div><dt>Evidence gaps</dt><dd>{result.missing_evidence.length}</dd></div>
        <div><dt>Vendor</dt><dd>{result.vendor_details.name}{result.vendor_details.legal_entity ? ` (${result.vendor_details.legal_entity})` : ''}</dd></div>
        <div><dt>Reference</dt><dd className="overview-id">{result.assessment_id}</dd></div>
      </dl>
    </div>
  </section>;
}

type RecommendationItem = NonNullable<ReturnType<typeof useAssessment>['data']>['recommendations'][number];

/** Top actions first: the list arrives sorted by priority from the server. */
function Recommendations({ items }: { items: RecommendationItem[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? items : items.slice(0, TOP_RECOMMENDATIONS);
  return <section className="panel result-section" id="recommendations" aria-labelledby="recommendations-title">
    <SectionTitle kicker="Recommendations" title="Prioritised actions" titleId="recommendations-title" />
    {items.length ? <>
      <div className="recommendation-list">{visible.map((item) => <article className="recommendation" key={item.recommendation_id}><div className="recommendation-top"><StatusPill value={item.priority} label={`${pretty(item.priority)} priority`} /><strong>{item.action}</strong></div><p>{item.reason}</p><div className="recommendation-meta"><span>Trigger: {item.triggering_issue}</span>{item.legal_reference && <span>Reference: {item.legal_reference}</span>}</div><details><summary>Evidence and remediation</summary><p>{item.suggested_remediation}</p><ListOrEmpty items={item.evidence_required} /></details></article>)}</div>
      {items.length > TOP_RECOMMENDATIONS && <button className="button button-quiet show-all" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? `Show top ${TOP_RECOMMENDATIONS} only` : `Show all ${items.length} actions`}</button>}
    </> : <JsonGap name="Recommendations" />}
  </section>;
}

function ListOrEmpty({ items }: { items: string[] }) { return items.length ? <ul className="compact-list">{items.map((item, i) => <li key={i}>{item}</li>)}</ul> : <p className="muted-copy">No items returned.</p>; }
function FactorGroup({ title, factors }: { title: string; factors: Array<{ factor_id: string; label: string; points: number; explanation: string }> }) { return <div className="factor-group"><h3>{title}</h3><div className="factor-list">{factors.map((factor) => <div className="factor-row" key={factor.factor_id}><div><strong>{factor.label}</strong><p>{factor.explanation}</p></div><span>{factor.points > 0 ? '+' : ''}{factor.points}</span></div>)}</div></div>; }
function EvidenceChecklist({ result }: { result: NonNullable<ReturnType<typeof useAssessment>['data']> }) {
  const q = result.questionnaire.evidence;
  const docs: Array<[string, string]> = [['Data Processing Agreement', q?.dpa ?? 'unknown'], ['SCC documentation', q?.scc_documentation ?? 'unknown'], ['Transfer Impact Assessment', result.questionnaire.transfer_impact_assessment_status], ['Security documentation', q?.security_documentation ?? 'unknown'], ['Vendor privacy policy', q?.vendor_privacy_policy ?? 'unknown'], ['Subprocessor list', q?.subprocessor_list ?? 'unknown']];
  return <div className="evidence-checklist">{docs.map(([label, value]) => <div className="evidence-row" key={label}><span className={`check-square ${value === 'available' ? 'checked' : ''}`}>{value === 'available' ? '✓' : ''}</span><span>{label}</span><StatusPill value={value} /></div>)}{result.missing_evidence.map((gap, i) => <div className="evidence-freeform" key={`gap-${i}`}>• {gap}</div>)}</div>;
}
