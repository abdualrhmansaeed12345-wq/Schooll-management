# Historical record storage gate725

`RecordWorkspace725.csproj` links the production SQLite implementation. Its
default synthetic fixture contains16,384 ordinary business rows and an
independent synchronization baseline; `--large` uses131,072 rows. Neither mode
counts attachment bodies as historical business records.

```sh
dotnet run --project Tests/RecordWorkspace725/RecordWorkspace725.csproj
dotnet run --project Tests/RecordWorkspace725/RecordWorkspace725.csproj -- --large
```

The assertions cover bounded startup output, every original page SHA and row
count, exact expanded JSON hashing, one-page COW edits, full compact saves,
idempotent receipt retry, restart, baseline preservation, school/generation
isolation, active origin leases beyond recovery retention, corrupt pages, and
the existing save guards. Native record projection is an explicit capability;
ordinary stored JSON never contains its transport markers.

## Authorized local fixture

An explicitly supplied local backup can be exercised without embedding its
path or values in source or CI:

```sh
dotnet run --project Tests/RecordWorkspace725/RecordWorkspace725.csproj -- --fixture /absolute/authorized/backup.json
```

This creates a disposable private directory, imports an isolated copy, exports
verified native pages for the real production signature oracle, applies one
test edit only to the copy, and checks a native save/restart plus the original
file hash. Temporary data is removed in `finally`. Logs contain counts, sizes,
phase durations, hashes and exception categories. They contain no record
values, usernames or credentials. CI never supplies a private fixture.

The legacy import used to prepare this local test loads the full input and is
not the native paged first-download path. Its native peak memory therefore
includes that preparation. The oracle runs with a128MiB V8 old-generation
limit. Its working set is also sampled independently: Linux fork/exec can
carry a large parent high-water mark into `resourceUsage().maxRSS`.

The actual native first-download/publish/cold-open path is covered separately
by `Tests/BootstrapStage724 --records [--large]`.

## Android WebView component gate

`Android/RecordWorkspace725.csproj` is a separate synthetic QA application:

- Package: `com.schoolqa.recordworkspace725`
- Activity: `com.schoolqa.recordworkspace725.RecordWorkspaceActivity`
- Framework/RID: `net10.0-android36.0` / `android-x64`
- Warm launch: fresh application data, no intent arguments.
- Cold launch: force-stop the process, retain its data, relaunch with the
  boolean intent extra `cold=true`.

The fixture has102,528 monthly assessment rows,125,312 grade submissions and
139,058 operation-ledger rows. IDs are globally scrambled by a deterministic
bijective mapping. More than400MiB of actual business JSON is written through
production storage, together with its synchronization baseline.

The activity loads the actual record/media runtime, canonical signature and
background Worker into Android WebView. It checks bounded clones, native page
reads and hashing, partial save receipts, packed baselines, rebasing to edited
live data, full compact fallback, a new native page generation, and process
cold reopening. Original untouched page hashes and isolation guards are
checked after writes.

Under the application's files directory, `result` and `cold` must each contain
exactly `PASS`. Copy `proof.json` after each stage. `progress`, `progress.jsonl`
and `failure.json` provide synthetic-only diagnostics. A passing component
test is followed by the actual application login/download/restart gate; it
does not establish performance on every physical Android phone.
