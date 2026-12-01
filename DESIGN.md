# Design

## Interpretation

One warehouse, one shuttle, instant operations. A **pallet record is one stay**: it begins at load and
ends at unload. The system records where stock is and who moved it. It does not model hardware.

## Architecture

```
React SPA  ──HTTPS + JSON, "Authorization: Token …"──▶  Django REST API  ──▶  SQLite (local) / PostgreSQL (hosted)
  pages → usePolling / api()                              views → serializers → services.py → models + constraints
```

- **Views** handle HTTP and permissions. **Serializers** validate input shape. **`services.py`** holds state rules inside transactions. **Database constraints** are the final guarantee.
- The UI holds no authoritative state. After each operation it fetches the warehouse again; there are no optimistic updates, so the map never shows a change the server did not accept.

## Data

```
User (username, role, is_active) 1──* AuthToken (digest, expires_at)
User 1──* Pallet (loaded_by) and 1──* Pallet (unloaded_by)
Location (code, column, row, is_transfer) 1──* Pallet
Shuttle (identifier, status, battery_percent)
Pallet (pallet_number, barcode, item_name, quantity, location, loaded_at, loaded_by, unloaded_at, unloaded_by)
```

- `unloaded_at IS NULL` means **in stock**. There is no separate occupancy flag that could disagree with it.
- Partial unique constraints on in-stock rows: one pallet per location, unique pallet number, unique barcode.
- Check constraints: quantity 1-100,000; no stock at A1; both unload fields set together; unload not before load.
- The 25 locations are created by a data migration.
- One table serves current stock, movement history and the chart.

## Authentication and permissions

- A custom user model with exactly **one role**. Permission classes check it on every protected endpoint; the UI hides what a role cannot use, but the API decides.
- Sign-in returns a random token. The database stores only its SHA-256 digest. It expires after 12 hours. Each sign-in is a separate session.
- **Why a bearer token instead of cookies:** UI and API are hosted on different domains. This avoids third-party cookie restrictions, and because browsers do not attach the header automatically, cross-site request forgery does not apply. The cost is that scripts can read the token (see limitations). `sessionStorage` limits how long it persists.
- DRF's built-in token was not used: it never expires and allows only one per user.
- Role, active state and token are read on each request, so removing access or changing a role takes effect at once. Password reset and removal also delete the user's sessions.

### User administration

- Admins create **auditors and technicians** only, as the brief describes role assignment.
- **Admin accounts are protected:** they cannot be demoted or removed through the API, and one admin cannot reset another's password. This prevents lock-out.
- **Remove access = deactivate.** Deleting would break "who moved this pallet". Access can be restored. A removed username stays reserved.
- Usernames are unique ignoring case. Passwords: 12-128 characters, no whitespace, not common or too similar to the username. Seeding checks length and whitespace only, so supplied evaluation passwords are accepted.
- After 10 failed sign-ins in 5 minutes for the same address and username: `429`. Wrong password, unknown user and removed access give the same message.

## Validation

| Field | Rule |
| --- | --- |
| Pallet number | 1-32 letters, digits, hyphens; starts with letter or digit; stored upper case |
| Barcode | 4-64 letters, digits, hyphens; case sensitive. No checksum, because no barcode standard was specified |
| Item name | 1-120 characters after trimming |
| Quantity | Whole number 1-100,000; decimals and booleans are rejected, not rounded |
| Destination | A2-E5; A1 and unknown codes rejected |

Pallet numbers and barcodes must be unique **among stock currently in the warehouse**. They can be reused after unload, since a physical pallet can return.

The UI repeats these rules for quick feedback. The API is the authority.

## Workflows and failure handling

**Load:** validate → in one transaction, lock the shuttle row, check its status, check location and duplicates, insert. If a concurrent request still wins, the unique constraint rejects the insert and the API returns a readable `409`.

**Unload:** the request names the location **and the pallet id the user saw**. If the location is empty or holds another pallet, the API returns `409` and changes nothing. Without this, a stale screen could remove a newly loaded pallet. The UI also asks for confirmation (the action cannot be undone) and disables the button if the location changes while the dialog is open.

**Shuttle:** `maintenance` and `offline` block load and unload. `idle` and `charging` allow them: operations are instant, and the brief defines no battery rule, so battery level is information only. All operations lock the one shuttle row, so they run one at a time.

| Situation | Behaviour |
| --- | --- |
| Double click / double submit | Button disabled while saving; constraints block a duplicate |
| Response lost during load | UI says the result is **unknown** and asks the user to check the map. A retry of a load that did succeed is rejected as a conflict, not duplicated |
| Destination taken while the form is open | Warning, submit disabled, typed values kept |
| Polling fails | Last data stays visible with a time-stamped "may be out of date" warning; retries continue |
| Slow, old poll response | A newer request aborts the older one, so old data cannot overwrite new |
| Session expired or revoked | Next request returns `401`; the UI returns to sign-in with a message |
| Role changed during a session | API enforces it immediately; UI updates on the next navigation or `403` |
| Profile check finishes after sign-out | Ignored, because it belongs to an ended session |

**Live updates:** 3-second polling for the map (5 seconds for dashboard and shuttle) meets the five-second target under normal conditions with little complexity. WebSockets would need different server infrastructure. A slow network or a cold start can exceed five seconds. At this size (at most 24 pallets) returning the full floor is cheap.

## Seven-day history: what a bar means

- Seven calendar days ending **today**, in `WAREHOUSE_TIME_ZONE` (default Asia/Kolkata).
- **Past day:** pallets in stock at the **end of that day** (the following midnight).
- **Today:** pallets in stock **now**, labelled "Today". It equals the live counts.
- Free = 24 − occupied.

A pallet counts at time *t* when `loaded_at ≤ t` and it was not yet unloaded at *t*. The values are **calculated from the same pallet records as the map**, with no separate snapshot or invented chart table, so history and current state cannot disagree. A pallet loaded and unloaded on the same day appears in movements but not in that day's closing value. It is not a peak or an average.

**Sample data** is 16 synthetic stays dated relative to the first seed. On that day the closing values are 6, 8, 9, 8, 11, 10 and 12, leaving 12 pallets in stock. Later real activity changes today, and each day then closes with its real value.

## Trade-offs

| Choice | Benefit | Cost |
| --- | --- | --- |
| History derived on request | Consistent, no scheduled job | Cost grows with records inside the window; manual edits to timestamps would change the past |
| Polling | Simple, works on free hosting | Repeated requests even with no changes |
| Single pallet table | Few moving parts | No separate event log; user administration actions are not audited |
| Serialising on the shuttle | Easy to reason about | Would limit throughput with many shuttles |
| In-memory throttle | No extra service | Not shared between processes; resets on restart |

## Deferred

Admin audit log, pallet correction workflow, pagination and archiving, shared-store rate limiting, HTTP-only cookie sessions on a shared domain, push updates, idempotency keys, CI pipeline, UI component unit tests, and testing in other browsers and on real devices.
