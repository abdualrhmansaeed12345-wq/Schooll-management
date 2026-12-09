# Transport 509 verification

All fixtures are synthetic. These tests neither read production databases nor contact a school endpoint.

## Covered behavior

The authenticated driver account must have an active, unique `staffId`. Its server projection contains only assigned operating routes, minimum pupil identity and transport fields, and administration-approved leave for the school date. It excludes leave reasons, addresses, health data, financial records, grades and credentials. Both SQL selection and shared JavaScript projection intersect morning/return assignment types with the driver's trip legs. A default driver keeps an undeclared opposite leg; a legacy unspecified subscription means round trip. The returned `driverTransport509.version509` marker is required by the updated login client.

A teacher submits a request for one selected month. A full school administrator approves an explicit amount in the salary currency. The existing `salaryDeductions` collection and unchanged PayrollV57 calculation supply the financial effect. Request, assignment, deduction and audit commit together, with deterministic linked IDs. Replays do not create another charge. Paid salaries, posted payroll, closed periods, incompatible currency, insufficient salary and insufficient capacity are rejected. Cancellation retains history and is blocked after payment/posting/closure. There is no implicit renewal or automatic cash voucher.

The new administrator UI waits for the existing native disk acknowledgement. Rejected saves undo only still-owned mutations. An uncertain acknowledgement after an accepted write retains the original IDs for retry, including the linked audit, without duplicating a deduction.

## Local domain and durability tests

```sh
node --test Tests/Transport509/transport.test.cjs Tests/Transport509/durable-ui.test.cjs
```

`durable-ui.test.cjs` executes the actual production commit helper in isolation. Its adapters simulate rejected saves, concurrent edits, delayed/uncertain native acknowledgements, the existing AutoSync gate and workspace changes.

## Real HTTP and PostgreSQL test

First publish `ServerV2/SchoolManagement.SyncApi` to a dedicated test directory. Then:

```sh
node Tests/Transport509/cases.cjs > /tmp/transport509.synthetic.json
python Tests/Transport509/http509.py \
  --pg-bin /path/to/postgresql/bin \
  --pg-lib /path/to/postgresql/lib \
  --server /path/to/published/SchoolManagement.SyncApi \
  --source ServerV2/SchoolManagement.SyncApi \
  --output /tmp/transport509-http-proof \
  --cases /tmp/transport509.synthetic.json
```

The harness creates and stops its own cluster and API processes on loopback. It checks real native validation, SQL state, immutable hash-bound ACK/status/retry, independent device pull, teacher and driver login projections, foreign-school refusal, route reassignment, leg-specific substitutions, disabled transport permissions and legacy Arabic driver/vehicle aliases. `HTTP509_TRANSPORT.json` records the checks and process cleanup.

## Real browser test and screenshots

```sh
SCHOOL509_SCREENSHOT_DIR=/tmp/transport509-browser \
  node --test Tests/Transport509/browser.test.cjs
```

This requires Playwright and Chromium. `CHROMIUM_EXECUTABLE` can select the Chromium executable. Every browser network request is intercepted; only a synthetic HTML origin is fulfilled. The actual portal, transport and account modules run against synthetic projected data. The eight tests cover driver phone/desktop views, teacher queue/retry/failed save, explicit administrator approval/cancellation, paid-salary refusal, account-to-driver binding, rejected-save rollback and uncertain native-ACK retry.

The account editor historically lives in `Resources/Raw/index.html`. CI intentionally excludes that historical file. `account-ui.fixture.json` contains only the three exact account-editor excerpts, together with their SHA-256; it contains no school data. `account-ui-extract.cjs` verifies its own hash and, whenever the original index is available, exact normalized-newline equality with those production excerpts. It never substitutes a separately implemented account editor.
