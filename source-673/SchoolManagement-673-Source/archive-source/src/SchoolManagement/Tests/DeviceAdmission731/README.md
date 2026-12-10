# Device admission 731 regression

Run on Windows with .NET 10:

```text
dotnet run --project Tests/DeviceAdmission731/DeviceAdmission731.csproj -c Release
dotnet run --project Tests/DeviceAdmission731/DeviceAdmission731.csproj -c Release -- <fresh-output-root> --compat
```

The default run creates a new temporary fixture directory, refuses existing
output directories, and prints its result JSON path and observed process I/O.
It never reads school directories, credentials, publisher keys, or real services.
Windows CurrentUser DPAPI, SQLite, data binding, pending approval storage, the
app approval envelope, approval orchestration and workspace naming are actual
production code. The external publisher uses an ephemeral fixture-only RSA key
and a distinct `TEST731` grant format. The host service boundary is synthetic;
these tests do not claim to execute UAC, TLS health or the installed service.

`SchoolRoot731` selects the directory containing these exact linked sources:

- `SchoolDataBinding476.cs`
- `SchoolDataBinding481.cs`
- `SchoolAppApproval481.cs`
- `SchoolApplicationAuthorization481.cs`
- `WorkspacePolicy.cs`

For the before/after comparison, extract those files from the exact parent into
a separate directory and pass `-p:SchoolRoot731=<directory>` together with
separate intermediate/output directories. Run the same `--compat` cases. This
mode uses unchanged APIs, so an absent new API cannot explain a baseline fail.
The full run reaches new receipt/phase APIs through reflection and does not
compile against a copied implementation of either path.

There are 15 compatibility cases and 13 additional lifecycle cases. The four
expected behavior failures on parent `43a16e3dce4f26a7eb1b42b8aba5faa9c2d097cb`
are `legacy-current-without-history`, `manager-inventory-remains-guarded`,
`manager-files-covered-by-exact-digest`, and
`changed-files-before-apply-create`. These are expectations to verify with the
actual Windows run, not a claim that the parent or repair has already run.

The I/O observation uses identical complete 12 MiB synthetic data. It reports
actual process read bytes and time without a timing pass threshold. The security
assertions remain exact: digest formats, malformed/present history, foreign
schools, changed file contents/inventory, one-use context-bound pending receipts,
real final admission, preserved outbox/audit/identity bytes, mandatory host
completion, cancellation/retry and presentation failure isolation.

The legacy 256 MiB JSON inspection limit is unchanged. No large-JSON streaming
or memory improvement is asserted by this regression.
