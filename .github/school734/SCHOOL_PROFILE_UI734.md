# School profile opener: observed accessibility label

Production first-download run `48017816010`, job `147316468401`, reached the
normal school settings navigation after the recorded warm navigation and first cold login.
Its failure accessibility tree contains exactly one enabled, clickable
`android.view.View` in `com.alhumairi.schoolmanagement` with text
`＋ بيانات المدرسة` and bounds `[24,858][1053,925]`. The old exact request
`بيانات المدرسة` does not match that node. The small XML fixture preserves this
one captured node and omits unrelated screen data.

The decoration comes from committed `Resources/Raw/compact-settings-ui.css:6`:
closed `details.settings-fold > summary` has the fullwidth plus `U+FF0B`;
line7 uses `−` for open summaries. The725 adapter now opens only that exact
closed label on one visible, enabled, clickable production View. Ambiguous,
disabled, wrong-package and wrong-class candidates cannot trigger a tap.
It keeps the original four-scroll/30-second budget, checks expiry before
dispatch, and does not replay a failed tap.

The following controls were checked against the unchanged application source:

| Control | Committed source |
| --- | --- |
| `البيانات الأساسية` ordinary action button | `Resources/Raw/navigation.js:40,110` |
| `اسم المدرسة` label and `cfg_name` input | `Resources/Raw/school-settings.js:171` |
| `حفظ بيانات المدرسة` submit button | `Resources/Raw/school-settings.js:175,199` |
| Successful form closure | `Resources/Raw/school-settings.js:181,445` |

Those controls and the original save/ACK loop remain unchanged. An AST
comparison permits only this opener substitution and the previously reviewed
IME read; every other existing UI/identity/deadline/save verifier is retained.
The723 baseline and all application files are untouched.

Before the fix, the observed-node regression executed the adapted editor and
failed with `An expected production UI control was unavailable: بيانات المدرسة`.
Afterward it reaches the existing save path with one card tap and one save.
Negative cases cover ambiguous/nonactionable nodes, opened or substring labels,
deadline expiry, tap failure without replay, and a missing durable save ACK.
The actual runtime dispatch dictionary is checked so the helper is available
to the in-memory adapted runner. These are host harness regressions; successful
production edit/save/reopen still requires a fresh complete source-bound run.

Final affected guard executions: first-download26, release7307, release7343,
IME19 and cold-login12:67 executions, all successful. The existing Android
workflow already invokes `test_first_download725.py`, including the nine new
regressions. No extra workflow or application test run was added here.
