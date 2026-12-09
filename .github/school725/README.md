# Builds in the new repository

The new workflows build the directly editable committed application. They do
not unpack a source archive during a build and do not use an APK from an older
repository as the current application.

## Reviewed inputs

`inputs.json` pins the canonical application tree, application identity, release
code/display version, original Android certificate and original Windows722
prerequisites. `verify_inputs.py` rejects a different source tree, project
version, repository, dirty tracked application file or untracked application
input. Update the tree pin only after reviewing the actual application changes.

The current input pin identifies the725 /13.10.533 candidate, including its
large-record workspace changes. The input pin alone is not runtime proof.
Release version changes belong in the application project and this manifest
together, after reviewing the actual changes and their required gates.

## Native regressions

Push a reviewed commit on `ci/725-*` to run `school725-native.yml`. This tests
production JavaScript and linked native SQLite storage on Windows and Linux.
The large-record case runs on Linux after both platform jobs succeed. Its
memory and data-integrity evidence is native-only; it cannot substitute for
first download, restart, edit, save and sync in actual Android WebView.

The canonical-record-stream regression exercises the private SQLite spool,
exact JavaScript UTF-16 identifier order, original-page reuse, bounded reads,
COW isolation, unsupported legacy values, stale/corrupt capabilities and cleanup.
The JavaScript oracle preserves the existing business signature and verifies
that canonical ordering does not read attachment bodies or alter saved order.
The spool lifetime test starts a separate process, keeps another cache live,
kills the first process, and verifies reclamation on the next workspace open.
Ownership receipts and an exclusive lease are required; unknown entries and
symbolic links or junctions are retained without following them.

## Android

Push on `build/725-android-*`. The workflow first requires the native regression
workflow, then publishes native APK and AAB from the same reviewed source. It
checks the actual asset bytes, all three native architectures, package ID,
version and AAB structure. The resulting artifact contains temporary format
signatures only and is not a delivery package.

Original owner signing occurs locally:

1. `sign-local.py` accepts the downloaded build inputs, expected commit, reviewed
   input manifest, existing private owner ZIP/password file and committed
   `tools/update627/detached627.py`. It verifies the package digests and original
   certificate before producing only public signatures.
2. `finish-local.py` assembles these signatures into a fresh output directory,
   verifies APK v2/v3 and AAB signing, original certificate and manifest, and
   verifies that every compiled payload byte is unchanged.

The signing report always calls these files candidates. End-to-end Android
checks remain an independent gate before distribution. No owner key or
password belongs in GitHub, a workflow, or an artifact.

The CI-only `ci/725-first-download-retry` branch can retest the exact original725
packages from run47573251007 after a harness correction. Its committed
`first-download-retry-inputs.json` pins the source, application tree, original
repository/ref/version/certificate, both artifact IDs and ZIP/file SHA256 values.
The retry requires the original native, large-record and Android jobs plus the
server-build/upload steps to have succeeded; the later first-download failure
is the reason for retry, not a reason to compile different application bytes.
Current git application-tree identity is checked independently. No user-supplied
build override is accepted. The normal same-run Android workflow remains strict.
That retry is historical: it intentionally refuses the later canonical-stream
application tree. Rebuild and use the normal same-run gate for application fixes.
Seed failures publish only fixed assertion identifiers/lines, exception types,
HTTP action/status/code and SQLSTATE where available. Private seed logs, query
payloads, generated credentials, TLS private material and databases stay private.

## Windows

The exact original722 installer is used only for prerequisite binaries and a
known upgrade baseline. Its x64/x86 SHA256 values are retained independently
in the input resolver and full builder. Transfer its two measured chunks per
architecture into the new repository, reconstruct them and pin the successful
transfer run in `windowsBase.transferRun`. Required artifact names are
`SchoolSetup-722-base-x64` and `SchoolSetup-722-base-x86`, each containing
`SchoolSetup.exe`.

Push on `build/725-windows-*` to run `windows725-full-installer.yml`. All client,
server, installer and bridge components are rebuilt. The retained checks cover
the compiled component identity, resources, installer verification, fresh
prerequisites, pending-school preparation, actual722 upgrade, preservation of
synthetic data and service identity, rollback refusal, idempotence, and the
actual desktop admission screen on initial and cold startup.

The Windows PowerShell5 request transport writes without a UTF-8 preamble.
The focused `windows725-stdin-probe.yml` runs the actual validation function
against the unchanged production parser and rejects wrong-school, wrong-scope,
malformed and oversized requests. Its synthetic transport report is separate
from the real application's initial/cold UI evidence.

An authenticated large-school Windows edit/sync test is a separate requirement;
the packaging checks do not claim it. Nothing in these workflows updates a
live school, publishes to Google Play, or merges the branch automatically.

## Linux SyncApi

Push the same reviewed source on `build/725-sync-*`, or dispatch
`school725-sync.yml` on that branch. After the native regression workflow,
`build-sync725.py` publishes the self-contained Linux x64 server with hosted
provisioning enabled, runs the existing administrator regressions and actual
HTTP/PostgreSQL acceptance fixture on a newly created synthetic cluster, then
builds the existing Go bridge. It checks that every runtime file remains
unchanged during tests and matches the final ZIP.

The previous `package_hosted676.py` supports releases only through723. A bounded,
exact-match adapter in the new build script extends a temporary tooling copy
for725, preserves every prior release gate including723, and leaves the
committed application, business rules and original packaging tool unchanged.
The existing Hosted535 backup, migration, install/update verification and
checksum-pinned launcher are retained. The original corruption/unlisted-file
rejection tests run before packaging, and the final launcher runs in `check`
mode only.

The successful artifact contains `SchoolManagement.SyncApi-725-linux-x64-QA.zip`,
`school-sync-725.sh`, SHA256 checksums and source/build evidence. The separate
proof artifact contains bounded build logs and acceptance reports; it does not
contain the disposable PostgreSQL cluster or test database. Nothing is deployed.

This gate does not test a fresh systemd/HTTPS installation, an in-place upgrade
of an existing host, physical devices or the full Android large-school flow.
The package remains a QA candidate and reports these limits explicitly.
