# Installer upgrade QA 489

This harness tests the accepted release 44 installer against the accepted release 45 installer. It never uses an existing school installation. A preparation receipt owns one random `C:\\SchoolManagement_Update489_QA_<uuid>` directory; all four fixtures live inside it. Evidence stays under `artifacts/Update489/InstallerQA`.

## Inputs and execution

1. Run `prepare489.cjs` once to verify release 44, record the original seven schema files and all SQL paths, and create the owned scratch directory.
2. Build `InstallerQA489.csproj` in Release. It links the actual updater source into a separate test assembly and does not replace the production setup binaries.
3. Review `INPUT489.template.json`; make `INPUT489.json` with the externally accepted release 45 SHA256. The placeholder null SHA is intentionally not executable. The accepted client, backend and wizard outputs must already exist and must match the payload.
4. Run `node artifacts/Update489/InstallerQA/upgrade489.cjs artifacts/Update489/InstallerQA/INPUT489.json` from the project root. A nonzero exit or `UPGRADE489.json.ok !== true` is failure. Preserve failed reports and fixtures; do not rerun over them.

## Verification scope

- Verify every byte hash in the actual appended release 45 archive before extraction or upgrade, plus release numbers, selected build outputs and published backend business rules.
- Require every existing SQL path and hash and every prerequisite file to match release 44. Require exactly seven original application schema files and reject hosted SQL008 anywhere in the desktop payload.
- Use separate release 44 installations for All, Client and Sync. Call the actual accepted installer CLI for extraction, verification and upgrade. Verify the merged manifest, selected and unselected component versions, runtime files, repeat idempotency, downgrade refusal and incomplete-operation refusal.
- Hash 26 synthetic protected files before and after each case. These represent school identity, local authorization, configuration, attachments, backups and pending work. A real SQLite file is reopened read-only and its pending-operation row is checked after each operation.
- For rollback, use the real accepted release 45 ZIP and the actual updater source. Inject a fake lifecycle failure only after all release 45 managed files have been written and verified. Check that the updater restores the exact release 44 manifest and all protected bytes, removes newly introduced files and clears its pending marker.

## Boundary of the evidence

No real school database, installed application or service is changed. Service checks only establish that a fixture has no registered service. The rollback lifecycle deliberately does not call Windows SCM. These tests therefore prove file update and rollback behavior, not health recovery of a real registered school service. Package checks and source freezing supplement, but do not replace, the separate application and HTTPS/PostgreSQL tests.

`READY489.json` is a preparation receipt, not a passing installer test. Only the completed `UPGRADE489.json` and its retained command logs establish actual results.
