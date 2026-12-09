# Android 723 build and owner delivery

This pipeline compiles the committed source tree on `fix/723-large-school-capacity`.
It preserves application ID `com.alhumairi.schoolmanagement` and the existing owner
certificate `99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc`.
No private key, password, real school database, or live-service deployment belongs
in these workflows.

## Build and verification

1. Commit the reviewed source changes together with `school723-android.yml`, the
   scripts it invokes, and the existing `school723-capacity.yml`. Push the feature
   branch. Both workflows must finish successfully for the **same commit**.
2. The Android workflow builds APK and AAB, verifies all packaged resources, and
   retains `School-723-detached-signing-inputs` for 14 days. Files ending in `.tmp`
   carry a temporary format placeholder and must not be delivered to a user.
3. The build's Android job tests fresh/cold launch, an in-place upgrade from 721,
   the existing first-download test, and the new native/JavaScript lazy-workspace
   harness in an actual Android WebView. It seeds 24,576 distinct random
   attachments through the production SQLite writers (over 1 GiB on disk), saves
   student and attachment metadata with the production worker and native save
   protocols, then reopens and verifies all original media bytes. Missing new
   harness files fail the job.
4. The same synthetic school is copied into the actual APK's official workspace
   inside the disposable emulator. The complete unmodified MainPage and index
   must reach the real login screen twice, display the correct school identity,
   report a bounded native startup projection, finish its normal queued startup
   save with the matching SQLite commit and native ACK, and preserve every
   attachment hash. Startup/save diagnostics, screenshots, UI XML and memory measurements are
   retained. Normal account admission is preserved; authenticated full-UI edits
   are not claimed by this cold-open check.
5. The separate capacity workflow retains native/backup compatibility results,
   a real 5 GiB SQLite school save/reopen test, a real >1 GiB encrypted-school
   import test, and measured 5 GiB encrypted **transport** results. Desktop
   storage and transport capacity are never used as a substitute for measured
   Android school capacity.

## Local owner signature

Download and extract the exact `School-723-detached-signing-inputs` artifact. Keep
the private owner ZIP and recovery password outside the repository. Run:

```sh
python3 .github/school723/sign-local.py \
  --inputs "$SCHOOL723_INPUTS_DIRECTORY" \
  --private-zip "$SCHOOL723_PRIVATE_ZIP" \
  --password-file "$SCHOOL723_PASSWORD_FILE" \
  --detached-script source-673/SchoolManagement-673-Source/tools/update627/detached627.py \
  --capacity-run "$SCHOOL723_CAPACITY_RUN_ID" \
  --output .github/school723/release-request.json
```

The command hashes the build files, recalculates each requested digest from the
actual packages, checks the original certificate, and emits only public detached
signatures plus exact source/build references. The resulting JSON contains no
private key or password. The source tree must remain unchanged after this build.

## Exact signed APK and stable links

Commit only `.github/school723/release-request.json` after creating it. That push
starts `school723-delivery.yml` without restarting the Android build. Delivery:

1. Requires successful Android and capacity workflow runs for the signed source,
   matching application trees, exact input hashes, and both Android cold/warm
   lazy-workspace proofs and the complete application's large-school cold-open
   proof for the exact same tested APK.
2. Applies public signatures and checks APK v2/v3, 16 KiB alignment, original
   certificate, package/version, AAB JAR signature, and bundletool validation.
   Application payload bytes are compared with the exact tested build.
3. Installs the **final owner-signed APK** on Android 35, tests a cold restart,
   then upgrades the existing owner-signed 715 APK and checks that its private
   data marker, application UID, and first install time survive.
4. Publishes a prerelease in the existing private repository and downloads each
   uploaded file again to verify its actual size and SHA-256. Existing assets are
   never overwritten if their bytes differ.

The stable links and actual-download proof are in `DOWNLOAD_LINKS723.json` and in
artifact `School-723-verified-owner-delivery`. APK/AAB delivery does not upload to
Google Play. The Linux package is built/tested without updating any school host.

## Android harness contract

`Tests/LazyWorkspace723/Android/LazyWorkspace723.csproj` builds package
`com.schoolqa.lazyworkspace723` with activity
`com.schoolqa.lazyworkspace723.LazyWorkspaceActivity`.

- First launch writes `files/result` containing `PASS` on success.
- Launch with intent extra `--ez cold true` reopens the same data and writes
  `files/cold` containing `PASS` on success.
- `files/proof.json` contains measured bytes, counts, memory and integrity
  results; both stages are retained separately.
- `files/progress` may provide diagnostics while the test is running.

The script fails if the process exits, the result times out, `PASS` is absent, or
the measured proof is missing. A physical Android phone remains a separate
validation step from an Android emulator.

## Current baseline references

- Source parent `d870f38ce8184e2937ec686848ffee6b7b420386` contains the full 721
  application source and 722 installer changes. Its last commit added bootstrap
  tooling; it is not a source-less bootstrap repository.
- Previous QA 721 artifact: run `47439006547`,
  `School-721-QA-Android-build` (expiry 7 December 2026).
- Original signed 715 artifact: run `47245981362`,
  `school-715-APK-owner-file` (expiry 6 December 2026).

Retain earlier artifacts before expiry. If one expires, restore the same verified
bytes through an authorized artifact/release path and update the reference; never
replace the original-owner upgrade check with a different signing identity.
