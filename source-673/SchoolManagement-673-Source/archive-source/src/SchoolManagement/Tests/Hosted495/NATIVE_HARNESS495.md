# Hosted native regression for the shared-reader integration

This target compiles the current production hosted handler, workspace read/save
wrapper, workspace policy, hosted profile and multi-school host. The two hosted
metadata/existence guards use `ReadSchoolShared489`; the account login/read
transport continues to use the actual account-aware `ReadSchoolWorkspace489`.
No reader implementation is substituted in this harness.

`../Hosted494/NativeProgram494.cs` is linked unchanged. Its existing assertions
cover approval/reload with the same school identity, admission for another school,
invalid and competing drafts, the creation lock, quota, paired-school rejection,
existing-school rejection, and logged-in/demo rejection. The existing primary
workspace and pending-operation bytes must remain identical in every case.

`NativeBoundaries495.cs` is a copy of the existing `NativeBoundaries494.cs`.
Only its fixed fixture parent and corresponding diagnostic were changed to
`D:\SchoolManagement_475_Full_Source_20261102\artifacts\Update495\Hosted495`.
Every run requires a new `Run-<32 lowercase hex digits>` directory. The copied
boundary adapter retains its original `Fixture494` names so the assertions do
not require editing. The original assertion program therefore still writes the
report named `HOSTED_NATIVE494.json` inside the new run directory.

The filesystem adapter stores synthetic bytes and exercises the actual durable
read/save wrapper. It does not exercise SQLite internals. Production admission,
HTTP, credentials, preferences, notifications, workspace mounting and installers
are absent or reject any invocation. No fixture cleanup is performed by this
target. The unchanged account/native gate separately tests account selection;
the full Windows/Android client build remains the integration gate.

## Root-reviewed Windows invocation

The following is a prepared invocation, not an execution receipt. Choose a fresh
32-character lowercase nonce for both output and fixture paths. Do not reuse an
existing run. Root must review the current inputs before execution.

```text
C:\Program Files\dotnet\dotnet.exe build Tests\Hosted495\NativeHarness495.csproj -c Release -p:UseSharedCompilation=false -nr:false --artifacts-path artifacts\Update495\Hosted495Build-<nonce>
C:\Program Files\dotnet\dotnet.exe artifacts\Update495\Hosted495Build-<nonce>\bin\NativeHarness495\release\NativeHarness495.dll D:\SchoolManagement_475_Full_Source_20261102\artifacts\Update495\Hosted495\Run-<nonce>
```

Use the fixed source root as working directory. The output folder comes from the
SDK artifacts layout; verify the emitted DLL path before invoking it. Preserve
the build log, fixture report and exact production/test input hashes. A local
syntax/linkage inspection is not evidence that this compiled test or the full
client build passed.
