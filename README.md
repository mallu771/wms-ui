# Warehouse Management System

A 5 × 5 pallet warehouse: A1 is the transfer point and the other 24 locations each hold one pallet.
React + TypeScript UI (Material UI, Recharts) over a Django REST Framework API.

- **Design decisions:** [DESIGN.md](DESIGN.md)
- **AI usage and verification:** [AI_USAGE.md](AI_USAGE.md)
- **Deployment steps:** [DEPLOYMENT.md](DEPLOYMENT.md)

## Links

| | URL |
| --- | --- |
| UI repository | `<UI_REPO_URL>` |
| API repository (setup: its `README.md`) | `<API_REPO_URL>` |
| Hosted UI / browser login | `<HOSTED_UI_URL>` |
| Hosted API | `<HOSTED_API_URL>` |

Hosted demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. Passwords are not published.

## Features

| Role | Map, pallet details, shuttle | Load / unload | Dashboard | User admin |
| --- | :-: | :-: | :-: | :-: |
| Admin | ✓ | ✓ | ✓ | ✓ |
| Auditor | ✓ | | ✓ | |
| Technician | ✓ | ✓ | | |

The map refreshes every 3 seconds while the tab is visible. Layouts work on desktop and phones.

## Supported runtimes

- Node.js **22** (`^20.19.0 || >=22.12.0`; tested on 22.23)
- Python **3.13** for the API

## Run locally

**1. API** (in the API repository)

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
export EVAL_ADMIN_USERNAME=demo_admin           EVAL_ADMIN_PASSWORD='<choose>'
export EVAL_AUDITOR_USERNAME=demo_auditor       EVAL_AUDITOR_PASSWORD='<choose>'
export EVAL_TECHNICIAN_USERNAME=demo_technician EVAL_TECHNICIAN_PASSWORD='<choose>'
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

**2. UI** (in this repository, second terminal)

```bash
npm install
npm start          # http://127.0.0.1:5173
```

If you open the UI on a different host or port, set the API's `CORS_ALLOWED_ORIGINS` to that exact origin.
`http://127.0.0.1:5173` and `http://localhost:5173` are allowed by default.

## UI environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `API_BASE_URL` | `http://127.0.0.1:8000` | API origin, without `/api`. `VITE_API_BASE_URL` and `REACT_APP_API_BASE_URL` are accepted as fallbacks. Applied at start or build time. |
| `HOST`, `PORT` | `127.0.0.1`, `5173` | Development server |
| `UI_BASE_URL` or `BASE_URL` | `http://127.0.0.1:5173` | Playwright's target |

## End-to-end tests

Start both servers first (the suite does not start them). In the test shell export the same six
`EVAL_*` values used for seeding.

```bash
npx playwright install chromium     # first time only
npm test
```

JSON report: `playwright-report/results.json`, or the path in `PLAYWRIGHT_JSON_OUTPUT_FILE`.

**Needs:** at least two free storage locations. Run against a **local** database, not the hosted demo:
the suite removes the stock it creates, but its movement records (`E2E-…`) and deactivated `e2e_…`
users remain, because the application never hard deletes history.

| File | Covers |
| --- | --- |
| `access.spec.ts` | Navigation per role, bad password, server-side token revocation on sign-out, a sign-out race, forbidden URLs, API role checks |
| `stock.spec.ts` | Load → inspect → reload → unload; validation and duplicates store nothing; lost response shown as "unknown" |
| `multi-session.spec.ts` | Other-session changes within 5 s; stale unload blocked in UI and API; simultaneous loads; stale-data warning and recovery |
| `admin.spec.ts` | Create → role change → password reset → access removal, observed from the affected user's own session |
| `dashboard-and-shuttle.spec.ts` | Dashboard against API values, today's history updates and past days do not, search, shuttle values |
| `mobile.spec.ts` | 360 px touch viewport: map, details, load dialog; no sideways page scroll on any page |

Tests arrange and verify data through the real API. Network interception is used only to create
failures or timing that cannot be produced reliably otherwise (a dropped request, a delayed response).

### Recorded results

See [docs/test-results.txt](docs/test-results.txt): **18 passed, 0 failed, 0 skipped** (Chromium,
SQLite, Linux). During development, the first run had 3 failures (a navigation accessibility fault),
and a later repeat run exposed an intermittent sign-out bug. Both were fixed in the application;
see AI_USAGE.md.

## Known limitations

- The session token is kept in `sessionStorage`: a script-injection flaw could read it. Each tab signs in separately.
- Updates use polling, not push. Polling pauses in hidden tabs and resumes immediately on return.
- Sample history is dated relative to the day of first seeding. With no further activity, the chart becomes flat after seven days. This is accurate, and re-seeding does not rewrite it.
- Shuttle values can only be changed directly in the database (editing was out of scope).
- Admin accounts are created by seeding or the Django shell, not in the UI.
- No way to edit or correct a pallet record; unload and load again.
- Login throttling is in memory, per server process. Behind a hosting proxy it effectively works per username, so someone could temporarily lock a known account for five minutes.
- The user list and database history are not paginated or archived.
- Re-running `seed_demo` (every hosted rebuild) resets the demo accounts' passwords, roles and access.
- Tested in Chromium only. Phone behaviour was checked by emulation, not on a physical device.
- Free hosting may sleep; the first request can take about a minute.

## Attribution

Built on open-source packages listed in `package.json` and `requirements.txt` (React, Vite, Material UI,
Recharts, Playwright, Django, DRF and others). No pre-existing application template or earlier project
code was used. See AI_USAGE.md for how the code was produced.
