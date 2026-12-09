# Real first-download fixture 724

This fixture supports the Android gate with the actual SyncApi authentication,
PostgreSQL record storage, page hashes and revision checks. It never generates a
manager grant or substitutes an HTTP response. The school contains synthetic
data only. Production JavaScript and native guards stay enabled.

## Server preparation

Use a fresh PostgreSQL 16 database named `school724_device` (or another
`school724_*` name). The seed refuses a non-loopback database or one already
containing schools. Set the normal `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` and
`PGPASSWORD` environment variables for `psql`.

Publish `ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj` from
the same checkout as the APK. Run that binary with these configuration keys:

```text
SCHOOL_DB_CONNECTION=Host=127.0.0.1;Port=5432;Database=school724_device;Username=<fixture role>;Password=<ephemeral password>;Pooling=false;Timeout=10;Command Timeout=85
NativeApi__Enabled=true
NativeApi__AllowSchoolRegistration=true
NativeApi__HostedRegistration489Enabled=true
NativeApi__HostedPublicEndpoint489=https://school724.test:7464/api/sync
ASPNETCORE_URLS=http://127.0.0.1:7463;https://0.0.0.0:7464
ASPNETCORE_Kestrel__Certificates__Default__Path=<ephemeral server PFX>
ASPNETCORE_Kestrel__Certificates__Default__Password=<ephemeral PFX password>
DOTNET_ENVIRONMENT=Production
Logging__LogLevel__Default=Warning
```

The HTTPS certificate must have `school724.test` in its SAN and chain to the
temporary CA installed in the disposable emulator's system trust. Map only
that test hostname to `10.0.2.2` in the emulator. Keep the production TLS
validator intact. The plain loopback listener is used only by the host seed.

Start the server process, then run the seed; its first step can initialize the
schema before its health probe:

```sh
python3 "$APP/Tests/FirstDownload724/seed-server724.py" \
  --initialize-schema \
  --endpoint http://127.0.0.1:7463/api/sync \
  --device-endpoint https://school724.test:7464/api/sync \
  --output "$RUNNER_TEMP/phone723/private-download724"
```

`--initialize-schema` applies the checked-in `Sql/*.sql` followed by
`HostedSql/*.sql`. Registration goes through `register_school` and verifies its
roundtrip receipt. Only after registration does the fixture add independent
attachment rows using bounded 64-row COPY transactions. It updates the existing
collection counters, export budgets and school revision in those transactions.
This is test fixture preparation, not a proposed production upload protocol.

The default 16,640 distinct, valid 128x128 PNG images produce 1,095,477,760 bytes
of data-URL strings. Each PostgreSQL JSONB value is about 65 KiB, so no single
JSONB value approaches the aggregate school size. `schools.snapshot` remains
the small registration reference; current records live in `school_records`,
and `school_documents.metadata` contains empty collection placeholders. Images
are distributed among 64 pupils to stay within the existing per-pupil limits.

## Existing application UI

On the official login page enter the short school code from the private config.
Use **ربط استضافة المدرسة على هذا الجهاز مرة واحدة**, enter
`https://school724.test:7464/api/sync` in `schoolHostedEndpoint490`, and select
**التحقق من العنوان وحفظه**. This runs the normal native HTTPS health and school
route verification and stores the public hosted profile. It requires no
publisher signature or hybrid authority response.

Then enter the generated manager username and password. The real server first
returns `admin-account-only`; enter the generated school security code in the
normal manager authorization form. The API produces its own installation-bound
`MG375` grant. The app then performs the real paged download and token-only
mount. Do not inject grants, cached manager metadata or a completed stage.

## Outputs and proof boundaries

- `private-config.json`, mode 0600: generated username, password, school security
  code, endpoint, optional hosted connection card and expected first pupil.
  Keep this file and server/database credentials out of uploaded artifacts.
- `attachments-sha256.jsonl`: one `{rowId,studentId,sha256,bytes,binaryBytes}`
  entry per attachment. The SHA is of the exact UTF-8 **data URL**, matching
  native document storage. Row IDs are `ATT724-000000` onward.
- `seed-proof.json`: public counts, sizes, registration/authentication results,
  first-page hash proof and checksum-index digest. It contains no password,
  security code or manager grant.

The seed verifies a real key challenge, grant, manifest, attachment page and
revision check. Its `fullDownloadVerified` is intentionally false: the Android
gate must download every page, independently compare the entire attachment
checksum index, read a stored attachment, save a real edit and reopen the
school before claiming complete first-download support.

For a separate small CI smoke database, `--rows 128 --minimum-body-bytes 0`
keeps all authentication and page probes while shortening fixture preparation.
It is not capacity evidence. Each run needs a new empty database and output
directory.
