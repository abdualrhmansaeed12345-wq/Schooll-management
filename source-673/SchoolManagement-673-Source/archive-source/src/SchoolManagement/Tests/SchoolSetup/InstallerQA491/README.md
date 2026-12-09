# Installer QA491

New isolated upgrade gate from accepted SchoolSetup46 R2 to release47. The original updater sources and real appended payload are exercised with 26 synthetic protected files and a synthetic pending SQLite row. The rollback harness permits only the exact From46-Rollback spec/result paths below artifacts/Update491/InstallerQA. Service lifecycle is synthetic; no installed school service is started or stopped. Results are pending until UPGRADE491.json exists and passes.

All/Client/Sync/rollback inputs and sources must be hashed before execution. Repeated upgrade, downgrade refusal, incomplete update marker, complete package validation, and immutable source checks remain in the reused gate.
