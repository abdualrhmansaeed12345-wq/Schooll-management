# School directory 449

This publisher service assigns each **new** SchoolSetup owner a unique school code and publishes its authenticated public connection profile. Mobile and Windows users can resolve that code before sending their username/password to the actual school host. The directory receives no user credentials, school sync token, licensing secret, school database, or publisher private key over its HTTP API.

## Isolation and deployment boundary

`PublisherHost/SchoolDirectory449.Publisher.csproj` is the production host for this feature. It links the reviewed directory implementation from ServerV2 plus the shared public-profile validator; it does not load the customer sync API, business rules, school account models, or customer SQL1–7. Use a **separate** database named `school_directory449`, OS/PG role `schooldirectory449`, loopback port5092 (after checking availability), and systemd service `school-directory449.service`. Preserve `school-api.service` and the existing `/api/sync` upstream.

The ordinary customer API also includes the code for compatibility, but `SchoolDirectory:Enabled` defaults to false and the dedicated connection is lazy. An ordinary SchoolSetup customer host must not enable publisher endpoints or have the publisher signing key. Startup never generates keys or applies migrations.

Migration `001-publisher-directory.sql` creates only `school_directory449.schema_version`, `schools`, and `receipts`. It is deliberately outside customer SQL1–7. Apply explicitly to the new publisher DB as an administrator, then grant the service role only schema USAGE; schema_version SELECT; schools SELECT/INSERT/UPDATE; receipts SELECT/INSERT. Retain separate administrator ownership of schema and tables. Do not grant customer database privileges.

Required configuration:

| Setting | Publisher value |
| --- | --- |
| `SchoolDirectory__Enabled` | `true` only on this publisher host |
| `SCHOOL_DIRECTORY_DB_CONNECTION_FILE` | Protected connection file, preferably supplied with systemd LoadCredential |
| `SchoolDirectory__SigningKeyFile` | Protected existing P-256 PKCS8 PEM, supplied with LoadCredential |
| `SchoolDirectory__SigningPublicKeySha256` | `e9d5411b43d2e90f87f0a4fce9d5380549df8952745a709bf7d532ef7796eb13` |
| `SchoolDirectory__TrustLoopbackRealIp` | `true` only behind the configured loopback nginx proxy that overwrites `X-Real-IP` |
| DB pool | Maximum Pool Size=8 for the shared publisher PostgreSQL instance |

The DB connection never falls back to a customer `SCHOOL_DB_CONNECTION`. `/health` is a private readiness endpoint: it checks the configured issuer, DB and schema version; it performs no DDL. Keep it outside the public nginx directory prefix.

Build with .NET10: `dotnet publish Tools/SchoolDirectory449/PublisherHost/SchoolDirectory449.Publisher.csproj -c Release -r linux-x64 --self-contained false -o <new-publish-folder>`. Then run `node Tools/SchoolDirectory449/prepare-deployment.cjs --publish <new-publish-folder> --out <new-stage-folder> --port 5092`. This helper **only creates reviewable staging files and hashes**. It makes no SSH connection, creates no user/role/database/key, changes no ACL, and installs or activates nothing. Confirm the exact .NET runtime, systemd credential support, PostgreSQL peer authentication, new port, migration/grants, protected key fingerprint, and nginx syntax in the deployment review. Only the new directory prefix is routed to the new service.

## Protocol and ownership

The fixed publisher prefix is `https://api.alhumairischoolmanagement.com/api/school-directory/v1/`. `reserve`, `publish`, and `resolve` are POST only. No request redirects or supplied endpoint fetching occur in the publisher.

New Setup creates and retains an RSA3072 owner key locally. Reserve and publish requests use RSA-PSS/SHA256 over `SchoolDirectory449\n` plus exact decoded UTF8 payload bytes. The envelope is exactly `{payload,signature}` with canonical unpadded base64url values. Envelope limit16KiB; decoded payload limit12KiB; strict JSON rejects duplicate/unknown members, arrays in payloads, malformed UTF8, wrong key size and noncanonical encodings before writes. The caller cannot select its own school code.

Reserve allocates `SCH-` plus12 cryptographically random characters. A public owner-key fingerprint retains one school identity, including after a lost reply or a retry with a new request ID. Allocations and receipts are transactional. Receipts bind the exact decoded payload hash and owner/request ID; a second valid randomized PSS signature over identical bytes replays the same receipt. A reused request ID with different content or purpose fails409. Existing reserve/publish row locking serializes cross-operation receipt conflicts.

Publish verifies the reserved owner signature, checks the expected revision, validates the shared canonical public profile and commits route plus exact receipt together. The initial activation advances revision0 to1. Same-profile publication refreshes an attestation without advancing revision. Compatible VPN/cloud changes increment revision. Once active, school ID, owner, local primary endpoint, authority ID and TLS certificate hash cannot be silently replaced; such migration needs a separate verified workflow. Suspended routes cannot be reactivated by this endpoint.

The public response carries a `SCHR1` ECDSA-P256/SHA256 attestation signed by the separate publisher routing key. Its key ID is `school-routing-449`; lifetime30days. The client verifies the fixed compiled public authority, requested school, canonical profile and signature before considering a previously unknown pin trusted, then still verifies the actual school TLS pin and identity before sending credentials. The proof does not authenticate any user. A deterministic publish replay can contain an old attestation; Setup must acknowledge the receipt and issue a fresh owned publication before advertising an expired proof.

Only active school routes resolve. A reserved or unknown code returns404. A missing issuer/config/schema returns503. Malformed input400, invalid ownership403, content/revision/identity conflicts409, bounded quota/rate limits429. Default public reserve limits are24 requests/address/hour and600/hour globally; maximum registry size100000. Per-operation global/address windows are bounded to8192 keys; expiry prunes old entries. The proxy header is trusted only under explicit configuration and only from a loopback peer.

## Initial account readiness

The customer `account_route` response adds only `accountLoginReady`. It uses the indexed registered-owner join, bounded active/credential metadata checks and the **existing** `IsAdmin` predicate. It neither loads the whole school document nor returns account details, password hashes or salts. This boolean means the initial registered owner can be considered ready for Setup's first publication. It is not proof that every later user is synchronized; ordinary account synchronization must still complete before that user logs in.

Existing schools cannot claim an arbitrary published code with this new-install protocol. Preserve their identity and history; adoption, key loss, pin/authority rotation and ownership recovery require a separate verified process. No delete, automatic re-ID or key-regeneration endpoint is provided here.

## Validation

`Tests/SchoolDirectory449/http.test.cjs` runs the actual HTTP hosts against a unique owned temporary PostgreSQL cluster on loopback, using only synthetic accounts, RSA owners and P-256 issuer. The publisher DB receives **only** the publisher migration and has no customer tables. A separate synthetic customer DB receives the original seven SQL files to exercise `accountLoginReady`. The harness records source/binary hashes, public HTTP evidence, transaction/negative cases and cleanup receipts. It validates two-school separation, owner proof, exact idempotency, primary immutability, revision/receipt conflicts, malformed/oversized input, signer configuration, rate limiting, feature-disabled behavior and registry/customer isolation.

This does not itself prove real customer LAN/VPN reachability, mobile installation, or Play upload signing. Those are separate integration/release gates. Test private keys are temporary and removed during verified cleanup; production key material is not included in tests or deliverables.
