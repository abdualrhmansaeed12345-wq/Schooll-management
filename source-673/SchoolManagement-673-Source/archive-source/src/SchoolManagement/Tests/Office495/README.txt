UPDATE495 OFFICE / ACCOUNT ACCEPTANCE

These fixtures contain synthetic school identities and records only.
The pure Node/VM tests do not start a process, contact a server, open a real
school database, or operate a native client. The parent build coordinator owns
any separately approved compiled or isolated HTTP/PostgreSQL execution.

Pure acceptance command (from the source root):
node --test Tests/Office495/office495.test.cjs Tests/Office495/credential495.test.cjs Tests/SyncRecovery466/session-and-view.test.cjs

Executed local R3: 50/50 pass (27 office, 13 credential/lifecycle, 10 recovery).
The six office cases in SyncRecovery466 retain their original assertions; only
the synthetic account's scoped marker and exact offline binding were added.
R1's one failure was a VM object-prototype comparison in a new test, not a
product failure. R2 passed47; R3 adds the real change_password reply contract.
Logs are retained in update495/reports/OFFICE_CREDENTIAL495_R1/R2/R3.tap.

ACCOUNT CONTRACT

prepareLogin495(database,user) returns a detached verified office baseline.
It refuses a manager/full workspace or pending manager originals and never
initializes the baseline from an already edited unbound cache.

prepareReauthentication495(database,result,config,username,installationId)
returns the fresh account and its matching role template. The caller retains
all local business data, baseline, revision, original pending payload and ACK
state, and applies only the returned authority after its own session guard.

prepareCredential495(database,result,config,username,password,installationId)
returns {credential495} after a successful authenticated scoped login. The
password is accepted according to the server's already completed login; this
factory does not impose new-password policy or reset lifecycle metadata.
The verifier uses an independent random salt and PBKDF2-SHA256/600000. Store it
only under settings.offlineAccount.credential495, never in user business rows.
It is bound to endpoint, school, account ID/name, installation and exact
server password/reset/session generation. The routine is pure and rechecks
its context after asynchronous derivation.

prepareChangedCredential495(database,user,response,newPassword,installationId)
uses the actual successful change_password response (passwordKdf387Version1),
not a fabricated login response. It returns {credential495,generation495}.
Call before local account mutation; after awaiting, recheck the session. Apply
the normal returned credential, then copy each present generation495 key and
delete each absent one from this fixed set on the current/local account:
passwordVersion, passwordChangedAt, passwordResetAt,
passwordResetRequestedAt, passwordSetupVersion, sessionVersion.
Store credential495 under the exact offline binding before save/commit.

retainCredential495(oldBinding,newBinding,freshUser) returns only a detached
valid verifier or null. A permission-only refresh retains it; password/reset/
session changes, account/installation/route mismatch or malformed metadata
invalidate it. verifyOffline495(database,user,password,installationId) never
falls back to plaintext. An older hashed account is accepted only in an exact
bound, single-user, scoped cache and only when no credential495 is present.
An invalid newer credential cannot fall through to a legacy account hash.

SERVER / DOMAIN CONTRACT

Office projection plans use the actor and real permission dependencies.
Authorized large photo/document fields are privately tokenized and restored
only for exact output table/id/field; no tokens or missing bodies are persisted.
The production Jint320MiB and office64MiB limits remain unchanged.
Financial readers receive scoped suppliers/classes/fee context; this grants no
academic write authority. Attachments use the shared explicit documents/legacy
authority and retain branch, file and audit checks.

Office deltas carry only original own audit witnesses tied to changed permitted
grade, inventory, attachment or fee records. Grade publication uses the existing
authoritative live family ACL and grade partitioner. No audit ID, original
wire payload, request identity, pending original or receipt hash is rewritten.

COMPILED / HTTP LIMITS

Office495.csproj invokes the real NativeRules / OfficeReadProjection465 and
existing grade compactor through exact reflection signatures. Its large fixture
contains2000 pupils and2001 documents; authorized and denied bodies, duplicate
and nested token-looking text, unchanged input and cancellation are checked.
The first remote R1 stopped at an oversized synthetic-fixture assertion after
18 passing checks, before its large Jint case. The attachment body was reduced
from16384 to12288 bytes, keeping counts and8192-byte photos. Do not report the
compiled large case as passed until the coordinator records a fresh R2 result.

office-http495.cjs is a callback-only module for the separately reviewed real
TLS/PostgreSQL runner on fixed synthetic58595/55595 ports. It has no own process
or network launcher. It checks scoped accounts/permission refresh, original
grade publication/receipt replay and current student/family ACL. Its native
client adapter is simulated; it is not a test on an actual Android phone.

The corrected same-device before-proof uses the real accepted494 inline
isManagement/controller classification. The older proof with a simplified
classifier remains historical, explicitly superseded by R2.
