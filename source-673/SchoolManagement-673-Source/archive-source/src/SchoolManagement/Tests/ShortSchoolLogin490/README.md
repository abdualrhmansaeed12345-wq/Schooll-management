# Short school login — Update490

This suite uses synthetic schools, accounts and password strings only. It does not
open a production database, change a Windows service, install an application, or
make a real school login request.

## Intended behavior

The normal form has username, password and the existing compact school code.
A previously remembered school code is filled automatically. The generic build
has no fixed hosting address. The active login controller and SchoolServer allow
native saved-profile / signed LAN or VPN discovery to run before rejecting a
missing endpoint.

A separate, initially closed first-connection section retains optional SCH1
compatibility. Its URL option is explicitly for an **existing hosted-primary
school**: it invokes the existing native public trust action only. It does not
call school creation, draft generation, token generation, or migrate a LAN school.
An unknown remote school still needs a school-owned connection configured once.

The username/password/school selection, workspace reference, epoch and UI
generation are rechecked before credential submission and transport retries.
Native multi-school login reads the target's isolated cache and Windows admission
before discovery/password transmission, including from a cold initial screen.
The previous school's records and pending operation objects remain unchanged.

## Tests

Run from the project root with Node:

~~~powershell
node --test --test-reporter=tap Tests/ShortSchoolLogin490/short-login.test.cjs Tests/ShortSchoolLogin490/setup.test.cjs Tests/ShortSchoolLogin490/legacy-context.test.cjs
~~~

| File | Final count | Scope |
| --- | ---: | --- |
| short-login.test.cjs | 46 | Actual portal-login, SchoolServer, entry-workspace and the active loginOneDevice function extracted from index; empty default URL, configured/cached routes, offline login, every tested role on Windows/Android flags, pending queue preservation, refused admission, route/input changes and credential retries. |
| setup.test.cjs | 22 | Actual hosted-school and school-connection modules with a simulated native bridge; separate existing-school setup, no password/creation/draft, rejected proof, input changes, closed optional UI, compact credential card and clipboard success/manual fallback. |
| legacy-context.test.cjs | 11 | Actual SCH1 parser and connection/controller modules; old username cards, school-field cards, delayed proof/commit, input replacement, unchanged valid flows and biometric school binding. |

The short-login suite also executes the original school-setup.js beginLocal and
offline-data.js downloaded/committed implementations. Their native persistence
entry points deliver a controlled synthetic save ACK. These cases verify that
legitimate local mutations retain the db/epoch/generation and are accepted by the
new continuation guard. They are not disk or native SQLite integration tests.

SchoolServer HTTP, native profile/admission results, WebView navigation and
clipboard APIs are controlled test adapters. The Windows/Android role cases are
JavaScript behavior under their platform flags, not physical-device tests.
The active index controller is used; the suite does not replace it with a copy
of its expected implementation.

## Before/after evidence

Evidence is under artifacts/Update490/Login:

- before-short-login490.log: four expected failures against BeforeAll490, before
  correcting empty-endpoint rejection and cold isolated entry.
- local-gap-before-r1490.json: 41 passes and three targeted failures before the
  root-owned index continuation guards.
- legacy-gap-before-r2490.json: four passes and seven targeted failures before
  the final legacy card / biometric context guards.
- short-final-r1490.json: 46/46.
- setup-final-r1490.json: 22/22.
- legacy-final-r1490.json: 11/11.
- regression-final-r1490.json: 104/104 from the unchanged AutomaticLogin441,
  RoutingRelease462, Workspace489 and Hosted489 JavaScript tests.
- LOGIN_ACCEPTANCE490.json: final sources, dependency hashes and evidence hashes.

The earlier legacy-gap-before-r1 fixture left an intentional confirmation
rejection from an older harness enabled; r2 permits the synthetic first-link
confirmation so the delayed-commit cases actually reach their tested boundary.
The earlier short-r1 harness omitted the admin-link send adapter; r2 supplied the
adapter. These harness corrections did not relax assertions or alter existing
regression tests. Earlier logs remain retained.

## Workspace transition

The successful native workspace-school-login489 branch changes the workspace
epoch and reloads the application HTML. It does not acknowledge success into the
old WebView's login promise. The new document starts a fresh SchoolLogin
controller, and entry-workspace installs the transferred credentials through
SchoolLogin.login. Normal finish releases busy and clears the password after that
account is accepted. The fake bridge used in isolated unit tests returns an ACK
only to let assertions inspect the proposed transfer.

## Source ownership and verification

This task changes only the five JavaScript files listed in LOGIN_ACCEPTANCE490.
Root separately changed the index labels and added five verifyLocal wrappers plus
two local continuation guards inside its active loginOneDevice controller.
Root also changed only the missing-route guidance in MainPage.Hybrid435.cs.

Existing SchoolId/StudentId, signatures, local pending queues, server validators,
native trust/admission policy and synchronization protocol remain unchanged.
Windows/Android release compilation, browser screenshots, real transport/SQL
tests and installer verification are separate release gates recorded by root.
