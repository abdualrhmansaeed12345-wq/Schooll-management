# AI development guide: directly editable school source

The canonical editable code is in **src/SchoolManagement** (baseline 13.10.347 / 539). Do not re-extract ZIP for routine work. Preserve the original SchoolManagement-13.10.341-533-FullSource.zip and release533 through release539 reconstruction scripts.

## Every change
1. First read src/SchoolManagement/AGENTS.md, PROJECT_STATE.md, ARCHITECTURE.md and TEST_CHECKLIST.md, as well as any more specific AGENTS.md in the affected directory.
2. Check git status and search the current source code. Inspect Resources/Raw/index.html to determine which frontend scripts actually load.
3. Make a focused fix on a **new feature branch**, never directly on main. Open a PR with the original error, exact source files, tests, data migration impact, and rollback steps.
4. If the issue concerns synchronization, preserve operation IDs, audit records, original school/actor identity, revisions and pending outbox. Never bypass server guards, fabricate ACK, erase a rejected operation, or mutate real databases.

## Source map
- MAUI/Windows: src/SchoolManagement/SchoolManagement.Mobile.csproj, App.cs, MainPage.cs
- Frontend, forms, reporting and print screens: src/SchoolManagement/Resources/Raw/
- Server business validation: src/SchoolManagement/ServerV2/SchoolManagement.SyncApi/BusinessRules/
- Server transport and PostgreSQL: src/SchoolManagement/ServerV2/SchoolManagement.SyncApi/
- Client/server validation parity: src/SchoolManagement/Tools/LocalValidation512/generate.cjs
- Installer + local/VPN/HTTPS host integration: src/SchoolManagement/Tools/SchoolSetup/
- Regression fixtures: src/SchoolManagement/Tests/
- Initial verified source hash list: direct-source/IMPORT_PROVENANCE_539.json

## Required gates
Run direct-source/verify_direct.py and Tools/LocalValidation512/generate.cjs --check.
Run relevant tests, including release539/year539.test.cjs, release538/exams538.test.cjs and the original Tools/Release535/run_checks.py suite.
Use the direct-source GitHub Actions workflows for Android APK, Google Play AAB, Windows SchoolSetup.exe, Linux SyncAPI and disposable PostgreSQL HTTP testing. All jobs must compile the committed src/SchoolManagement tree rather than unpacking ZIP.

## Never violate
- No user/school databases, photographs, financial records, backups, passwords, VPN credentials, private PEMs, service-account tokens, Android keystores, signing secrets or temporary outputs in the repository.
- Keep application ID com.alhumairi.schoolmanagement, original store signing identity, historical IDs, permission boundaries, audit constraints and offline-first idempotent sync.
- Android candidates built without the owner's existing upload key are **unsigned**, not ready for store publication or replacement of a signed APK. Never invent a new signing key.
- No CI deployment to a real school. Test only with temporary/synthetic school and PostgreSQL data.
- Preserve existing features and tests. Do not change a test merely to conceal a real defect.
- Do not automatically merge into main or overwrite existing databases, binaries or services.
- If proof is missing, report the limitation instead of claiming production readiness.

Future changes belong directly under src/SchoolManagement. The archive-verification scripts are retained only for original provenance.
