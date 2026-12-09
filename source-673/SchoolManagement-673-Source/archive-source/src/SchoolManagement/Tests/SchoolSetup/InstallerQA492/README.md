# Installer QA492

Prepared focused upgrade gate from the actual release47 package receipt to release48. This does not assert that all historical release491 gates were accepted. Run only after PACKAGE_BUILD492_R1.json, CLIENTS_BUILDS492_R1.json, BACKEND_BUILDS492_R1.json and BUILD_SOURCE492_R1.json are complete; replace R1 with the matching finalized revision if needed.

Command from project root: `node artifacts/Update492/InstallerQA492/upgrade492.cjs R1`.

The runner verifies the complete appended package against every manifest digest, accepted client/backend/wizard bytes, the seven unchanged legacy SQL files, all unchanged offline prerequisites, and the frozen current source. It extracts one full47 runtime into a fresh nonce-owned fixture under artifacts/Update492/InstallerQA492, executes the actual48 installer CLI with All, verifies the full installed runtime, then repeats the update and requires no additional transaction. A second sequential47 fixture is used for the actual updater with the full48 payload and an injected service-health failure. Complete runtime validation remains enabled during rollback; only the service lifecycle is synthetic.

Both cases retain26 existing synthetic school/identity/approval/configuration files and two492 public proof mirror sentinels, with a real SQLite Pending record reopened after each phase. No real account, key, database or service is used. The gate checks no registered service points at its fixture. No live installation path is written, and no service is registered, started or stopped.

The runner checks capacity for one complete baseline plus changed-file staging/rollback and a1GiB margin. After each successful case, it archives small manifests, transaction receipts and all28 protected files, verifies ownership and hashes again, and releases only that completed nonce-owned fixture. Failed fixtures remain for diagnosis. This avoids retaining multiple full runtime copies.

Prepared harness compile:0 warnings/errors. Node syntax check passed. These preparation checks do not mean the upgrade gate has executed; execution acceptance requires UPGRADE492_R1.json with ok:true and both cases successful. Actual Windows SCM restart/health and installation on a user's device are outside this isolated gate.
