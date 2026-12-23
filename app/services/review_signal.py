"""One review signal per assessment, used to colour routes and list rows.

This is a display grouping of results the engines already produced, not a new
legal conclusion. It lives on the server so the browser never decides what
counts as serious. Precedence, first match wins:

1. serious_issue: residual risk is high or critical, or at least one
   recommended action has critical priority (for example an adequacy claim
   with no decision on record, or no transfer mechanism identified).
2. unclear: the transfer status is indeterminate, residual risk could not be
   categorised for lack of key facts, or legal uncertainty is high/critical.
3. otherwise the transfer status itself: transfer_indicated or
   no_transfer_indicated.

High legal uncertainty is "unclear", not "serious": it means the outcome
depends on facts or law still to be confirmed, not that a problem was found.
"""

from enum import Enum
from typing import Any, Iterable, Mapping, Optional, Tuple

SERIOUS_RISK = {"high", "critical"}


class ReviewSignal(str, Enum):
    SERIOUS_ISSUE = "serious_issue"
    UNCLEAR = "unclear"
    TRANSFER_INDICATED = "transfer_indicated"
    NO_TRANSFER_INDICATED = "no_transfer_indicated"


def _value(item: Any) -> Any:
    return getattr(item, "value", item)


def _priority(recommendation: Any) -> Any:
    raw = recommendation.get("priority") if isinstance(recommendation, Mapping) else getattr(recommendation, "priority", None)
    return _value(raw)


def review_signal(transfer_status: Any, risk_categories: Mapping[str, Any], recommendations: Iterable[Any]) -> ReviewSignal:
    """Group stored results into one signal. Accepts enums or plain JSON values."""

    status = _value(transfer_status)
    residual = _value(risk_categories.get("residual"))
    legal = _value(risk_categories.get("legal_uncertainty"))
    if residual in SERIOUS_RISK or any(_priority(r) == "critical" for r in recommendations):
        return ReviewSignal.SERIOUS_ISSUE
    if status == "indeterminate" or residual == "insufficient_information" or legal in SERIOUS_RISK:
        return ReviewSignal.UNCLEAR
    if status == "transfer_indicated":
        return ReviewSignal.TRANSFER_INDICATED
    return ReviewSignal.NO_TRANSFER_INDICATED


def route_countries(questionnaire: Mapping[str, Any], transfer_analysis: Mapping[str, Any]) -> Tuple[Optional[str], Optional[str]]:
    """Exporter and destination as stored. New records hold ISO codes; records
    saved before codes existed hold names, which the browser looks up."""

    destination = transfer_analysis.get("destination_country_code") or transfer_analysis.get("destination_country")
    return questionnaire.get("exporter_country") or None, destination or None
