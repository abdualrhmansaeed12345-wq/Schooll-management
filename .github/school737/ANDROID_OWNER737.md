# Android 737 owner-signing route

The reviewed application is `737 / 13.10.545`, package
`com.alhumairi.schoolmanagement`, application tree
`0959515d8f9e87fdd302591935627026fe6bf654`.
The existing owner certificate SHA-256 remains
`99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc`.

## Compile and verify the exact source

After publication of the reviewed orchestration commit is authorized, push that
commit to a branch named `build/725-android-737-<suffix>`. This runs the existing
`school725-android.yml` workflow. The 737 source gate runs before native packaging
and retains its report as `School-737-source-gate-<run-id>`.

The native job produces `School-737-detached-signing-inputs-<run-id>`. It contains
the real compiled APK/AAB bytes, `request737.json`, source/tree identity, manifest,
checksums and `ANDROID_SIGNING_INPUT_REPORT.json`. Temporary format signatures
in these inputs do not authorize owner-signed distribution.

The owner assembly requires all seven distinct jobs from that exact run and
attempt to succeed: Android compilation; Linux and Windows native regression;
large-record regression; browser checks; Android WebView/SQLite/Worker runtime;
and the production APK historical-record/media/download/offline-reopen gate.
It does not accept a skipped, cancelled, failed or unrelated successful job.

## Produce new public signatures locally

Use the existing owner archive and its password file outside the repository.
The historical archive contains `school-upload-448.p12`. Neither the archive nor
the password belongs in a workflow or artifact. Existing 735 signatures cannot
authorize the new compiled bytes.

```sh
python3 -B .github/school725/sign-local.py \
  --inputs "$SCHOOL737_SIGNING_INPUTS" \
  --private-zip "$SCHOOL737_OWNER_ARCHIVE" \
  --password-file "$SCHOOL737_OWNER_PASSWORD_FILE" \
  --detached-script source-673/SchoolManagement-673-Source/tools/update627/detached627.py \
  --expected-commit "$SCHOOL737_BUILD_COMMIT" \
  --inputs-config .github/school725/inputs.json \
  --output .github/school737/owner-public-737.json
```

The signer hashes all build inputs, recalculates each requested package digest,
and checks the original RSA key and certificate before emitting only public
signatures and exact build provenance. `owner-public-737.json` is deliberately
absent until this signing operation succeeds on the fresh 737 inputs.

## Assemble and exercise the owner-signed packages

After the public signature request is reviewed, publish it with the same
application tree on `release/737-owner-signed`. This triggers
`school737-owner.yml`. The workflow verifies the request and source jobs, reruns
the 737 source gate, assembles the exact signatures, checks APK v2/v3 and AAB
signatures, validates the AAB with bundletool, and confirms its manifest and
certificate. It then checks upgrade and fresh/cold startup on its disposable
Android emulator.

The original 732 upgrade baseline remains separately pinned. Its saved-file
transfer route is `.github/school734/baseline-transfer-734.json`; the receiver
run, artifact identity, archive hash, receipt and original APK hash must still
verify. The route does not label that historical baseline as a production test
of 737. If the artifact is unavailable, recover and verify the exact pinned
baseline rather than replacing it silently.

Successful output artifact: `School-737-Android-owner-signed`.

- `SchoolManagement-13.10.545-737-PLAY-SIGNED.aab`
- `SchoolManagement-13.10.545-737-SIGNED.apk`
- `SHA256SUMS.txt`
- `SIGNED_CANDIDATES.json`
- `ANDROID_OWNER_UPGRADE.json`

On the runner these packages are under `$RUNNER_TEMP/owner737-signed/` and their
source/runtime diagnostics under `$RUNNER_TEMP/owner737-proof/`. Failure
diagnostics are retained separately as `School-737-owner-upgrade-verification`.
Artifacts expire after three days and must be saved before expiry. This route
does not upload the AAB to Google Play or install anything on a user's device.
