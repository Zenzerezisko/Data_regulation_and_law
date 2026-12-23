"""Read-only list of accepted countries with backend-owned classifications."""

import json
from typing import List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from app.services.countries import all_countries
from app.services.transfer_analyzer import DEFAULT_RULES_PATH

router = APIRouter(prefix="/countries", tags=["countries"])


class CountryOption(BaseModel):
    code: str
    alpha3: str
    numeric: str
    name: str
    aliases: List[str]
    eu_eea: bool
    adequacy_scope: Optional[str]
    adequacy_reference: Optional[str]


class CountryListResponse(BaseModel):
    countries: List[CountryOption]
    transfer_rules_version: str
    note: str = (
        "EU/EEA and adequacy values come from the versioned transfer-rules knowledge base. "
        "No listed adequacy decision only means none is recorded there; verify against current Commission records."
    )


@router.get("", response_model=CountryListResponse, summary="List accepted countries (ISO 3166-1)")
def list_countries() -> CountryListResponse:
    rules = json.loads(DEFAULT_RULES_PATH.read_text(encoding="utf-8"))
    eu_eea = {item["code"] for item in rules["eu_eea_jurisdictions"]}
    adequacy = {item["country_code"]: item for item in rules["adequacy_decisions"]}
    return CountryListResponse(
        countries=[
            CountryOption(
                **country.model_dump(),
                eu_eea=country.code in eu_eea,
                adequacy_scope=adequacy.get(country.code, {}).get("scope"),
                adequacy_reference=adequacy.get(country.code, {}).get("decision_reference"),
            )
            for country in sorted(all_countries(), key=lambda c: c.name)
        ],
        transfer_rules_version=rules["knowledge_base_version"],
    )
