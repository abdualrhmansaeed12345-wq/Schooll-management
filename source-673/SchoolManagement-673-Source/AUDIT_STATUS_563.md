# SchoolManagement 563 archive — verified status (2026-11-23)

This is an **inspection and verification branch, not a release**.

## Source provenance
- Repository: `Abdulrahman2024a/School-management`
- Archive: `Schoolmanagement563.zip` (25,834,187 bytes)
- Archive SHA-256: `cfda3ee1fdd08fc9dcc82b9a2dd69748407245a46cb1e048ad6cd4a0814cd5fa`
- GitHub Actions archive CRC: PASS, 2,791 files, 62,174,269 uncompressed bytes, no invalid/colliding paths reported.
- `src/SchoolManagement/SchoolManagement.Mobile.csproj`: `ApplicationVersion=561`, `ApplicationDisplayVersion=13.10.369`, `ApplicationId=com.alhumairi.schoolmanagement`.
- Windows setup: `src/SchoolManagement/Tools/SchoolSetup/SchoolSetup.csproj`; embeds a resource named `SchoolSetup.Payload.zip` ONLY when `SetupPayload` MSBuild property is specified.

## Important caveats
- A valid source ZIP is not evidence of a valid `SchoolSetup.exe` payload; the reported former 601 MB Windows installer was **not supplied** in this repository.
- Source naming `563` does not establish app version `563`; mobile project currently advertises `561`.
- Windows compile smoke intentionally excludes full production payload, and must not be distributed as installer.
- Linux compile smoke is neither an integration test nor a VPS migration test.
- Original Google Play keystore/signing identity has **not** been verified. Do not sign a Google Play release with a newly generated key.
- No deployment, database migration, school data deletion, or production authentication check has been attempted.

## Required release blockers
1. Identify and repair exact first-step installer failure; build full offline payload, verify SHA-256 of every embedded item, and install in a clean Windows VM.
2. Test an upgrade of a copy of an actual existing PostgreSQL school database; prove zero losses in student identity, users, balances and immutable audit records.
3. Test school year close, historical results, promotion/retention, and sync retry/acknowledgment under disconnected/reconnected conditions.
4. Test LAN/VPN/HTTPS connectivity and school-specific per-install configuration without any hardcoded VPS URL.
5. Verify original Android signing certificate fingerprint and versionCode monotonicity before emitting PLAY.aab.
6. Publish only files proven by CI with exact digest, size, commit and tested build metadata.

No artifact from this branch should be represented as a final release until all release blockers are resolved.
