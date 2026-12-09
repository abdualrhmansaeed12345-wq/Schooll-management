# Installer upgrade QA 490

## Final accepted R2 evidence

The final installer is artifacts/SchoolSetup/Upgrade490-Release46-R2/Delivery/SchoolSetup.exe (SHA256 b99a8dffced11984c8990a7d83ef4008cf71c4a6356cec0e943cdb1158436b03, 619284669 bytes). The client is version 13.10.298 from Windows490-Final; the backend is Backend490-Final-R2. The baseline is the accepted Upgrade489-Release45 installer.

The final gate is artifacts/Update490/InstallerQA-R2/INSTALLER_ACCEPTANCE490.json. Its ok=true and uniqueChecks=101 combine verified results from two preserved attempts against the same R2 payload and source inputs. This is an aggregate acceptance, not a claim that the initial R2 run exited successfully.

| Evidence under InstallerQA-R2 | Actual outcome | Contribution to final coverage |
| --- | --- | --- |
| UPGRADE490.json | All, Client and Sync passed 25 checks each; rollback stopped in a QA path guard before invoking the updater. This report remains ok=false. | 75 checks from the three completed scopes |
| ROLLBACK_FOCUSED490.json | Fresh owned rollback fixture passed 13 rollback checks and 13 package/global checks; runner PID33000 exited 0. | 26 checks |
| INSTALLER_ACCEPTANCE490.json | Verifies both reports, command logs, exact package and source hashes, and rollback receipt. | 101 unique checks, with repeated setup/package checks counted once |

The failed R2 attempt contains 93 successful assertions (11 package, 75 completed-scope, 7 rollback-setup checks). The focused run adds 26 assertions. Eighteen are repeated setup/package checks, so the retained 119 successful assertions are not reported as 119 unique checks.

## Why the focused harness exists

The original RollbackProgram.cs accepted only the evidence directory artifacts/Update490/InstallerQA. Its QA evidence location guard rejected InstallerQA-R2 before reading the rollback spec or calling Package.UpdateApplication. This was a test harness path defect, not a product rollback failure.

QA_PATH_PATCH490.json records the exact one-line source change in the isolated Tests/SchoolSetup/InstallerQA490-R2 project. The new guard accepts only the two exact spec/result paths under InstallerQA-R2/From45-Rollback-Focused. Ownership, scratch, payload, lifecycle and restore checks are unchanged. The original test project, original DLL and failed R2 evidence are retained byte-for-byte. No product source was changed for this correction.

The isolated build completed with zero errors and zero warnings. Its accepted DLL SHA256 is 2629acfb861201bf10938fdd26a1e8b4cd966d951dafb6389a9fc558be00767d. The first shell-only build attempt and the successful build logs are both retained. ROLLBACK_INPUT490.json and ACCEPTED_ROLLBACK_INPUT490.json freeze 43 source, binary and evidence inputs before the focused run.

The focused run used a new From45-Rollback-Focused fixture beneath the same nonce-owned R2 C directory. It did not repeat or overwrite the three completed R2 upgrade scopes. Its exact command is:

    node artifacts/Update490/InstallerQA-R2/rollback-focused490.cjs artifacts/Update490/InstallerQA-R2/ROLLBACK_INPUT490.json

This command has already completed. The runner refuses existing reports or fixtures; never rerun preparation or overlay these evidence directories.

## Observed rollback behavior

The actual R2 payload and actual updater source wrote six changed managed files before the injected lifecycle health failure: Client/SchoolManagement.Mobile.deps.json, Client/SchoolManagement.Mobile.dll, Client/SchoolManagement.Mobile.exe, artifacts/Build435/Runtime/Backend/BusinessRules/native-api337-financial.js, artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll, school-release.json. The test then verified the exact release 45 manifest was restored, the update transaction recorded ROLLED BACK, and the pending marker was cleared.

All 26 synthetic protected files remained unchanged, including school identity, authorization, configuration, attachments, backups and pending-work sentinels. A real SQLite file containing a synthetic pending-operation row reopened unchanged before and after the operation. The actual payload introduced 0 new managed paths and removed 0 paths; therefore the new-path deletion branch was not exercised by this release.

## Verification scope and boundaries

- Verify every byte hash in the actual appended release 46 archive, the release numbers and accepted Windows/backend/wizard outputs.
- Require every SQL path and hash and every prerequisite file to match release 45. Exactly seven original application schema files remain; optional hosted SQL008 is absent from the desktop payload.
- Use separate release 45 fixtures for All, Client and Sync. Run the actual installer CLI for extraction, verification and upgrade; check selected component versions, merged manifests, runtime files, repeat idempotency, downgrade refusal and incomplete-operation refusal.
- Use the actual updater and R2 payload for rollback. Inject a synthetic lifecycle failure only after changed managed files have been installed and verified. Keep the original manifest, protected-byte and transaction checks.

No real school database, existing application installation or registered Windows service was changed. Service queries establish only that these fixtures have no registered service. The rollback lifecycle does not call Windows SCM, so these tests prove file update and rollback behavior, not recovery of a real running school service. The SQLite row is synthetic and is not a production outbox migration test.

## Preserved earlier round

artifacts/Update490/InstallerQA/UPGRADE490.json remains the successful 101-check gate for the earlier Upgrade490-Release46 package, before the native-import binder correction. That package had SHA256 545341136cb29b11c5e9735cd6886149e3b76097dd2975603eee641545ee59cf. It is retained as historical evidence and is not substituted for acceptance of the final R2 package.

READY490.json, READY_FINAL490.json, INPUT490.json and accepted-input receipts describe preparation or accepted inputs; they are not passing test reports. R2 acceptance depends on the retained completed scopes plus the successful focused rollback, as linked and hashed by INSTALLER_ACCEPTANCE490.json.
