# Full Windows 723 build

This candidate builds a new full Windows installer from the complete 723 source.
It has **not** produced or tested an executable yet. GitHub Actions currently
fails before allocating a runner, and no Windows build computer is available.
The Python/static checks performed while preparing these scripts are not a
Windows build, installation test or school upgrade.

## Inputs and identity

- Branch: `build/723-windows-installer`; workflow: `windows723-full-installer.yml`.
- Current reviewed application tree: `d9da2691122fcefb5a8e9dafde837ab5e7097308`,
  preserved from source commit `fdaf6e01b7d7bd7e4ce510f18c2fa95863582d78`.
- The actual build commit/run and application tree are recorded separately.
- Application ID remains `com.alhumairi.schoolmanagement`; release remains723,
  display version `13.10.531`. No new signing identity or school grant is created.
- The verified installer722 is used only as the exact prerequisite/SQL source
  and as the real update baseline. Its Client and Sync components are719. The
  installer-only722 repair retained the older release manifest too; the script
  does not incorrectly assume that its Setup component is numbered722.
- Baseline Actions run: `47447804862`; artifacts
  `SchoolSetup-network722-x64` and `SchoolSetup-network722-x86`.
- Exact inner EXE SHA256: x64
  `4b12b089478f5e2ad5fc7041e0acd4031fb07434b4cfcf053b1b4ce369b4be98`;
  x86 `e05e5fdc6615e9a0078077b1845dc082a363bbe4878937688a33fe9a18b1879a`.
- Existing release:
  https://github.com/abdu7341311-byte/School-management/releases/tag/installer-network722-d950a88

The source checkout must contain the complete editable app, not a bootstrap or
source-export ZIP. The workflow sets LF checkout and long-path support before
checkout. It installs .NET10, the MAUI Windows workload, Node22, Python3.12 and
the Go version declared in the existing bridge module. Both x64 and x86 remain
supported. The x86 packager itself is published as a self-contained win-x86
executable, because the existing runtime validator reads the process architecture.

## What the build performs

1. Verify the exact source tree,723 version, original application ID and pinned
   installer722 digest; extract and verify the baseline payload.
2. Compile the generic Windows client, self-contained Windows SyncAPI, setup
   wizard and Go network bridge from this one source. Local SyncAPI keeps
   `IncludeHostedProvisioning489=false`.
3. Compare all compiled desktop HTML/JS/CSS resources with the current source,
   inspect actual client/server assembly metadata, and build via the existing
   `FullPackageBuilder462 --full`. It replaces the complete Client and Backend
   payloads, setup executable, bridge and current runtime scripts. It retains
   prerequisite bytes and rejects any SQL change requiring a separate migration.
4. Run exact EXE self-verification, clean extraction, manifest/runtime/signature
   validation, existing input/path/network722/host-compatibility tests, plus the
   existing update/rollback and single-approval tests on x64.
5. Use the actual722 installation as a disposable pending-school fixture, then
   execute the new EXE's real `--update-application ... All` path. Check every
   unmanaged file, including actual generated school configuration, PostgreSQL
   data and certificate files plus explicit local preservation markers. Refuse a
   pending transaction without modifying any byte; require all three components
   to be723; compare exact new DLL/bridge/wizard hashes; require idempotent reapply.
6. Remove only the exact owned, stopped test service before preparing a separate
   fresh723 school. This respects the production single-host guard. Install real
   prerequisites and initialize the real synthetic PostgreSQL/host files, leaving
   the service manual and stopped pending genuine approval.
7. Launch the exact fresh installed desktop app twice, with a normal close in
   between. Both launches must reach the original admission UI and generate a
   genuine `SAPP481` request. No grant is fabricated. The UI check removes only
   its exact owned, stopped test service afterwards.
8. Bind the successful reports to the exact delivered EXE, record its actual
   Authenticode state, split it into ordered300MiB segments, and independently
   re-read and hash the reconstructed bytes. Upload the whole EXE, each segment
   below the connector's512MiB limit, and public verification reports. No source,
   school database, host secret, certificate private key or credential is uploaded.

The existing722 network/local/HTTPS/native-host/Wine compatibility implementation
is compiled unchanged. No new actual Wine or Winlator test is claimed here.
Vendor prerequisite signatures are checked by the unchanged installer validator.
Windows publisher signing is reported honestly; no signing key is generated.

## Running after Windows execution is available

GitHub: push the reviewed CI-only files on the branch above, or dispatch this
workflow on that exact branch after the runner allocation problem is resolved.
One run builds both architectures; do not run repeated speculative retries.
If the baseline artifact has expired, obtain the exact722 EXE through the private
release and preserve its pinned SHA. Do not replace it with a differently built EXE.

A local alternative uses the same gates, only on a **disposable Windows VM or
fresh test Windows account** with no production school/service or live application
profile. It installs signed prerequisites and creates/removes bounded synthetic
services, so use an authorized elevated PowerShell7 session with an interactive
desktop. Install .NET10 SDK, Node22, Go1.23 compatible with `go.mod`, Python3.12,
Git and the Windows SDK beforehand. Clone the exact reviewed branch and download
the matching722 full EXE. Then run, for example:

```powershell
pwsh -NoProfile -File C:\SchoolSource\.github\windows723\build.ps1 `
  -LocalIsolatedRun -Repository C:\SchoolSource `
  -BaseInstaller C:\Inputs\SchoolSetup-722-x64.exe `
  -WorkDirectory "$env:TEMP\School723-x64-test" -Architecture x64
```

The work directory must not already exist and must be under that user's TEMP.
The script does not use a configured school installation as a package source.
It verifies the committed scripts and app, builds, runs the same UI check, and
splits the resulting installer. Local evidence uses a `local-...` execution ID;
it is never described as a GitHub run. An x86 run needs a separate empty work
directory and the pinned x86 baseline. Preserve the final delivery directory and
its reports only after all steps return successfully.

## Honest scope of a future successful run

Passing these gates establishes a current full723 package, byte-preserving
722→723 pending-school upgrade, fresh prerequisite/host initialization, and
initial/cold admission UI on the exact installed Windows client. The legacy
rollback suites exercise real file transactions with mocked service lifecycles.
The real host remains unapproved and stopped. This does not establish an approved
running-school service upgrade, authenticated editing, physical multi-device
synchronization, Windows5GiB capacity, or the completed Android first-download
gate. Those limits remain explicit in `WINDOWS723_DELIVERY.json`.
