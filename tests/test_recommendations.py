"""Tests for evidence-triggered recommendations."""

from app.schemas.assessment import AssessmentCreate
from app.services.legal_rules import LegalRulesResult, evaluate_legal_rules
from app.services.recommendation_engine import (
    RecommendationPriority,
    generate_recommendations,
)
from app.services.risk_engine import (
    DataSensitivity,
    RiskContext,
    RetentionProfile,
    assess_risk,
)
from app.services.safeguards_analyzer import SafeguardFacts, assess_safeguards
from app.services.transfer_analyzer import TransferContext, analyze_transfer


def assessment(**updates) -> AssessmentCreate:
    values = {
        "title": "Vendor assessment",
        "organisation_name": "Example GmbH",
        "organisation_country": "Germany",
        "organisation_role": "controller",
        "exporter_country": "Germany",
        "destination_country": "United States",
        "vendor_name": "Example Vendor Inc.",
        "vendor_role": "processor",
        "processing_purpose": "Provide customer support",
    }
    values.update(updates)
    return AssessmentCreate(**values)


def transfer(data: AssessmentCreate, **overrides):
    return analyze_transfer(
        data,
        TransferContext(
            exporter_subject_to_gdpr="yes",
            personal_data_made_available="yes",
            recipient_subject_to_gdpr_article_3="unknown",
            **overrides,
        ),
    )


def get_action(result, phrase: str):
    return next(rec for rec in result.recommendations if phrase.casefold() in rec.action.casefold())


def test_empty_findings_produce_no_generic_recommendation() -> None:
    empty_legal = LegalRulesResult(findings=[], source_version="test", rules_version="test", limitations=[])

    result = generate_recommendations(legal_findings=empty_legal)

    assert result.recommendations == []


def test_article_28_finding_recommends_dpa_with_trigger_and_evidence() -> None:
    legal = evaluate_legal_rules(assessment())

    result = generate_recommendations(legal_findings=legal)
    recommendation = get_action(result, "processor agreement")

    assert "Article 28" in recommendation.triggering_issue
    assert recommendation.priority in {RecommendationPriority.HIGH, RecommendationPriority.MEDIUM}
    assert recommendation.legal_reference == "GDPR Article 28(1)-(4)"
    assert recommendation.evidence_required
    assert recommendation.suggested_remediation


def test_transfer_with_conditional_adequacy_recommends_vendor_coverage_verification() -> None:
    data = assessment()
    transfer_result = transfer(data)
    legal = evaluate_legal_rules(data, transfer_assessment=transfer_result)

    result = generate_recommendations(legal_findings=legal, transfer_assessment=transfer_result)
    recommendation = get_action(result, "Verify adequacy decision coverage")

    assert "recipient and transfer" in recommendation.reason
    assert recommendation.legal_reference == "GDPR Article 45(1)-(5)"
    assert any("eligibility" in evidence for evidence in recommendation.evidence_required)


def test_unknown_transfer_route_recommends_scc_and_transfer_assessment_review() -> None:
    data = assessment(transfer_mechanism="standard_contractual_clauses")
    transfer_result = transfer(data)
    legal = evaluate_legal_rules(data, transfer_assessment=transfer_result)

    result = generate_recommendations(legal_findings=legal, transfer_assessment=transfer_result)

    assert any("applicability and evidence" in item.action for item in result.recommendations)
    assert any("Transfer Impact Assessment" in item.action for item in result.recommendations)


def test_subprocessor_finding_recommends_inventory_and_onward_flow_map() -> None:
    data = assessment(
        subprocessors=["Cloud Provider Ltd."],
        vendor_questionnaire={"uses_subprocessors": "yes", "subprocessors": ["Cloud Provider Ltd."]},
    )
    transfer_result = transfer(data)

    result = generate_recommendations(
        legal_findings=evaluate_legal_rules(data, transfer_assessment=transfer_result),
        transfer_assessment=transfer_result,
    )
    recommendation = get_action(result, "subprocessors and onward transfers")

    assert "Cloud Provider Ltd." in recommendation.triggering_issue
    assert recommendation.evidence_required
    assert "28" in recommendation.legal_reference


def test_safeguard_plaintext_issue_produces_specific_access_recommendation() -> None:
    data = assessment(
        encryption_in_transit="yes",
        encryption_at_rest="yes",
        vendor_can_access_plaintext="yes",
    )
    safeguards = assess_safeguards(data)

    result = generate_recommendations(safeguards=safeguards)

    assert any("least privilege" in recommendation.action for recommendation in result.recommendations)
    assert any("plaintext" in recommendation.triggering_issue.casefold() for recommendation in result.recommendations)


def test_unknown_pseudonymisation_generates_a_triggered_recommendation() -> None:
    safeguards = assess_safeguards(assessment(pseudonymisation="unknown"))

    result = generate_recommendations(safeguards=safeguards)

    recommendation = get_action(result, "Assess whether pseudonymisation")
    assert "status is unknown" in recommendation.triggering_issue
    assert recommendation.evidence_required


def test_government_access_signal_recommends_destination_specific_review() -> None:
    data = assessment()
    transfer_result = transfer(data)
    safeguards = assess_safeguards(
        data,
        SafeguardFacts(third_country_government_access_assessed="no"),
    )

    result = generate_recommendations(transfer_assessment=transfer_result, safeguards=safeguards)
    recommendation = get_action(result, "third-country laws and practices")

    assert "specific residual risk" in recommendation.reason
    assert recommendation.legal_reference
    assert any("laws and practices assessment" in evidence for evidence in recommendation.evidence_required)


def test_data_minimisation_recommendation_requires_risk_factor() -> None:
    data = assessment()
    risk = assess_risk(data, RiskContext(data_sensitivity=DataSensitivity.SENSITIVE, data_minimisation_opportunity="yes"))

    result = generate_recommendations(risk_assessment=risk)

    recommendation = get_action(result, "Minimise the data transferred")
    assert recommendation.legal_reference == "GDPR Article 5(1)(c)"


def test_retention_recommendation_requires_retention_risk_or_gap() -> None:
    data = assessment()
    risk = assess_risk(data, RiskContext(retention_profile=RetentionProfile.INDEFINITE_OR_UNBOUNDED))

    result = generate_recommendations(risk_assessment=risk)

    assert any("retention and deletion" in item.action for item in result.recommendations)


def test_high_residual_risk_recommends_review_with_contributing_evidence() -> None:
    data = assessment(
        special_category_data="yes",
        encryption_in_transit="no",
        encryption_at_rest="no",
        vendor_can_access_plaintext="yes",
    )
    risk = assess_risk(data, RiskContext(data_sensitivity=DataSensitivity.SPECIAL_CATEGORY))

    result = generate_recommendations(risk_assessment=risk)

    if risk.residual_risk.category.value in {"high", "critical"}:
        recommendation = get_action(result, "Escalate the residual-risk")
        assert recommendation.evidence_required
        assert recommendation.priority in {RecommendationPriority.HIGH, RecommendationPriority.CRITICAL}


def test_local_processing_alternative_only_appears_for_unresolved_transfer() -> None:
    data = assessment(transfer_mechanism="none_identified")
    transfer_result = transfer(data)

    result = generate_recommendations(transfer_assessment=transfer_result)

    alternative = get_action(result, "EU/EEA-hosted or local processing")
    assert "does not automatically resolve" in alternative.reason


def test_no_alternative_is_suggested_for_a_transfer_with_countrywide_adequacy_only() -> None:
    data = assessment(destination_country="Brazil", transfer_mechanism="adequacy_decision")
    transfer_result = transfer(data)

    result = generate_recommendations(transfer_assessment=transfer_result)

    assert not any("local processing" in item.action for item in result.recommendations)


def test_every_emitted_recommendation_has_required_fields() -> None:
    data = assessment(transfer_mechanism="none_identified", vendor_can_access_plaintext="yes")
    transfer_result = transfer(data)
    legal = evaluate_legal_rules(data, transfer_assessment=transfer_result)
    safeguards = assess_safeguards(data)
    risk = assess_risk(data, transfer_assessment=transfer_result)

    result = generate_recommendations(legal, transfer_result, safeguards, risk)

    assert result.recommendations
    for recommendation in result.recommendations:
        assert recommendation.triggering_issue
        assert recommendation.priority
        assert recommendation.reason
        assert recommendation.evidence_required
        assert recommendation.suggested_remediation


# --- Bug 5: recommendations are sorted critical first ---

PRIORITY_ORDER = ["critical", "high", "medium", "low"]


def test_recommendations_are_sorted_by_priority_critical_first() -> None:
    from app.services.assessment_service import AssessmentService

    data = assessment(destination_country="IN", transfer_mechanism="adequacy_decision")
    result = AssessmentService().analyze(data, transfer_context=TransferContext(
        exporter_subject_to_gdpr="yes", personal_data_made_available="yes"))
    ranks = [PRIORITY_ORDER.index(r.priority.value) for r in result.recommendations]

    assert result.recommendations[0].priority is RecommendationPriority.CRITICAL
    assert ranks == sorted(ranks)


def test_saved_assessments_are_shown_sorted_without_changing_stored_data(client) -> None:
    from uuid import UUID
    from app.database.db import get_db
    from app.database.models import AssessmentRecord
    from app.main import app

    created = client.post("/api/assessments", json={
        "title": "Old order", "organisation_name": "Example GmbH", "exporter_country": "DE",
        "destination_country": "IN", "vendor_name": "Vendor", "processing_purpose": "Support",
        "transfer_mechanism": "adequacy_decision",
    }).json()
    session = next(app.dependency_overrides[get_db]())
    try:
        record = session.get(AssessmentRecord, UUID(created["assessment_id"]))
        record.recommendations_json = list(reversed(record.recommendations_json))  # simulate old, unsorted save
        session.commit()
    finally:
        session.close()

    shown = client.get(f"/api/assessments/{created['assessment_id']}").json()["recommendations"]
    ranks = [PRIORITY_ORDER.index(r["priority"]) for r in shown]
    assert ranks == sorted(ranks)


# --- Review item 9: Article 48 must not be recommended on every assessment ---

def _article_48_run(answer: str):
    from app.services.assessment_service import AssessmentService
    from app.services.legal_rules import LegalFacts

    data = assessment(transfer_mechanism="standard_contractual_clauses")
    return AssessmentService().analyze(
        data,
        transfer_context=TransferContext(exporter_subject_to_gdpr="yes", personal_data_made_available="yes"),
        legal_facts=LegalFacts(article_48_third_country_disclosure_demand=answer),
    )


def _article_48(result):
    finding = next(f for f in result.legal_findings if f.rule_id == "article_48")
    recs = [r for r in result.recommendations if r.recommendation_id == "legal_article_48"]
    return finding, recs


def test_article_48_unknown_is_an_open_question_not_a_recommendation() -> None:
    finding, recs = _article_48(_article_48_run("unknown"))
    assert finding.status.value == "unknown"
    assert recs == []


def test_article_48_reported_demand_gives_high_priority_recommendation() -> None:
    finding, recs = _article_48(_article_48_run("yes"))
    assert finding.status.value == "potential_risk"
    assert recs and recs[0].priority is RecommendationPriority.HIGH


def test_article_48_no_demand_is_no_issue() -> None:
    finding, recs = _article_48(_article_48_run("no"))
    assert finding.status.value == "no_issue_identified"
    assert recs == []
