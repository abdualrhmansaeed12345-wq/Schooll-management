'use strict';
const fs=require('node:fs'),path=require('node:path');
function edit(n,fn){const s=fs.readFileSync(n,'utf8'),b=path.join('artifacts/Maintenance435/TeacherSync4353/Before',n);if(!fs.existsSync(b)){fs.mkdirSync(path.dirname(b),{recursive:true});fs.copyFileSync(n,b);}const next=fn(s);if(next===s)throw Error('No change '+n);fs.writeFileSync(n,next);}
edit('Tools/SourceDelivery435/audit-source.cjs',s=>s.replace('<ApplicationVersion>435</ApplicationVersion>','<ApplicationVersion>436</ApplicationVersion>'));
edit('Tools/SourceDelivery435/Check-Environment435.ps1',s=>s.replace(/'AndroidDebug'/g,"'AndroidDebug','AndroidDeviceUpdate'"));
edit('Tools/SourceDelivery435/Build.ps1',s=>{
 s=s.replace("'Windows','AndroidDebug','BackendWindows'","'Windows','AndroidDebug','AndroidDeviceUpdate','BackendWindows'");
 const at="        {$_ -in @('BackendWindows','BackendLinux')} {";
 if(!s.includes(at))throw Error('Missing backend branch');
 return s.replace(at,`        'AndroidDeviceUpdate' {
            # Existing package identity, signed by the installed Android debug toolchain.
            # The installer MUST compare signer certificates with the connected app.
            Run-DotNet -CommandArguments @('build',$client,'-c','Debug','-p:SchoolDesktop=false','-p:SchoolDesktopQA=false','-p:AndroidPackageFormats=apk')
            $apk=Get-ChildItem -LiteralPath (Join-Path $output 'bin\\Debug') -Recurse -Filter 'com.alhumairi.schoolmanagement-Signed.apk' | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
            if(!$apk){throw 'Signed app update not found; no application was installed.'}
            Copy-Item -LiteralPath $apk.FullName -Destination (Join-Path $output $apk.Name)
            Write-Warning 'LOCAL DEVICE UPDATE WITH DEBUG SIGNING: not a Google Play release. Install only after exact signer comparison. Never uninstall or clear data to force an update.'
        }
`+at);
});
console.log('Exact source version check updated to 436; Android device-update build is separate from isolated QA.');
