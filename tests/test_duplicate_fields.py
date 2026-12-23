"""Duplicate questionnaire fields are removed; old names still work."""

from uuid import UUID

import pytest

from app.schemas.assessment import AssessmentCreate
from app.schemas.assessment_result import AssessmentQuestionnaireSnapshot

REMOVED = ["secondary_purposes", "encryption_key_control", "scc_status",
           "data_exporter_country", "importer_country", "third_country_access"]

BASE = {
    "title": "Duplicates", "organisation_name": "Example GmbH", "organisation_role": "controller",
    "exporter_country": "DE", "destination_country": "US", "vendor_name": "Vendor",
    "vendor_role": "processor", "processing_purpose": "Support",
}


@pytest.mark.parametrize("field", REMOVED)
def test_duplicate_field_is_no_longer_part_of_the_schema(field: str) -> None:
    assert field not in AssessmentCreate.model_fields


@pytest.mark.parametrize("legacy,check", [
    ({"secondary_purposes": "yes"}, lambda a: a.other_secondary_purposes.value == "yes"),
    ({"encryption_key_control": "Exporter HSM"}, lambda a: a.encryption_key_ownership == "Exporter HSM"),
    ({"scc_status": "available"}, lambda a: a.evidence.scc_documentation.value == "available"),
    ({"importer_country": "IN"}, lambda a: a.destination_country == "IN"),
])
def test_old_field_names_are_translated_to_the_kept_field(legacy, check) -> None:
    assert check(AssessmentCreate(**BASE, **legacy))


def test_kept_field_wins_when_both_old_and_new_are_sent() -> None:
    data = AssessmentCreate(**BASE, encryption_key_ownership="Exporter", encryption_key_control="Vendor",
                            evidence={"scc_documentation": "not_available"}, scc_status="available")
    assert data.encryption_key_ownership == "Exporter"
    assert data.evidence.scc_documentation.value == "not_available"


def test_third_country_access_answer_now_reaches_the_risk_engine() -> None:
    snapshot = AssessmentQuestionnaireSnapshot(**BASE, third_country_access="yes")
    assert snapshot.risk_context.government_access_assessment_complete.value == "yes"


def test_scc_documentation_in_evidence_removes_the_scc_uncertainty_factor(client) -> None:
    payload = {**BASE, "transfer_mechanism": "standard_contractual_clauses",
               "evidence": {"scc_documentation": "available"},
               "transfer_context": {"exporter_subject_to_gdpr": "yes", "personal_data_made_available": "yes"}}
    body = client.post("/api/assessments", json=payload).json()

    assert not any(f["factor_id"] == "scc_documentation" for f in body["legal_uncertainty"]["factors"])


def test_saved_assessment_with_old_field_names_still_opens(client) -> None:
    created = client.post("/api/assessments", json=BASE).json()
    from app.database.db import get_db
    from app.database.models import AssessmentRecord
    from app.main import app
    session = next(app.dependency_overrides[get_db]())
    try:
        record = session.get(AssessmentRecord, UUID(created["assessment_id"]))
        record.questionnaire_json = {**record.questionnaire_json, "scc_status": "available",
                                     "encryption_key_control": "Exporter HSM", "third_country_access": "no"}
        session.commit()
    finally:
        session.close()

    response = client.get(f"/api/assessments/{created['assessment_id']}")
    assert response.status_code == 200
    q = response.json()["questionnaire"]
    assert q["evidence"]["scc_documentation"] == "available"
    assert q["encryption_key_ownership"] == "Exporter HSM"
    assert q["risk_context"]["government_access_assessment_complete"] == "no"
    assert not set(REMOVED) & set(q)


@pytest.mark.parametrize("given,expected_other", [
    ({"risk_context": {"government_access_assessment_complete": "yes"}}, ("safeguard_facts", "third_country_government_access_assessed", "yes")),
    ({"safeguard_facts": {"third_country_government_access_assessed": "no"}}, ("risk_context", "government_access_assessment_complete", "no")),
])
def test_one_government_access_answer_fills_both_duplicate_fields(given, expected_other) -> None:
    snapshot = AssessmentQuestionnaireSnapshot(**BASE, **given)
    section, field, value = expected_other
    assert getattr(getattr(snapshot, section), field).value == value
