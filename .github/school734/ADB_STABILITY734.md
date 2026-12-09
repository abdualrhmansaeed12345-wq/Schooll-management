# Bounded qualification of ADB observation recovery

## Retained evidence

Source `33d53c993ac6ebbf386ec6261458c9b769e740f4`, run `48027575496`,
production job `147349911070`, failed at
`navigation730-reopened-students`. The retained artifact is `16157330260`.
The screenshot inspection called
`adb -s emulator-5554 exec-out cat /sdcard/first-download724.xml` after the
UI dump command returned. Journal rows 43–45 report `phase=post` identity
failures, `device offline`, on attempts 1/2/3 at 0.058/1.167/2.277 seconds.
The corresponding probe counts are 2/5/8.

The committed control flow and those phases show that each read returned
before its post identity failed. Each output was discarded. The old helper
accepted one healthy recovery probe, then immediately dispatched its ordinary
pre probe and next read. Successful intermediate probes are inferred from the
control flow and counts; their individual timestamps were not recorded.
The three-read cap was reached well before the once-started 60-second window.
The underlying disconnect cause and completeness of the discarded bytes are
not established by this evidence.

## Narrow recovery change

Only after an already proven transport failure, recovery now requires two
consecutive valid observations of the pinned serial, root, emulator and boot
identity, spanning at least the existing one-second polling interval. A new
transport failure clears that qualification streak. It never restarts the
60-second recovery window or extends the caller's original deadline.

The next observation remains a fresh read. Its post identity check remains
immediate; failure still discards the output. The three actual-read cap,
terminal identity/nontransport/timeout errors, command classification, original
acceptance predicates and single dispatch of mutations are unchanged. Healthy
observations acquire no extra wait or probe. A new `identity-qualified` event
records only safe counts, elapsed span and existing identity booleans, with no
arguments, stdout, credentials or UI content.

Two separated healthy samples mitigate rapid retry exhaustion during a
temporary unstable interval. They do not prove continuous transport health or
guarantee that a later read will survive its immediate post check. No post-check
delay is added: postponement could conceal incomplete output in categories
without an independent universal length or hash check.

## Regression and limits

The red regression models the observed sequence of returned XML reads followed
by post-identity loss, with healthy glimpses between attempts. Its deterministic
three-second unstable interval is synthetic, not an asserted duration or cause
of the recorded incident. The old helper exhausts three reads during that
interval; the corrected schedule reaches a fresh read with valid pre and
immediate post identity after qualification. Unverified earlier output is never
returned or logged.

A separate permanent read-to-post-offline model still fails at exactly three
fresh reads despite healthy recovery/pre probes. Further cases preserve streak
reset, the fixed 60-second window, shorter caller deadlines, second-sample
identity/timeout rejection, elapsed-span qualification, the healthy fast path
and single mutation dispatch. Existing helper suites and the first-download
acceptance contract remain the targeted validation; the workflow already runs
them. This is a recovery mitigation in the CI harness. Actual complete source
gates remain necessary for release acceptance.
