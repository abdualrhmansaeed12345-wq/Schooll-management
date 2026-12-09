[CmdletBinding()]
param([switch]$IncludeBridge)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
if(!(Get-Command node -ErrorAction SilentlyContinue)){throw 'Node.js 22 or newer is required for the included source tests.'}
Push-Location $root
try {
    & node Tools/SourceDelivery435/audit-source.cjs
    if($LASTEXITCODE -ne 0){throw 'Source audit failed.'}
    $tests=@('Tests/Hybrid435/core.test.cjs','Tests/Hybrid435/integration.test.cjs','Tests/FullSource435/package.test.cjs','Tests/SourceDelivery435/powershell-tools.test.cjs','Tests/SourceDelivery435/project-boundary.test.cjs','Tests/LocalLogin435/local-login.test.cjs','Tests/StockWifi4352/stock-wifi.test.cjs','Tests/TeacherSync436/teacher-sync.test.cjs')
    $tests+=@('Tests/Network437/network.test.cjs','Tests/LocalSetup438/setup.test.cjs','Tests/Registration439/registration.test.cjs')
    $tests+=@('Tests/SchoolLink440/login-card.test.cjs','Tests/SchoolLink440/build-profile.test.cjs')
    $tests+=@('Tests/AutomaticLogin441/login.test.cjs','Tests/AutomaticLogin441/vpn-cli.test.cjs')
    $tests+=@('Tests/Sync442/offline-login.test.cjs')
    $tests+=@('Tests/GradeReferences442/unlock-list.test.cjs')
    $tests+=@('Tests/Sync443/book-distribution-scope.test.cjs','Tests/Sync443/book-replay-batch.test.cjs')
    $tests+=@('Tests/Sync444/month-periods.test.cjs')
    $tests+=@('Tests/Sync444/grade-request-notices.test.cjs','Tests/Sync444/grade-request-review.test.cjs')
    $tests+=@('Tests/Sync444/sync-progress.test.cjs')
    $tests+=@('Tests/Sync445/client-drain.test.cjs')
    $tests+=@('Tests/Sync446/planning.test.cjs','Tests/Sync446/client-packet-latency.test.cjs','Tests/Sync446/portal-receive.test.cjs')
    $tests+=@('Tests/Sync447/queue-graph.test.cjs','Tests/Sync447/worker-admission.test.cjs','Tests/Sync447/worker-startup.test.cjs','Tests/Sync447/startup-storage.test.cjs','Tests/Sync447/office-local-baseline.test.cjs')
    $tests+=@('Tests/Sync448/client-year-save.test.cjs','Tests/Sync448/year-stream.test.cjs','Tests/Sync448/year-close-plan.test.cjs','Tests/YearCreationAlias447/legacy-client.test.cjs')
    $tests+=@('Tests/Sections449/year-structure.test.cjs','Tests/Sync449/structure-ui.test.cjs','Tests/StructureDeletion449/native-structure.test.cjs')
    $tests+=@('Tests/Sync452/definition-recovery.test.cjs')
    $tests+=@('Tests/YearPrelude453/prelude.test.cjs','Tests/NextLinks454/batch.test.cjs','Tests/NextLinks454/inline-year.test.cjs','Tests/Cohort455/client.test.cjs','Tests/Registration455/snapshot.test.cjs','Tests/Registration455/batch.test.cjs','Tests/Registration455/year-settings.test.cjs')
    $tests+=@('Tests/Sync445/reconciliation-close.test.cjs','Tests/Sync445/financial-transfer.test.cjs','Tests/Sync445/financial-account-scope.test.cjs','Tests/Sync445/financial-management.test.cjs')
    $tests+=@('Tests/Sync445/financial-wire-clock.test.cjs')
    $tests+=@('Tests/Sync445/year-creation-witness.test.cjs')
    $tests+=@('Tests/ReceiptScope445/allocation.test.cjs')
    $tests+=@('Tests/Sync445/year-performance.test.cjs')
    $tests+=@('Tests/Sync445/manual-adjustments.test.cjs')
    $tests+=@('Tests/Sync445/active-literals.test.cjs')
    $tests+=@('Tests/Sync445/year-recovery.test.cjs')
    $tests+=@('Tests/SourceDelivery435/start-school.test.cjs','Tests/SourceDelivery435/host-local-ready.test.cjs')
    foreach($test in $tests){if(!(Test-Path -LiteralPath (Join-Path $root $test) -PathType Leaf)){throw ('Missing required test: '+$test)}}
    & node --test --test-concurrency=1 @tests
    if($LASTEXITCODE -ne 0){throw 'JavaScript tests failed.'}
    if($IncludeBridge) {
        if(!(Get-Command go -ErrorAction SilentlyContinue)){throw 'Go is required for bridge source tests.'}
        Push-Location Tools/Hybrid435/bridge
        try { & go test -count=1 ./...;if($LASTEXITCODE -ne 0){throw 'Go bridge tests failed.'} }finally{Pop-Location}
    }
    Write-Host 'Selected tests passed. No real school data, installation or deployment was used.'
} finally {Pop-Location}
