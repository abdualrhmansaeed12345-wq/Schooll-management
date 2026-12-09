# Update 492: immutable legacy attendance recovery

The archived synthetic Update 490 browser fixture contains 23 changes for one complete finalized day. Its original outbox has two ordinary groups (20 + 3 changes). The original operation IDs, payload JSON, hashes, base revisions and original group membership are preserved in `fixtures/wire490.json`. Individual groups cannot satisfy the complete attendance rules. They are also not a strongly connected audit component.

The new `atomicAttendanceCohort492` capability is a narrow transport extension. It accepts 2–20 ordinary original operations for one daily or period attendance scope, with one new finalized lock and exactly one audit-chain addition and one mirrored audit entry. Multipart, financial, grade and other administrative operations are excluded. It verifies the original wire/hash, account, school, device and existing receipt status. Known historical split failures can be reconsidered; unrelated rejected business decisions require their existing review process. The unchanged authoritative 491 business rules validate the whole proposal before one database transaction commits all effects and all original receipts. Existing atomic audit recovery still requires its audit cycle.

The client waits for the advertised capability, validates the exact immutable originals and all status receipts, and holds a complete old cohort together. Applied status must account for every original at the same positive revision before a durable local checkpoint completes its original groups. A missing capability, hash mismatch, partial result, changed school/device or true business rejection cannot manufacture success.

## Tests

- `client.test.cjs`: 25 focused coordinator cases using the actual client source, archived synthetic wire and an explicitly controlled persistence/transport adapter. Covers the unchanged 20 + 3 fixture, capability negotiation, missing/extra/foreign scope, bad hashes, duplicate/missing/foreign status receipts, partial/different applied revisions, device/school changes, genuine-rejection exclusion, lost reply and persistence failure.
- `http-runner492.cjs` and `http-cases492.cjs`: eight scenarios against the exact self-contained Windows API binary, a new PostgreSQL cluster and validated localhost TLS. No installed school data or services are used. The runner refuses existing QA outputs and occupied QA ports, verifies source and backend hashes, and stops only its own server and PostgreSQL processes.
- Real HTTP coverage includes ordinary old rejection, retained audit SCC restriction, same-original recovery, a dropped reply after actual SQL commit, original per-operation receipts, idempotent replay, replica B equality by full and incremental pull, incomplete and malformed proposals, foreign class/day/year/user/device/school, wrong/missing hashes, duplicate IDs, prohibited extra payloads, stale current data, closed-year rules, partial/different-revision receipt fixtures, unrelated historical failures, and reopening after a local checkpoint fault.
- Receipt corruption cases insert only into a new synthetic `SCH-QA492...` school in a new `school_qa492_...` database. Arabic error messages are encoded as ASCII SQL hex literals and decoded as UTF-8 by PostgreSQL, avoiding the Windows psql argument-codepage mismatch.

The local persistence adapter does not constitute a native SQLite test. The runner's report explicitly keeps that limitation. Financial and grade business rules and all historical 491/490 test fixtures are unchanged.

## Execution

Run the coordinator and existing focused regressions from the project root:

```text
node --test --test-concurrency=1 Tests/Attendance492/client.test.cjs Tests/Attendance491/attendance.test.cjs Tests/Attendance491/batching.test.cjs Tests/Attendance491/review-regressions.test.cjs Tests/Attendance491/workflow-batching.test.cjs Tests/FinanceAdmin490/calendar.test.cjs Tests/FinanceAdmin490/mixed-queue.test.cjs
```

For real HTTP, first publish the server in Release for `win-x64`, self-contained, with `IncludeHostedProvisioning489=false`, into a fresh `C:\SchoolManagement_QA492_<name>\Backend492`. Pass its exact DLL SHA-256 and a new run ID:

```text
node Tests/Attendance492/http-runner492.cjs --run-id <new-run-id> --backend <fresh-C-QA-backend> --backend-sha256 <dll-sha256>
```

Ports 55593 and 58593 must be unused. The cluster is created under a new `C:\SchoolManagement_QA492_Attendance_<run-id>` directory. Results, request summaries, source hashes and shutdown verification are retained under `artifacts\Update492\Attendance\Http492-<run-id>`.
