# AI usage

## Tool

**Claude (Anthropic), working as a coding agent** with a cloud Linux shell. The session was configured
for model `claude-sonnet-5-5`.

## What the AI did

Starting from the assessment brief and a request for the complete project, the AI produced **the API,
UI, database design, tests, deployment configuration and this documentation**, and made the design
decisions recorded in DESIGN.md. It ran the commands described below in its own environment.

## Verification performed by the AI

| Check | Result |
| --- | --- |
| Django tests: role matrix, validation, conflicts, stale unload, constraint-level race path, sessions, throttle, seeding, day boundary | 18 pass on SQLite and PostgreSQL 16 |
| `makemigrations --check`, TypeScript `tsc --noEmit`, production build | Clean (Vite warns that one bundle is over 500 kB) |
| 8 simultaneous HTTP loads into one location, 5 rounds | Exactly one success per round, on `runserver` + SQLite and on gunicorn + PostgreSQL |
| Playwright against running servers | See `docs/test-results.txt` |
| Repeated suite runs on one database | Used to check that tests can be rerun |
| Screenshots at 1280 px and 360 px | Inspected for layout and chart values |

## Concrete corrections

1. **Navigation accessibility.** The first Playwright run failed 3 of 17 tests. Material UI `Tabs` did not put the "Main" label on the navigation landmark and presented page links as tabs. Replaced with a `nav` of links.
2. **Sign-out race (real application bug).** A repeat run failed once. Repeating that test showed that a `/auth/me/` request still in flight could finish after sign-out and restore the signed-in screen. Fixed in `AuthContext.tsx` by ignoring responses for ended sessions. A new test delays that response; it failed with the guard removed and passed with it.
3. **PostgreSQL test run.** 15 tests failed with `301` because the hosted HTTPS redirect applied to the plain-HTTP test client. Confirmed from the assertion output and made the redirect configurable (on by default).
4. **Phone header.** A 360 px screenshot showed a truncated title and wrapped sign-out button. Changed the phone layout.
5. **Type error** in test code found by `tsc` (Playwright had still run the tests).

## Not verified / remaining uncertainty

- The hosted deployment has not been created or tested. `render.yaml` files have not been run on Render.
- No physical phone, Safari, Firefox or screen-reader testing.
- No load, penetration or long-running test. Throttling behaviour behind a real proxy is untested.
- Tests and code were written by the same AI, so they can share wrong assumptions. No independent review was performed by the AI.
- Python versions other than 3.13 and Node versions other than 22 were not tried.

## Candidate review

<!-- Replace this section with your own work before submitting. Describe only what you actually did:
     what you read, ran, tested by hand, changed, and anything you still find uncertain. -->
_To be completed by the candidate._
