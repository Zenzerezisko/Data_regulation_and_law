"""The one-word review signal the globe and lists colour by.

The browser must not decide what counts as a serious issue, so the server
derives it from results it already stores (status, risk categories and
recommendation priorities). Older saved records carry the same fields, so
they get a signal too.
"""

from app.services.review_signal import ReviewSignal, review_signal, route_countries
from tests.test_assessment_api import valid_assessment

LOW = {"inherent": "low", "residual": "low", "legal_uncertainty": "low", "assessment_uncertainty": "low"}


def recs(*priorities: str) -> list[dict]:
    return [{"priority": p} for p in priorities]


def test_high_or_critical_residual_risk_is_a_serious_issue() -> None:
    for level in ("high", "critical"):
        assert review_signal("transfer_indicated", {**LOW, "residual": level}, recs("low")) is ReviewSignal.SERIOUS_ISSUE


def test_a_critical_action_is_a_serious_issue_even_when_risk_is_low() -> None:
    # e.g. an adequacy claim with no decision on record, or no mechanism identified.
    assert review_signal("transfer_indicated", LOW, recs("medium", "critical")) is ReviewSignal.SERIOUS_ISSUE


def test_serious_issue_wins_over_unclear() -> None:
    assert review_signal("indeterminate", {**LOW, "residual": "critical"}, []) is ReviewSignal.SERIOUS_ISSUE


def test_indeterminate_missing_facts_or_high_legal_uncertainty_is_unclear() -> None:
    assert review_signal("indeterminate", LOW, recs("high")) is ReviewSignal.UNCLEAR
    assert review_signal("transfer_indicated", {**LOW, "residual": "insufficient_information"}, []) is ReviewSignal.UNCLEAR
    assert review_signal("transfer_indicated", {**LOW, "legal_uncertainty": "high"}, []) is ReviewSignal.UNCLEAR


def test_otherwise_the_signal_is_the_transfer_status() -> None:
    assert review_signal("transfer_indicated", LOW, recs("high", "medium")) is ReviewSignal.TRANSFER_INDICATED
    assert review_signal("no_transfer_indicated", LOW, []) is ReviewSignal.NO_TRANSFER_INDICATED


def test_route_uses_the_iso_code_and_falls_back_to_old_free_text() -> None:
    assert route_countries({"exporter_country": "DE"}, {"destination_country": "US", "destination_country_code": "US"}) == ("DE", "US")
    # Saved before country codes existed: names are kept for the browser to look up.
    assert route_countries({"exporter_country": "Germany"}, {"destination_country": "United States"}) == ("Germany", "United States")
    assert route_countries({}, {}) == (None, None)


def test_list_returns_route_and_signal_so_the_map_needs_no_extra_requests(client) -> None:
    created = client.post("/api/assessments", json=valid_assessment())
    assert created.status_code == 201
    item = client.get("/api/assessments").json()["items"][0]
    assert item["exporter_country"] == "DE"
    assert item["destination_country"] == "US"
    assert item["review_signal"] in {s.value for s in ReviewSignal}
    detail = created.json()
    assert item["review_signal"] == review_signal(
        detail["transfer_status"], detail["risk_categories"], detail["recommendations"]
    ).value


def test_full_result_carries_the_same_signal(client) -> None:
    created = client.post("/api/assessments", json=valid_assessment()).json()
    opened = client.get(f"/api/assessments/{created['assessment_id']}").json()
    assert opened["review_signal"] == created["review_signal"] == review_signal(
        created["transfer_status"], created["risk_categories"], created["recommendations"]
    ).value


def test_reasons_say_which_rule_applied_and_only_for_the_winning_signal() -> None:
    from app.services.review_signal import review_reasons

    # A critical action with low risk: say that, not "risk is high".
    assert review_reasons("transfer_indicated", LOW, recs("critical", "critical", "high")) == ["2 critical actions are open."]
    assert review_reasons("indeterminate", {**LOW, "residual": "critical"}, recs("critical")) == [
        "Residual risk is critical.", "1 critical action is open."
    ]
    assert review_reasons("indeterminate", {**LOW, "legal_uncertainty": "high", "residual": "insufficient_information"}, []) == [
        "The answers given are not enough to decide whether Chapter V applies.",
        "Too many key facts are unknown to put residual risk in a category.",
        "Legal uncertainty is high.",
    ]
    assert review_reasons("transfer_indicated", LOW, []) == []


def test_full_result_carries_the_reasons(client) -> None:
    created = client.post("/api/assessments", json=valid_assessment(destination_country="IN", transfer_mechanism="adequacy_decision",
                                                                     vendor_questionnaire={**valid_assessment()["vendor_questionnaire"], "country_of_establishment": "India"})).json()
    assert created["review_signal"] == "serious_issue"
    assert any("critical action" in reason for reason in created["review_reasons"])
