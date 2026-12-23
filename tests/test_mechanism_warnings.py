"""Bugs 3 and 4: contradictory or missing transfer mechanisms must be prominent."""

from app.schemas.assessment import AssessmentCreate
from app.services.assessment_service import AssessmentService
from app.services.legal_rules import FindingStatus
from app.services.recommendation_engine import RecommendationPriority
from app.services.transfer_analyzer import TransferContext, TransferStatus

INDICATED = TransferContext(exporter_subject_to_gdpr="yes", personal_data_made_available="yes")


def run(destination: str = "IN", mechanism: str = "adequacy_decision", context=INDICATED, **updates):
    data = AssessmentCreate(
        title="Mechanism test", organisation_name="Example GmbH", organisation_role="controller",
        exporter_country="DE", destination_country=destination, vendor_name="Vendor",
        vendor_role="processor", processing_purpose="Support", transfer_mechanism=mechanism, **updates,
    )
    return AssessmentService().analyze(data, transfer_context=context)


def finding(result, rule_id):
    return next(item for item in result.legal_findings if item.rule_id == rule_id)


# --- Bug 3: adequacy claimed where the knowledge base has no decision ---

def test_adequacy_claim_for_india_is_flagged_as_conflict() -> None:
    result = run()

    assert result.transfer_status is TransferStatus.TRANSFER_INDICATED
    assert result.transfer_analysis.mechanism_conflict is not None
    assert finding(result, "article_45").status is FindingStatus.POTENTIAL_RISK
    assert "no adequacy decision" in finding(result, "article_45").reasoning.casefold()


def test_adequacy_claim_without_decision_does_not_clear_article_46() -> None:
    result = run()

    assert finding(result, "article_46").status is not FindingStatus.NO_ISSUE_IDENTIFIED


def test_adequacy_conflict_produces_critical_recommendation() -> None:
    result = run()

    conflict = [r for r in result.recommendations if r.recommendation_id == "transfer_adequacy_claim_conflict"]
    assert conflict and conflict[0].priority is RecommendationPriority.CRITICAL


def test_false_adequacy_claim_scores_more_legal_uncertainty_than_admitting_no_mechanism() -> None:
    claimed = run(mechanism="adequacy_decision")
    admitted = run(mechanism="none_identified")

    assert claimed.legal_uncertainty.score > admitted.legal_uncertainty.score


def test_adequacy_claim_reported_outside_limited_us_framework_is_a_conflict() -> None:
    result = run(destination="US", adequacy_framework_coverage="no")

    assert result.transfer_analysis.mechanism_conflict is not None


def test_adequacy_claim_for_japan_is_not_a_conflict() -> None:
    result = run(destination="JP")

    assert result.transfer_analysis.mechanism_conflict is None
    assert not any(r.recommendation_id == "transfer_adequacy_claim_conflict" for r in result.recommendations)


def test_conflict_is_still_shown_when_transfer_status_is_indeterminate() -> None:
    result = run(context=TransferContext())

    assert result.transfer_status is TransferStatus.INDETERMINATE
    assert any(r.recommendation_id == "transfer_adequacy_claim_conflict" for r in result.recommendations)


# --- Bug 4: no mechanism identified needs a strong, careful warning ---

NO_MECHANISM_WARNING = (
    "Based on your answers, no transfer mechanism under GDPR Chapter V has been identified for this transfer. "
    "If that is correct, the transfer should not go ahead until a valid mechanism is in place. "
    "Get advice from a qualified privacy lawyer. This tool gives decision support, not legal advice."
)


def test_no_mechanism_uses_the_approved_warning_and_stays_potential_risk() -> None:
    article_44 = finding(run(mechanism="none_identified"), "article_44")

    assert article_44.status is FindingStatus.POTENTIAL_RISK
    assert article_44.reasoning == NO_MECHANISM_WARNING


def test_no_mechanism_produces_critical_recommendation_with_warning() -> None:
    result = run(mechanism="none_identified")

    warning = [r for r in result.recommendations if r.recommendation_id == "transfer_no_mechanism_identified"]
    assert warning and warning[0].priority is RecommendationPriority.CRITICAL
    assert warning[0].reason == NO_MECHANISM_WARNING
    assert any("transfer_no_mechanism" in i.issue or "no transfer mechanism" in i.issue.casefold()
               for i in result.human_review_indicators)


def test_no_mechanism_warning_is_not_shown_when_no_transfer_is_indicated() -> None:
    result = run(destination="FR", mechanism="none_identified")

    assert result.transfer_status is TransferStatus.NO_TRANSFER_INDICATED
    assert not any(r.recommendation_id == "transfer_no_mechanism_identified" for r in result.recommendations)
