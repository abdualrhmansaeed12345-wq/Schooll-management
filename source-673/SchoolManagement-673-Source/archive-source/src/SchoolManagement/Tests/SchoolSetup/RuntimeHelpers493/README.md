# Package helper contract493

The dynamic Runtime/VPN/Funnel runner is disabled after an isolation failure in run R2. It must not be re-enabled or used as acceptance evidence. The failure changed the real Tailscale hostname and requested unattended mode; the incident receipt and original runner/logs are retained separately. Package repair and static validation remain independent of that test failure.

The approved narrowed gate is:

```text
node --test --test-reporter=tap Tests/SchoolSetup/RuntimeHelpers493/package-contract.test.cjs
```

This file uses only Node built-in file, hash, compression and assertion APIs. It does not import or execute any setup helper, create a child process, start PowerShell, contact a network, invoke an installer, or query/change a service. It reads the exact reviewed48 installer, checks its SHA256, parses the appended ZIP metadata/manifest, and verifies the five missing helper paths. It checks the canonical copy lists, nonempty required source files, relative CJS dependency closure, static Runtime/VPN/Funnel/public-route argument contracts, and the new incoming/completed-package gates with repairable legacy rollback.

The 62 already-executed compiled requirement checks are retained from `artifacts/Update493/RuntimeHelpers493/Run-KcszrB/CONTRACT493.json`. The pure gate binds that receipt to the unchanged shared contract SHA256 in the run's source receipt. These checks validate every required tool missing and empty in a directory and ZIP; they do not claim that the overall R2 runner passed. R2 finished with11/15 tests passing and an isolation incident.

The gate writes only a fresh `Static-*` report directory under `artifacts/Update493/RuntimeHelpers493`. Its final report explicitly says dynamic helper acceptance is false. VPN/Funnel/phone execution and live reachability remain unverified by this narrowed gate. Complete48-to49 installation, repeat-update and rollback are owned separately by InstallerQA493 using the actual full package and synthetic service lifecycle boundaries.

The retained C# fixture source is historical evidence for the compiled contract checks. No further dynamic fixture execution is authorized by this README. The former `deployed-layout.test.cjs` entry point is an explicit skipped stub, and the original unsafe R2 bytes belong only in a non-executable `.disabled.txt` evidence file.
