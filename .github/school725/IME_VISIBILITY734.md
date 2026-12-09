# API35 IME visibility observation

## Observed failure and scope

Production first-download run `48002932387`, source
`1ca4eca41e7a8d5dc368e470fd26346662649bb5`, completed the warm download, twelve
navigation groups and durable save acknowledgement. Cold login then exhausted
three reads of `dumpsys input_method` after entering the username. Each read
returned 255 with empty stderr and an immediate pinned identity probe independently
reported `device offline`. Retained logcat records three adbd transport write
failures, followed by EPIPE in the input-method manager and remote IME dump paths.
The original 600-second phase deadline still had about 409 seconds remaining.

This establishes transport teardown during observation. It does not establish
why the transport write failed, or that output size caused the failure. Host ADB
server logs were not retained. No application code or APK payload changes here.

## Narrow observation change

`observe_ime_visibility734(adb, *, timeout=90)` issues one direct command:

```text
adb -s <already-pinned-emulator> shell dumpsys input_method --dump-priority CRITICAL
```

The Android 15 critical path includes the live `mInputShown` flag and returns before
remote client/IME TransferPipe dumps. It still includes server metadata and
histories; reduced output size is not assumed. No pipe, grep, head, remote shell
projection, state mutation, reconnect or new retry loop is introduced.

Native dumpsys may return zero after a service timeout or exception. The parser
therefore rejects nonzero status, any stderr, known native/Binder dump errors,
missing/ambiguous/malformed live visibility, invalid text framing, and an
incomplete final ImeTracker history. That final section declares live and
finished entry counts, with four source-defined lines per entry, followed by EOF
after the final newline. Live entries have no fixed cap; only the
finished ring has that source-defined capacity. Missing data never means hidden.

Both original normal input (through the existing in-memory adapter) and guarded
cold/reopened login use the observer. Original field validation, input ordering,
focus, retained credentials, document checks, one submit, authenticated identity,
SQLite projection and durable ACK conditions remain. The unchanged pinned ADB
helper retains at most three actual read attempts, one 60-second transport recovery
window and the caller's original absolute deadlines. Only proven transport errors
can retry a read. An invalid completed dump is terminal; input is never replayed.

Diagnostics contain byte counts, output SHA-256, elapsed time, fixed rejection
codes and scope flags. They contain no raw dump, window names, tags, input
metadata or credentials.

## Evidence and validation

The new regression was first run against the baseline adapter. It failed because
an exit-zero prefix containing `mInputShown=true` but an incomplete declared
history was accepted and followed by Back. The corrected observer rejects that
same result after the single original text input, before Back or any further
input. Host tests also cover complete true/false state, 101 live entries, finished
capacity, every truncated history line boundary, status/stderr/service errors,
privacy, pinned transport recovery, three-read/deadline/timeout limits, reboot,
normal-input adapter binding and cold document retention.

The following targeted suites passed; counts are test executions:

| Script | Executions |
| --- | ---: |
| `school725/test_ime_visibility734.py` |19 |
| `school725/test_first_download725.py` |17 |
| `school725/test_cold_login734.py` |12 |
| `school723/test_adb_inspection724.py` |17 |
| `school723/test_adb_readiness734.py` |25 |
| `school725/test_release734_adapters.py` |3 |
| `school725/test_release730_adapters.py` |7 |
| Total |100 |

These are synthetic host regressions, not proof that the corrected query has run
on Android or that full first-download acceptance passed. A focused API35 probe
against the unchanged APK must establish actual shown/hidden observations before
the complete production gate is rerun.

## Primary source contracts

All source contracts are pinned to Android 15 `android-15.0.0_r1`:

- [InputMethodManagerService: critical return before remote dumps](https://github.com/aosp-mirror/platform_frameworks_base/blob/android-15.0.0_r1/services/core/java/com/android/server/inputmethod/InputMethodManagerService.java)
- [PriorityDump: CRITICAL option](https://github.com/aosp-mirror/platform_frameworks_base/blob/android-15.0.0_r1/services/core/java/com/android/server/utils/PriorityDump.java)
- [ImeVisibilityStateComputer: live flag](https://github.com/aosp-mirror/platform_frameworks_base/blob/android-15.0.0_r1/services/core/java/com/android/server/inputmethod/ImeVisibilityStateComputer.java)
- [ImeTrackerService: locked history framing](https://github.com/aosp-mirror/platform_frameworks_base/blob/android-15.0.0_r1/services/core/java/com/android/server/inputmethod/ImeTrackerService.java)
- [Native dumpsys: status and error output](https://android.googlesource.com/platform/frameworks/native/+/android-15.0.0_r1/cmds/dumpsys/dumpsys.cpp)
