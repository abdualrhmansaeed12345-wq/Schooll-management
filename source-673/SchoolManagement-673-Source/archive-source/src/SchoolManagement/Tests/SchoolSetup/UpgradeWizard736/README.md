# Native full-installer upgrade regression

The regression exercises the final full `SchoolSetup.exe` through its real Windows button. The previous full installer routed that button to the three-file installer repair, although CLI `--update-application` transactions passed. A CLI-only upgrade gate therefore does not cover this defect.

## Inputs

- Run in an interactive, disposable Windows administrator session with .NET 10 SDK and Windows Desktop installed.
- Build the new full installer with a new release number (736 for this candidate). Use its exact final bytes, outside the target installation folder.
- Extract an older compatible full installer into a fresh folder under `<source>/artifacts/SchoolSetup/`. The test accepts any genuinely older compatible release; it does not assert earlier artifact acceptance on the new package's behalf.
- Include synthetic local school/outbox files under `Client/SchoolData/` and, if testing a configured host, only a disposable owned school service. Existing update/rollback tests remain required independently.
- Write `upgrade-wizard736.synthetic.json` in that disposable target with `{"synthetic":true,"purpose":"upgrade-wizard736"}`. This guard prevents accidentally selecting an ordinary installation.

## Run

```powershell
dotnet run --project Tests/SchoolSetup/UpgradeWizard736/UpgradeWizard736.csproj -c Release -- `
  C:\build\SchoolManagement `
  C:\build\deliveries\SchoolSetup-736-x64.exe `
  C:\build\SchoolManagement\artifacts\SchoolSetup\UpgradeWizard736-Fixture `
  C:\build\reports\UpgradeWizard736 `
  736
```

The test checks the retained installation path, full-update button, visible scope selector, selected All scope, actual click-to-upgrade behavior, all component version numbers, unchanged unmanaged files, rollback transaction creation, a repeated no-op update, and final package integrity. It leaves the isolated fixture and rollback evidence for inspection. Only the installer process it launched is closed at the end.

`UPGRADE_WIZARD736.json` is written only after all assertions pass and records the exact installer SHA-256. It does not certify a real school's database, an approved running production service, device authorization, or Winlator. The fixture may be a pending synthetic host; approval and service lifecycle regressions remain separate.

This test was added in the source-only 736 change. It has **not been compiled or executed** in the current Linux editing environment, which has no .NET SDK or Windows desktop runtime. Do not record it as passed until its native report exists for the final package.
