"""Bug 2: country names must resolve to ISO 3166-1 codes or be rejected."""

from uuid import UUID

import pytest

from app.schemas.assessment import AssessmentCreate
from app.services.countries import all_countries, resolve_country
from app.services.transfer_analyzer import TransferContext, TransferStatus, analyze_transfer

def valid_assessment(**updates) -> dict:
    payload = {
        "title": "Country test", "organisation_name": "Example GmbH", "exporter_country": "Germany",
        "destination_country": "United States", "vendor_name": "Example Vendor Inc.",
        "processing_purpose": "Support", "vendor_questionnaire": {"country_of_establishment": "United States"},
    }
    payload.update(updates)
    return payload


FULL_CONTEXT = TransferContext(exporter_subject_to_gdpr="yes", personal_data_made_available="yes")


@pytest.mark.parametrize("value", ["Germany", "Deutschland", "DE", "de", "DEU", " germany ", "Federal Republic of Germany"])
def test_german_names_and_codes_resolve_to_de(value: str) -> None:
    assert resolve_country(value).code == "DE"


@pytest.mark.parametrize("value,code", [
    ("Österreich", "AT"), ("Osterreich", "AT"), ("UK", "GB"), ("USA", "US"),
    ("South Korea", "KR"), ("The Netherlands", "NL"), ("Czech Republic", "CZ"),
])
def test_common_aliases_resolve(value: str, code: str) -> None:
    assert resolve_country(value).code == code


@pytest.mark.parametrize("value", ["Asdfgh", "", "Europe", "XX", "Korea"])
def test_unrecognised_or_ambiguous_names_do_not_resolve(value: str) -> None:
    assert resolve_country(value) is None


def test_no_alias_points_to_two_countries() -> None:
    # Building the index raises on a collision; this also checks all 249 load.
    assert len(all_countries()) == 249


def _assessment(destination: str) -> AssessmentCreate:
    return AssessmentCreate(
        title="t", organisation_name="o", organisation_role="controller",
        exporter_country="DE", destination_country=destination, vendor_name="v",
        vendor_role="processor", processing_purpose="p",
    )


def test_deutschland_is_eu_not_a_third_country() -> None:
    result = analyze_transfer(_assessment("Deutschland"), FULL_CONTEXT)

    assert result.status is TransferStatus.NO_TRANSFER_INDICATED
    assert result.destination_country_code == "DE"


def test_nonsense_destination_is_not_treated_as_a_third_country() -> None:
    result = analyze_transfer(_assessment("Asdfgh"), FULL_CONTEXT)

    assert result.status is TransferStatus.INDETERMINATE
    assert result.destination_country_code is None
    assert any("not a recognised country" in item for item in result.missing_information)


def test_api_rejects_unrecognised_country_with_clear_error(client) -> None:
    response = client.post("/api/assessments", json=valid_assessment(destination_country="Asdfgh"))

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert any(
        item["loc"][-1] == "destination_country" and "'Asdfgh' is not a recognised country" in item["msg"]
        for item in detail
    )


def test_api_rejects_unrecognised_vendor_country(client) -> None:
    payload = valid_assessment()
    payload["vendor_questionnaire"]["country_of_establishment"] = "Narnia"

    response = client.post("/api/assessments", json=payload)

    assert response.status_code == 422
    assert "'Narnia' is not a recognised country" in response.text


def test_api_stores_iso_codes(client) -> None:
    created = client.post(
        "/api/assessments",
        json=valid_assessment(exporter_country="Deutschland", destination_country="USA", organisation_country="germany"),
    )

    assert created.status_code == 201
    q = created.json()["questionnaire"]
    assert (q["exporter_country"], q["destination_country"], q["organisation_country"]) == ("DE", "US", "DE")


def test_countries_endpoint_lists_codes_with_backend_classifications(client) -> None:
    response = client.get("/api/countries")

    assert response.status_code == 200
    by_code = {item["code"]: item for item in response.json()["countries"]}
    assert by_code["DE"]["eu_eea"] is True
    assert by_code["IN"]["eu_eea"] is False and by_code["IN"]["adequacy_scope"] is None
    assert by_code["JP"]["adequacy_scope"] == "countrywide"
    assert by_code["US"]["adequacy_scope"] == "participating_organisations"
    assert by_code["DE"]["numeric"] == "276"


def test_previously_saved_assessment_with_free_text_country_still_opens(client) -> None:
    created = client.post("/api/assessments", json=valid_assessment()).json()

    from app.database.db import get_db
    from app.database.models import AssessmentRecord
    from app.main import app
    session = next(app.dependency_overrides[get_db]())
    try:
        record = session.get(AssessmentRecord, UUID(created["assessment_id"]))
        record.questionnaire_json = {**record.questionnaire_json, "destination_country": "Asdfgh"}
        session.commit()
    finally:
        session.close()

    response = client.get(f"/api/assessments/{created['assessment_id']}")
    assert response.status_code == 200
    assert response.json()["questionnaire"]["destination_country"] == "Asdfgh"
