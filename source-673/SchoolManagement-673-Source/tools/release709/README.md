# Reproducible release 709

All packages use the same immutable application commit. Nothing deploys to a live school or uploads to Google Play.

1. Commit the application, generated local-validation bundle, and these build files to the 709 feature branch.
2. On `dev/709-reports-transport` or `release/709-build`, commit `.github/build709-request.json` with:

   ```json
   {"sourceSha":"FULL_40_CHARACTER_COMMIT_SHA","release":709,"displayVersion":"13.10.517"}
   ```

3. `build709.yml` checks that source, runs the affected regression suites, then builds the full Windows installer, Linux server package, and unsigned Android packages. A private draft release `school-709-build-RUN_ID` holds that run's candidates and QA ZIPs. Releases are used because Actions artifact storage is full; no older user artifacts are deleted. The Android job stages `School-709-detached-signing-inputs.zip` and writes public digests to `.github/signing709-request.json` on the triggering branch.
4. Review the source commit and request SHA-256. Use the existing owner-side `tools/update707/sign_request.py` in the private signing directory to sign **that exact request**. Keep the original private key and password outside GitHub.
5. Commit `.github/signatures709.json` containing the same `sourceSha`, `buildRunId`, `requestSha256`, and a `signatures` object with the three returned detached signatures. This triggers `sign709.yml`.
6. That workflow checks the successful build's source/run identity, rechecks the unsigned payload hashes, verifies the original certificate, finishes both APK and AAB, and exercises fresh APK installation and updating from 708 on a disposable Android emulator. The final signed files are then attached to the draft.
7. Review all build, native HTTP/PostgreSQL, Windows installation, hosted installation/update, and Android reports, including the actual PNG/PDF previews. Small synthetic evidence is also preserved on `qa/709-evidence` under `qa-artifacts709/SOURCE_SHA/RUN_ID/SCOPE`, with exact source/run metadata. Then commit `.github/publish709-request.json` with `sourceSha`, `buildRunId`, `signRunId`, and `visualReviewCompleted: true`. `publish709.yml` requires both workflow runs to have succeeded and rechecks the asset hashes and matching source reports. It exports every tracked source file from the same immutable commit, omitting only duplicate root 673 archives and generated `bin`/`obj` outputs, compresses with maximum XZ compression, and verifies the extracted bytes and modes. It records whether the complete archive is below 25,000,000 bytes; source is never dropped to meet the size target. Finally it removes only this run's temporary unsigned signing-input ZIP, writes `RELEASE709-MANIFEST.json`, and renames/publishes the selected draft as `school-709`. Failed checks do not publish the release.

The affected and new 709 suites remain strict. The unmodified historical 535 suite runs on both the exact 708 baseline and the candidate with the same Node version. Its test files, identities, counts and failure diagnostics are compared; new or changed failures and lost/skipped tests are rejected. Unchanged preexisting failures are reported explicitly instead of describing the old suite as passing.

Hosted smoke tests use synthetic data on disposable GitHub runners. Fresh installation executes the actual distributed launcher, real certbot/nginx and real ACME HTTP-01 validation against a pinned local Pebble test CA. Test trust is scoped to those processes; ordinary TLS chain/hostname checks remain enabled, and neither the system CA store nor the production package is changed. The update test verifies saved data, configuration preservation and a validated database backup. Public DNS and issuance from a public CA remain outside the disposable test.

The new launcher accepts:

```bash
bash school-sync-709.sh check SchoolManagement.SyncApi-709-linux-x64-QA.zip
sudo bash school-sync-709.sh update SchoolManagement.SyncApi-709-linux-x64-QA.zip school-hosted-sync492.service
sudo bash school-sync-709.sh install SchoolManagement.SyncApi-709-linux-x64-QA.zip school.example.com
```

Use the real existing service name for an update and the school's actual DNS name for a new installation. The launcher pins the archive hash and delegates to the unchanged backup-aware installer/update contract.
