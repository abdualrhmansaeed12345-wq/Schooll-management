# Windows package 738 for application 737 / 13.10.545

**Reserve Windows component Number 738. Every subsequent Windows package that
changes managed files must use a Number greater than 738**, including any future
application named 738. Do not derive the next Windows package number from the
application version without checking the highest package already distributed.
Do not distribute another different build with component Number 738.

The application is still build 737, display version 13.10.545, frozen tree
`b9b85d1c6f9c0b504d5781277ea751a9535e97b8`. Android and the separately
distributed Sync package keep their original application identities. The
independent `release-number` argument to the existing full Windows package
builder advances Client, Sync and Setup component Numbers to 738. This corrects
the collision between two earlier Windows packages both numbered 737. The
production updater still rejects different managed bytes under equal component
numbers and still refuses downgrades.

## Trigger and inputs

Use `.github/workflows/school738-windows.yml` on a dedicated
`build/738-windows-*` branch, or a manual dispatch against the reviewed commit.
The default 737 orchestration remains available for historical verification.
Nothing here changes the canonical application, production updater, Windows
wizard, database schema or owner identity. The workflow retains the source,
browser, Sync HTTP, Windows, Linux and capacity prerequisites. All tokens are
read-only, passed only to the two artifact retrieval steps.

- **734 packaging source.** The unchanged 734 transfer contract verifies its
  full carrier, historical receipt, source identity and all managed entries.
  The builder recompiles current Windows components and retains the verified
  prerequisites, VPN installer and SQL. The 1,606-entry comparison is required.
- **737 interim installation.** `baseline737-f7.json` pins the complete EXE
  archive and delivery receipt from run `48463562351`, artifact `16363826835`,
  source `054604a32935d2436b91aade665d01981a5715fc`. The previous EXE is
  601,838,111 bytes, SHA-256
  `715d818da84e9997de12f5ce7c66b0717ee315a37d43edf7b054489e93e7ac3a`.
  It is a test fixture only. Neither its client nor its server is copied into
  the new package. No same-version substitute is accepted. Expired, missing
  or changed inputs stop the build and require a separately reviewed recovery.

## Required native evidence

The external build and desktop scripts receive `-PackageRevision 738`.
The application version and owner checks remain pinned to the original 737
inputs. Offline tests do not establish native acceptance. Before delivery:

1. Build a fresh x64 package and verify the actual app identity and generic
   client, compiled DLLs, setup, bridge, preserved prerequisites and SQL.
2. Run the real native All-update wizard from 734 and independently from the
   interim 737 installation. Both runs use the same hash-pinned UI automation
   adapter and all 13 original assertions, including real clicks, exact managed
   file checks, unmanaged data preservation, one rollback and an identical
   repeat without another replacement. Each has its own fixture and report.
3. Exercise independent command-line upgrades from both baselines, including
   synthetic pending schools. The f7 case must start with the exact earlier
   client hash, have an unchanged app display version and finish with the new,
   distinct client bytes. Keep pending-transaction refusal, service ownership,
   approval state, rollback, negative and cleanup checks.
4. Open and cold reopen the installed desktop client, require the original
   admission UI, a valid SAPP481 request and normal shutdown.
5. `delivery738.py` requires the full inventory of 152 native build/transaction
   checks and both 13-assertion GUI proofs, with the same tested EXE hash.
   It emits `SchoolSetup-737-r738-x64.exe`, `WINDOWS738_DELIVERY.json`,
   `SHA256SUMS.txt` and ordered 300 MiB parts only after verification. Rebuild
   any separate assembly helper against these new names, sizes and hashes.

The tests use disposable pending schools. They do not exercise a live approved
production school, a real student's records, an already-running installer in
the destination folder, or the original 722, 732 and 735 installers. They do
not establish publisher signing. The expected Authenticode status is
`NotSigned`.

## Offline contracts

From the repository root, using Python 3.12:

```sh
python3 -B .github/windows738/test_baseline737.py
python3 -B .github/windows738/test_revision738.py
```

CI also retains the original 735 carrier/download and 737 adapter/delivery
contracts, source validation, both Windows PowerShell syntax checks and all
native workflow jobs.
