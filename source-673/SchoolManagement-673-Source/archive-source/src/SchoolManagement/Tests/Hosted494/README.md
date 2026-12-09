# Hosted creation regression 494

This target compiles the actual hosted bridge, hosted policy/profile, isolated workspace lookup and workspace persistence wrapper. The fixture substitutes device admission, HTTP, MAUI/preferences and the SQLite engine. It cannot invoke actual grant application, networking, installers, VPN, services, credentials or notification APIs.

The only permitted runtime path is a new direct child named `Run-<32 lowercase hexadecimal characters>` of `D:\SchoolManagement_475_Full_Source_20261102\artifacts\Update494\Hosted494`. Existing directories and any reparse point are rejected before setup. Failure to initialize leaves every boundary unavailable. All file helpers require this owned root; the real handler only receives its active case directory.

Storage is explicitly a durable byte-file adapter using production `.db3` names, **not an SQLite test**. It exercises real filesystem persistence, reload, creation-lock behavior and the 32-draft limit through the actual compiled handler and save/read wrapper. Existing SQLite transaction implementation is unchanged and is not replaced in the application.

Admission is an explicit synthetic per-school set. The fixture checks that staging never enlarges that set and that only the staged school's later admission permits returning the draft. It does not mint a publisher grant or access a real DPAPI/device store. The HTTP stub fails closed on every invocation; no `HttpClient`, `Process`, shell or runtime helper is linked.

Cases cover denied approval, reloaded denial, exact-school approval/reload, idempotent saved draft, wrong-school approval, malformed business data, immutable first winner, a competing winner between early read and locked reread, held creation lock, quota, paired authority, existing workspace, logged-in session and demo. Every case checks the original school and pending operation bytes, grant state and absence of network/mount/trust/preference/credential effects.

The existing Hosted489 native test changes are limited to the new requirement: a validated pending draft persists before approval but stays unreadable and unadmitted. The old race hook is moved from the former approval point to the early-read/locked-reread boundary. All other existing assertions remain.

Before-change evidence is recorded separately in the audit: the current hosted JavaScript fails identity stability on same-page retry and reload, and omits the school ID required by the Windows health transport gate. Those VM runs use real current JavaScript/policy/PBKDF2 with a synthetic bridge and minimal blank seed; they are not a real-user or live-hosting test.
