"""Write a real API response to frontend/src/test/fixtures for component tests.

Run: python scripts/make_frontend_fixture.py  (uses a throwaway SQLite file)
The scenario: German controller, Indian vendor, adequacy wrongly claimed, so
the result contains a critical recommendation and more than five actions.
"""

import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:  # Windows keeps the SQLite file open
    os.environ["DATABASE_URL"] = f"sqlite:///{Path(tmp) / 'fixture.db'}"
    from fastapi.testclient import TestClient

    from app.main import app

    client = TestClient(app)
    payload = {
        "title": "Customer support outsourcing", "organisation_name": "Example GmbH",
        "organisation_country": "DE", "organisation_role": "controller", "exporter_country": "DE",
        "destination_country": "IN", "vendor_name": "Support Vendor Pvt Ltd", "vendor_role": "processor",
        "processing_purpose": "Customer support tickets", "transfer_mechanism": "adequacy_decision",
        "subprocessors": ["Cloud Host Ltd"],
        "transfer_context": {"exporter_subject_to_gdpr": "yes", "personal_data_made_available": "yes"},
    }
    created = client.post("/api/assessments", json=payload)
    created.raise_for_status()
    result = created.json()
    listing = client.get("/api/assessments").json()
    countries = client.get("/api/countries").json()
    out = ROOT / "frontend" / "src" / "test" / "fixtures"
    (out / "assessment.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
    (out / "assessment-list.json").write_text(json.dumps(listing, indent=1), encoding="utf-8")
    (out / "countries.json").write_text(json.dumps(countries), encoding="utf-8")
    print("recommendations:", len(result["recommendations"]), "first:", result["recommendations"][0]["priority"])
