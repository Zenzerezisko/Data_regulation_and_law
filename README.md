# Cross-Border Data Transfer Assessment Tool

A decision-support tool for screening international transfers of personal data under GDPR Chapter V. You describe a vendor relationship. The tool says whether a transfer is indicated, which facts and documents are missing, how exposed the arrangement looks, and what to do first.

It is not legal advice and it does not certify compliance. Every result says so, and every score shows the points behind it.

![Overview: a slowly turning globe with one route per saved assessment](docs/screenshots/desk-overview.png)

## The problem

Before personal data leaves the EU/EEA, an organisation has to work out:

1. whether a Chapter V "transfer" happens at all (the EDPB's three criteria);
2. which mechanism covers it (an adequacy decision, or Article 46 safeguards such as SCCs);
3. what risk remains after the vendor's safeguards.

In practice these answers live in spreadsheets, emails and vendor questionnaires. Unknowns get filled in with optimistic guesses, and nobody can say why one vendor was rated "medium" and another "high".

This tool keeps unknowns visible as unknowns. It separates the legal question from the risk question, and explains every number.

## Who it is for

- **Privacy and data-governance teams** triaging a backlog of vendor transfers: which ones need a lawyer now, and which only need a missing document.
- **DPOs and reviewers** who need a consistent first pass they can check line by line.
- **Procurement and security colleagues** who need to know what evidence to request from a vendor.

## Screenshots

| Results page: the answer first | New assessment: the globe turns to your route |
|---|---|
| ![Results page leading with "Serious issue found", the reason, and the first three actions](docs/screenshots/desk-result.png) | ![Assessment form with a small globe showing Germany to India](docs/screenshots/desk-new.png) |

| Transfer map | Register | Phone |
|---|---|---|
| ![Flat zoomable map with routes coloured by review signal](docs/screenshots/desk-map.png) | ![Assessment register with route and review signal columns](docs/screenshots/desk-assessments.png) | ![Overview on a 390px-wide phone](docs/screenshots/phone-overview.png) |

The screenshots use made-up demo vendors.

## How it works

All legal and risk logic runs in Python (`app/services/`). The React frontend only displays what the API returns.

| Step | Module | What it decides |
|---|---|---|
| Countries | `countries.py`, `knowledge_base/countries.json` | Turns "Deutschland", "DE" or "Germany" into one ISO code. Unrecognised names are flagged, never guessed. |
| Transfer | `transfer_analyzer.py`, `knowledge_base/transfer_rules.json` | Checks the EDPB's three cumulative criteria. One explicit "no" rules out a transfer. An unknown makes the result **indeterminate**. Also checks adequacy coverage and whether the claimed mechanism contradicts the knowledge base. |
| Legal rules | `legal_rules.py` | Screens GDPR provisions (Articles 6, 9, 28, 35, 44–49, …) as *no issue identified*, *potential risk* or *unknown*, each with the evidence still needed. |
| Safeguards | `safeguards_analyzer.py` | Reads encryption, key control, plaintext access and supplementary measures. |
| Risk | `risk_engine.py`, `knowledge_base/risk_factors.json` | An additive point model (see Scoring). |
| Actions | `recommendation_engine.py` | Turns findings into actions sorted critical → low. |
| Review signal | `review_signal.py` | Groups each result as *serious issue*, *unclear*, *transfer indicated* or *no transfer indicated*, with the reason in words. The globe, map and lists are coloured by this signal. |

## Worked example

An Irish company sends customer-support data to an Indian vendor. The questionnaire says the transfer relies on an **adequacy decision**, and the vendor reports SCC documents, encryption in transit and at rest, and access controls. The vendor's staff can read the data in plaintext.

1. **Transfer.** All three EDPB criteria are answered "yes", so the status is *transfer indicated*.
2. **Mechanism.** The knowledge base (version 2026-12-23) records no adequacy decision for India. The answer contradicts the knowledge base, so the tool does not accept it. It reports: *"Either the mechanism answer is wrong or the knowledge base is out of date. Until this is resolved, no transfer mechanism is established."*
3. **Scores**, each a sum of listed points:
   - Inherent risk **7** (low): one subprocessor +3, a cross-border route +4.
   - Residual risk **12** (low): 7, plus vendor plaintext access +14, minus encryption in transit −3, encryption at rest −3 and access controls −3.
   - Legal uncertainty **20** (medium): an adequacy claim not supported, +20.
   - Assessment uncertainty **14** (low): sensitivity, volume, minimisation, retention and safeguard facts are not given.
4. **Actions.** 17 actions. The first is **critical**: *"Resolve the contradiction: an adequacy decision is claimed that the knowledge base does not support"*. Two **high** actions follow: establish the Chapter V route, and map subprocessors.
5. **Answer.** The results page opens with **"Serious issue found"** and the reason *"1 critical action is open."*

The example shows two things. A low risk score does not mean "fine": the legal question and the risk question are scored separately. And the signal says exactly which rule fired.

## Scoring

The model is in [`app/knowledge_base/risk_factors.json`](app/knowledge_base/risk_factors.json), and every result lists the factors and points it used.

- **Four separate scores:**
  - *Inherent risk*: exposure before controls.
  - *Residual risk*: after reported controls.
  - *Legal uncertainty*: how unsettled the transfer's legal basis is.
  - *Assessment uncertainty*: how much is unknown.

  Mixing them would hide the difference between "risky" and "we don't know".
- **Bands:** 0–19 low, 20–39 medium, 40–69 high, 70–100 critical.
- **Unknown facts add no risk points.** They are scored as assessment uncertainty instead, so the tool never guesses the worst or the best.
- **Missing key facts:** if 3 or more of the 7 key facts are unknown, a low or medium residual score becomes **insufficient information**. A high or critical score from known facts is always kept.
- **Controls earn limited credit:** at most 25 points can be taken off. Good encryption cannot cancel out everything else.
- **A country alone adds no points.** Destination-specific exposure (for example, government access) is scored only from facts given about it.
- **Review signal**, first match wins:
  1. *Serious issue*: residual risk high or critical, or a critical action open.
  2. *Unclear*: the transfer is indeterminate, there isn't enough information, or legal uncertainty is high or critical.
  3. Otherwise, the transfer status.

**All weights are the author's own screening judgement.** They are not official values from the GDPR, the EDPB, the Commission or any supervisory authority, and they are not statistically calibrated. The file says this in `weights_disclaimer`, and the reasoning for each weight is in `rationale`.

## Limitations

- **Not legal advice, not a certification.** It is a structured first pass for a qualified reviewer.
- **The knowledge base is a snapshot.** Adequacy decisions change. Each result records the knowledge-base version it used (`last_verified` 2026-12-17). The tool does not check live sources.
- **The answers are self-reported.** The tool cannot verify that an SCC document exists or that encryption is really in place. It can only show that the answer was "yes".
- **Uncalibrated weights.** See Scoring. They rank and explain; they do not predict.
- **Destination when vendor and data location differ.** If the vendor's country of establishment is given, the analysis uses it as the destination, even when "destination country" names somewhere else. This needs a legal decision before it changes.
- **No login.** Anyone with the link can read saved assessments, so do not enter real personal data. Options are in [`docs/access-control-options.md`](docs/access-control-options.md).
- **Map coverage.** 11 very small territories have no map position, so their routes are listed but not drawn.

## Run it locally

Requirements: Python 3.12 and Node 20.19 or newer (Node 22 recommended, see `frontend/.nvmrc`).

```powershell
# Terminal 1: API
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2: website
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` for the site and `http://127.0.0.1:8000/docs` for the API.

Data is stored in `assessments.db` (SQLite) by default. Set `DATABASE_URL` to use PostgreSQL, for example `postgresql+psycopg://user:password@localhost:5432/assessments`. Saved results are snapshots: older assessments still open after the rules change, and fields added later, like the review signal, are worked out from what was stored.

### Tests

```powershell
pytest                      # backend: rules, scoring, API, old-record compatibility
cd frontend
npm run typecheck
npm test                    # components, contrast and text-size checks, globe logic
npm run build
npx playwright install chromium   # once
npm run e2e                 # browser test against a disposable database
```

`npm run gen:api` regenerates `src/types/api.generated.ts` from the API's OpenAPI schema, so the frontend types always match the backend.

## API

- `POST /api/assessments` runs every module and saves the result. Unknowns default to "unknown" and stay visible.
- `GET /api/assessments/{id}` returns the saved questionnaire and the full result, including `review_signal` and `review_reasons`.
- `GET /api/assessments?skip=0&limit=20` lists results newest first, with route countries and the review signal. `limit` is at most 100.
- `GET /api/countries` returns ISO countries with their EU/EEA status and adequacy coverage from the knowledge base.
- `POST /api/v1/assessments` is kept as a compatibility alias.

A full example request is in `tests/test_assessment_api.py` (`valid_assessment`).

## Deploy to Vercel

The Vercel configuration builds the Vite app and serves it through FastAPI on the same origin, with `/api/*` handled by the Python function. Vercel's filesystem is not persistent, so attach a hosted PostgreSQL database through the Vercel Marketplace (for example Neon). The integration should add `DATABASE_URL` or `POSTGRES_URL` to the project. Keep the project's Root Directory at the repository root. Keep credentials in Vercel's environment settings, never in Git.

## Design notes

- **The look:** a dark "night edition": serif headlines, plain sans text, thin rules instead of cards, and one muted gold accent.
- **Colour is never the only cue.** Each signal also has its own line pattern and its words.
- **The globe** is a canvas with land drawn as dots from world-atlas. Its motion:
  - stops when the tab is hidden;
  - follows the system reduced-motion setting and a switch in Settings;
  - drops to 30 fps with fewer dots on phones.
- **Fonts are bundled,** so the site makes no third-party requests.
