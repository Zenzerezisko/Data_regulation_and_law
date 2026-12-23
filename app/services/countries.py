"""Resolve user-entered country names and codes to ISO 3166-1 alpha-2 codes.

The data lives in knowledge_base/countries.json (built by
scripts/build_countries.py). Matching ignores case, accents, dots and extra
spaces, so "Deutschland", "germany", "DE" and "DEU" all resolve to "DE".
Anything else returns None; this module never guesses.
"""

import json
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, Optional

from pydantic import BaseModel

COUNTRIES_PATH = Path(__file__).resolve().parents[1] / "knowledge_base" / "countries.json"


class Country(BaseModel):
    code: str
    alpha3: str
    numeric: str
    name: str
    aliases: List[str]


class CountryDataError(RuntimeError):
    """Raised when countries.json is unreadable or two countries share an alias."""


def normalise_country_text(value: str) -> str:
    """Lower-case, strip accents and dots, and collapse whitespace."""

    decomposed = unicodedata.normalize("NFKD", value.casefold())
    without_accents = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return " ".join(without_accents.replace(".", "").split())


@lru_cache(maxsize=1)
def _load() -> tuple[List[Country], Dict[str, Country]]:
    try:
        data = json.loads(COUNTRIES_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise CountryDataError(f"Unable to load countries from {COUNTRIES_PATH}: {exc}") from exc
    countries = [Country(**item) for item in data["countries"]]
    index: Dict[str, Country] = {}
    for country in countries:
        for label in (country.code, country.name, *country.aliases):
            key = normalise_country_text(label)
            existing = index.get(key)
            if existing is not None and existing.code != country.code:
                raise CountryDataError(f"'{label}' matches both {existing.code} and {country.code}.")
            index[key] = country
    return countries, index


def all_countries() -> List[Country]:
    return list(_load()[0])


def resolve_country(value: Optional[str]) -> Optional[Country]:
    """Return the country for a code, name or alias, or None if not recognised."""

    if not value or not value.strip():
        return None
    return _load()[1].get(normalise_country_text(value))


def unrecognised_country_message(value: str) -> str:
    return (
        f"'{value}' is not a recognised country. Use an ISO 3166-1 code such as 'DE' "
        "or an English country name such as 'Germany'. GET /api/countries lists the accepted values."
    )
