"""Build app/knowledge_base/countries.json from ISO 3166-1 source data.

Usage:
    python scripts/build_countries.py path/to/iso3166-1.json

The input is the ISO 3166-1 file shipped in the pycountry package
(pycountry/databases/iso3166-1.json, from Debian iso-codes). pycountry is only
needed to regenerate this file; it is not a runtime dependency.

The curated aliases below are common English short forms and native-language
names that people type. They are lookup conveniences only and carry no legal
meaning. Run tests/test_countries.py after editing: it fails on any alias that
points to two different countries.
"""

import json
import sys
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "app" / "knowledge_base" / "countries.json"

CURATED_ALIASES = {
    # EU/EEA and nearby: native names
    "AT": ["Österreich"], "BE": ["België", "Belgique", "Belgien"], "BG": ["България", "Bulgariya"],
    "CH": ["Schweiz", "Suisse", "Svizzera"], "CY": ["Kypros"], "CZ": ["Czech Republic", "Česko"],
    "DE": ["Deutschland"], "DK": ["Danmark"], "EE": ["Eesti"], "ES": ["España"], "FI": ["Suomi"],
    "GR": ["Hellas", "Ellada", "Ελλάδα"], "HR": ["Hrvatska"], "HU": ["Magyarország"],
    "IE": ["Éire", "Republic of Ireland"], "IS": ["Ísland"], "IT": ["Italia"], "LT": ["Lietuva"],
    "LU": ["Lëtzebuerg", "Luxemburg"], "LV": ["Latvija"], "NL": ["The Netherlands", "Holland", "Nederland"],
    "NO": ["Norge", "Noreg"], "PL": ["Polska"], "RO": ["România"], "SE": ["Sverige"],
    "SI": ["Slovenija"], "SK": ["Slovensko", "Slovak Republic"],
    # Other common forms
    "GB": ["UK", "Great Britain", "Britain", "England", "Scotland", "Wales", "Northern Ireland"],
    "US": ["USA", "US", "United States of America"],
    "KR": ["South Korea", "Republic of Korea"], "KP": ["North Korea"],
    "RU": ["Russia"], "CN": ["China", "PRC", "People's Republic of China"], "IN": ["Bharat"],
    "BR": ["Brasil"], "MX": ["México"], "CI": ["Ivory Coast"], "CV": ["Cabo Verde"],
    "TR": ["Turkey", "Türkiye"], "VN": ["Vietnam"], "IR": ["Iran"], "SY": ["Syria"],
    "BO": ["Bolivia"], "VE": ["Venezuela"], "TZ": ["Tanzania"], "LA": ["Laos"], "MD": ["Moldova"],
    "CD": ["DR Congo", "DRC", "Democratic Republic of Congo"], "CG": ["Republic of the Congo"],
    "VA": ["Vatican", "Vatican City", "Holy See"], "FM": ["Micronesia"], "PS": ["Palestine"],
    "TW": ["Taiwan"], "BN": ["Brunei"], "AE": ["UAE"], "SA": ["KSA"], "NZ": ["Aotearoa"],
}


def main(source: Path) -> None:
    entries = json.loads(source.read_text(encoding="utf-8"))["3166-1"]
    countries = []
    for item in sorted(entries, key=lambda e: e["alpha_2"]):
        code = item["alpha_2"]
        name = item.get("common_name") or item["name"]
        aliases = [item["alpha_3"], item["name"], item.get("official_name", ""), *CURATED_ALIASES.get(code, [])]
        aliases = [a for a in dict.fromkeys(aliases) if a and a != name and a != code]
        countries.append({
            "code": code,
            "alpha3": item["alpha_3"],
            "numeric": item["numeric"],
            "name": name,
            "aliases": aliases,
        })
    unknown = set(CURATED_ALIASES) - {c["code"] for c in countries}
    if unknown:
        raise SystemExit(f"Curated aliases reference unknown codes: {sorted(unknown)}")
    OUTPUT.write_text(json.dumps({
        "schema_version": "1.0.0",
        "source": "ISO 3166-1 via pycountry (Debian iso-codes) plus curated aliases in scripts/build_countries.py",
        "note": "Country identifiers only. Legal classifications (EU/EEA, adequacy) live in transfer_rules.json.",
        "countries": countries,
    }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {len(countries)} countries to {OUTPUT}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(Path(sys.argv[1]))
