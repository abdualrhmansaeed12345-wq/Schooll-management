# Transport repair512 acceptance

The fixture executes the loaded production transport form handlers. It does not
replace transport, finance, batching, or local validation with permissive mocks.
All school, person, account, vehicle, and password values are synthetic.

## Covered defects

- A trip form could save without its required driver. The form now selects an
  active driver explicitly and validates route, vehicle, date, capacity and
  driver availability before persistence.
- A fleet expense created its cost center with a transport audit, whereas the
  financial guard requires the established financial-management action. Posting
  now uses that action and preserves the original voucher/expense/journal rules.
- The original queue graph recognized `v12.costCenters` but omitted
  `financialCostCenters292`. A newly created center and its audit now travel with
  the exact expense vouchers referencing it. Unrelated groups remain separate.
- Maintenance and trip events changed their parent vehicle/trip without the
  required parent audit. Those coupled changes now carry their true before image.
- Fleet forms closed before durable confirmation. Rejected writes retain the
  form without ghost rows. Uncertain native writes retain their original IDs and
  can be retried without a second record, audit or expense.

The existing509 transport tests remain unchanged. Posted source amounts stay
protected; legitimate nonfinancial metadata can be edited under the existing
role, academic-year and financial-period rules.

## Local form and queue checks

```sh
node Tools/LocalValidation512/generate.cjs
node --test Tests/TransportRepair512/transport512.test.cjs
```

`ui-fixture.cjs` supplies a small deterministic DOM adapter only for capturing
the real UI save handlers. `transport512.browser.test.cjs` repeats six important
paths in Chromium with real controls, mobile and desktop viewports, and the same
production validation bundle. Set `SCHOOL512_SCREENSHOT_DIR` to retain the two
screenshots. Browser success must be reported from an actual browser run.

## Native HTTP and PostgreSQL checks

```sh
node Tests/TransportRepair512/cases512.cjs > transport-cases512.json
python Tests/TransportRepair512/http512.py \
  --pg-bin /path/to/postgresql/bin --pg-lib /path/to/postgresql/lib \
  --server /path/to/published/SchoolManagement.SyncApi \
  --source ServerV2/SchoolManagement.SyncApi \
  --cases transport-cases512.json --output /path/to/unique-diagnostics
```

On Windows use the published `.exe` and PostgreSQL Windows directories. The
runner creates and stops its own isolated database and application processes;
it does not connect to an existing school database. It verifies published rule
files and SQL against the current source before starting.

The generated corpus contains 15 accepted UI scenarios and 17 rejected packets
derived from those same snapshots. Accepted scenarios retain the actual queue
planner's 19 groups. Each original group is submitted and retried with the same
operation ID, payload and SHA256. A second device must receive the committed
changes. SQL witnesses check the exact synchronized rows, source-to-voucher
links, and balanced journal entries. Rejected packets must retain a Failed0
receipt and change neither the committed revision nor any business record.

The output `HTTP_TRANSPORT_REPAIR512.json` records the actual check count,
failure details, apphost and assembly hashes, loaded rule and SQL hashes, source
and case-file hashes, case outcomes, and confirmation that owned processes
stopped. A report is evidence only for the runtime and inputs named in it.
