# Cold login verification for 734

## Observed failure

Production first-download run `47976239003`, source
`8d1d5a442c09bf93f870dc4f05e3410f449e6fca`, completed the download and all 12 warm
navigation groups. The cold phase began at 03:44:44 UTC on 2026-12-08 and timed out
at 03:54:48. Its final accessibility tree showed the normal login form with empty
username/password fields and the missing-credentials validation message.

The cold document reached SQLite readiness at 03:45:45.962 with a 355,271-byte
projection and native readiness at 03:46:15.781. A real durable save completed at
03:48:16.395 (sequence 1, save generation 4, 11,051 characters, SQLite 331 ms), including
`ack-delivered`. Evaluating the original `completed_save` against those records
succeeds. Authenticated home, rather than the ACK, was the missing condition.

## Missing harness precondition

`MainPage.cs` sets `_webView.InputTransparent=true` during preparation. It emits
`readiness-ready` only after accepting the current document, then hides the native
loading cover and restores input. The accessible HTML fields can exist before
that native touch boundary. The previous cold adapter waited only for a username
label before typing; its final input check established labels/geometry, without
confirming focused fields or retained credentials.

The cold trace shows an input connection opening at 03:46:15.775 and being hidden
and invalidated around native readiness. It does not record every test tap, so it
cannot prove the exact instant at which each credential was lost. The source and
controlled regression establish that the old sequence can type before touches
are enabled; this correction does not claim a completed emulator rerun.

## Correction and unchanged acceptance

`cold_login734.py` now waits for a new, pinned native document with accepted
readiness and a positive SQLite projection below 32 MiB. Old warm readiness cannot
release input. Existing terminal startup failures remain failures; recoverable
readiness-probe timeouts may precede later valid readiness.

Every field receives one normal Android tap and input sequence. Before typing,
the intended focused field must match its accessible label. This check does not
require other fields hidden by the keyboard to be visible. After keyboard
dismissal, the username and school must match their intended values, and the
password-protected field must retain a nonempty value. The same conditions are
checked immediately before the single normal submit. Lost input fails promptly.

The generation remains pinned during entry and immediately before submit. A
normal login may mount another document afterward; the original `wait_home`
continues to verify its new generation, authenticated school/manager identity,
bounded SQLite projection and real durable-save ACK. There is no login retry,
session injection, JavaScript evaluation, ACK substitution or deadline extension.
Launch, native readiness, UI input, home and navigation still share 600 seconds.

`COLD_LOGIN734-cold.json` and `COLD_LOGIN734-reopened.json` contain fixed failure
codes, document identity and boolean predicates. They never contain credentials,
password masks, shell input arguments or arbitrary exception messages.

## Regression evidence

Before the correction, the regression executed the actual adapted cold sequence
with accessible fields while a simulated native cover still blocked touches. It
failed with `['credential input while covered']` instead of the required empty
list. The corrected adapted cold and reopened sequences wait for native readiness
before all three input actions.

The focused suite also covers the actual empty-field geometry, stale/missing or
failed native proof, bounded projections, recoverable probes, generation changes
during input, keyboard-clipped focus, lost values, pre-submit resets, password
privacy and legitimate post-submit document changes. Existing tests retain the
original home/ACK/authentication checks and late-stage budget failures.

Only harness, harness-test and workflow-guard files change. Production application
files, version metadata and the application tree remain unchanged.
