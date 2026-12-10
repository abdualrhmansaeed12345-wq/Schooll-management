# Explicit server restore512

The existing download/merge path remains available. The new explicit restore
requires a full authenticated manager snapshot for the same school and endpoint,
an exact reviewed revision, a saved encrypted local backup including the native
SQLite outbox, and a typed school/confirmation phrase. It starts a new empty
active browser journal against the downloaded baseline. Original operation IDs,
payloads and statuses remain unchanged in the backup and durable native
quarantine; they are not acknowledged, rewritten, or automatically replayed.

## Tests

Run from the source root:

```sh
node --test Tests/ServerRestore512/restore.test.cjs Tests/ServerRestore512/session.test.cjs
dotnet run --project Tests/ServerRestore512/ServerRestore512.csproj -- /absolute/fresh/test-directory
node --test Tests/ServerRestore512/restore.browser.test.cjs
```

The native console test writes `RESTORE512_NATIVE.json` to the supplied fresh
directory. It uses real SQLite transactions and encrypted recovery archives with
synthetic data only. It covers full and streamed partial saves, exact original
payload/receipt retention, missing or corrupt backups, wrong school/endpoint,
concurrent local writes, guarded compensation, a process killed after commit,
separate read-only recovery, ordinary489 backup compatibility, and the existing
LAN/VPN HTTPS policy. Never point this test at an existing school directory.

The Node suite executes the production coordinator, ACK planner, restore core
and ordinary download path with explicit synthetic native/HTTP boundaries. The
Chromium suite uses the production screen and these same controllers. It checks
the download choice, visible pending/rejected counts, required confirmation,
successful backup display, and failures that retain the original records and
journal. Set `SCHOOL512_SCREENSHOT_DIR` to collect synthetic screenshots.

The session suite also executes the actual `index.html` login and logout
functions, PBKDF2 password verification, existing manager-device trust,
`entry-workspace.js`, the sync flush and the production read-only save guard.
Native and browser review sessions can sign in and out without changing school
JSON, queue originals, device credentials or the existing official lock. Wrong
passwords, missing approval, wrong schools/endpoints and unresolved native saves
still fail. Native bridge/session-storage boundaries are synthetic in this Node
suite; it is not a native desktop GUI test.

The safe CI tree deliberately omits the private `Resources/Raw/index.html`.
`session-source512.json` therefore contains only the ten exact login/logout
function slices used by this suite, each with a SHA-256 digest. When the original
index is available, every slice must match it byte for byte. Only an absent
index permits the digest-checked fixture; a present but different index fails.
The fixture contains executable source, not school records or credentials.

Tests do not contact a live school, run a phone, or certify a native desktop GUI.
The browser test still requires an environment allowed to start Chromium.

## Integration

- `server-restore512-core.js` must load before `admin-auto-sync.js`.
- Native bootstrap advertises `__schoolNativeAuthoritativeRestore512` only in
  clients containing the native backup/quarantine path.
- `SchoolAutoSync.previewServerRestore512()` returns a review token without
  changing data. `applyServerRestore512(token, confirmation)` requires
  `{schoolId, phrase: 'استعادة نسخة الخادم', quarantineConfirmed: true}`.
- `school-sync-applied` fires after the accepted state is durably saved and after
  a failed replacement is durably compensated. The latter includes
  `restorationRolledBack512: true`; an unverified compensating save emits neither.
- Opening a quarantined backup sets `_localSyncV2.quarantineReviewOnly512`. The
  review space is separate from the active accepted school, and must stay
  blocked from sending old operations or saving business edits.
- Session login/logout in that review space reuses authentication and the
  previously approved manager device. It does not write login stamps, choose a
  different academic year, recreate the official lock, or flush the backup as
  a new school snapshot. Native logout still clears its session through the
  existing workspace command. An in-flight or failed native save is not
  reported as a completed save by this read-only shortcut.
