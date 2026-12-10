# Windows x64 delivery for737

**Packaging revision:** [Windows package 738](../windows738/README.md) retains
application 737 / 13.10.545 and separately advances Windows component Numbers.
Use that route for an installed interim 737. Future Windows packages with changed
files must exceed Number 738, even if the next application build is named 738.
The original 737 workflow below describes historical delivery only.

This adapter builds **737 /13.10.545** from the frozen application tree
`b9b85d1c6f9c0b504d5781277ea751a9535e97b8`. The initial737 source was reviewed in
commit `2ec25cc3ac295fcf63b2d4b4aa190fb8b8fc6381`. The current frozen tree also includes
the reviewed corrections found by the first real CI run: strict server admission
and replay of transport credit applications, rejection of malformed or incomplete
applications, and the uniform warning spelling required by the original browser
assertion. Delivery tooling may be committed separately while this application
tree stays exact. All delivery reports identify the actual workflow commit, run
and application tree. No application files are changed by this adapter.

The workflow is `.github/workflows/school737-windows.yml`. It runs through
`workflow_dispatch` or a branch matching `build/737-windows-*`. Use a dedicated
build branch on the same delivery commit as the Android and Sync builds. The
workflow only has read permissions and only the fixed repository identity may
enter the Windows delivery job.

## Build and acceptance requirements

- Python3.12 and Node22 execute the exact737 source gate, generated-rule check and
 516 focused tests. Native SQLite regressions, real browser checks and the real
 HTTP/PostgreSQL Sync gate remain required reusable workflows.
- The disposable `windows-2025` runner installs .NET10/MAUI Windows, uses the
 committed Go module version, and parses the exact PowerShell harness under both
 PowerShell7 and Windows PowerShell5. No local Windows result is implied by the
 offline Python tests.
- The unchanged `.github/windows735/carrier735.py` verifier and bounded downloader
 retrieve the frozen734 full installer through the pinned transfer. The737 wrapper
 only binds the new target identity. Archive, receipt, repository, run, source,
 every payload member, prerequisites, SQL and installer bytes remain checked.
- Every737 application, Sync, setup and bridge component is rebuilt. The package
 retains only the verified old prerequisites/VPN installer/SQL. Actual compiled
 metadata and hashes must match the new package.
- The final executable performs fresh installation checks, rollback regressions,
 pending-transaction refusal and real **734→737** file transactions. Synthetic
 school files, host identity, certificates and outbox markers must remain byte
 identical. Repeating the update must be idempotent.
- The source `UpgradeWizard736` test drives the actual **تحديث النظام المثبت**
 button in the final full installer, with the **All** scope. It must update all
 three components to737, preserve synthetic unmanaged files, retain one rollback
 transaction and pass the final executable's package verification. The GUI test
 uses a separate extracted734 fixture and cannot target a production school.
 The CI-only `upgrade_wizard737.py` adapter reads the actual selected scope via
 the WinForms ComboBox's supported `ValuePattern.Current.Value`. It requires the
 exact original test/project hashes, writes a separate temporary test project,
 and adapts only scope/log observations. Before reading the initially collapsed
 execution log, it invokes the real visible/enabled `toggleSetupLog` button with
 its exact Arabic show-details label, then waits for visible `setupLog` and the
 hide-details label. The original success/failure completion strings, exact
 Arabic All label, all13 assertions, actual update-button invocation and file
 transactions remain mandatory. The
 application source and produced installer are never patched by this adapter.
- The exact installed737 desktop must open its original admission controls and
 produce a valid SAPP481 request during initial and cold launches, then close
 normally. No valid school admission is fabricated.

## Frozen input route

The verifier reads `.github/windows735/carrier-transfer735.json` unchanged:

| Input | Exact identity |
| --- | --- |
| Transfer repository ID |1489506690 |
| Transfer run / artifact |48284506665 /16273992051 |
| Archive SHA256 |`636003081b785a5d164172aa882d4e188a767b38c47dcefaad6d1ca2e4952101` |
| Baseline executable |`SchoolSetup-734-x64.exe` |
| Executable SHA256 |`4d73804f7b3928e67ffeced65efbdc0d60c65eea4d6f402e8647797ce5cd4cd7` |
| Historical734 origin run |47976241851 |

Retrieval verifies live metadata and rejects expired or replaced artifacts. The
saved historical receipt is evidence of origin; it is not a new execution of the
old workflow. No722,732 or735 upgrade is claimed by this route. The existing
Windows executable is unsigned; the workflow reports that actual status and does
not create a publisher identity. The application ID and original Android owner
certificate remain pinned separately in `verify_inputs.py` and `carrier737.py`.

## Proofs and outputs

`split_delivery.py` refuses to publish unless all required checks completed with
their exact expected exit codes. It binds `WINDOWS737_BUILD.json`,
`DESKTOP737_UI.json`, `COMPILED_COMPONENTS737.json`, `FULL_PACKAGE_BUILD462.json`,
`CARRIER734_INPUTS737.json` and `UPGRADE_WIZARD736.json` to the same delivery subject.
The GUI proof must contain all13 frozen assertions and the final executable hash.
The delivery manifest also hashes `UPGRADE_WIZARD737_ADAPTER.json`, which records
the exact original/generated test hashes and the live scope/log UI observations.

The workflow retains `SchoolSetup-737-x64.exe`, `SHA256SUMS.txt`,
`WINDOWS737_DELIVERY.json` and diagnostic reports. It also provides up to three
300MiB byte segments with individual hashes and a verified exact reconstruction;
the complete EXE is the primary deliverable. No accepted delivery is produced when
any build, native, browser, Sync, desktop, preservation or final proof check fails.

These are synthetic-school acceptance checks. They do not establish operation of
an approved production service, authenticated production editing, large-school
Windows capacity or the same-folder running-installer replacement case. Those
limitations stay explicit in the generated proof.

## Offline contract checks

```sh
python3 -B .github/windows737/test_adapter737.py
python3 -B .github/windows737/test_delivery737.py
python3 -B .github/windows735/test_carrier735.py
python3 -B .github/windows735/test_delivery735.py
python3 -B .github/windows735/test_download735.py
```

These tests verify rejection behavior, evidence binding, frozen carrier code and
exact segment reconstruction. Native compilation and the real GUI are mandatory
workflow gates and must be reported separately after they actually run.
