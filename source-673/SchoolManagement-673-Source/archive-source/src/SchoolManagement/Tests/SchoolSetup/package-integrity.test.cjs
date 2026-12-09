'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),fixture=path.resolve(process.env.SCHOOL_SETUP_TEST_FIXTURE||'');
assert(fixture.startsWith(path.join(root,'artifacts/SchoolSetup/SourceFree-')),'Use an isolated installer test fixture');
const setup=path.resolve(process.env.SCHOOL_SETUP_TEST_EXE||path.join(root,'artifacts/SchoolSetup/Delivery/SchoolSetup.exe'));
assert(setup.startsWith(path.join(root,'artifacts','SchoolSetup')+path.sep),'Use a packaged installer inside project artifacts');
const run=(...args)=>cp.spawnSync(setup,args,{windowsHide:true,encoding:'utf8',timeout:180000});
test('the real installer verifies all runtime hashes and the generic client assembly',()=>{assert.equal(run('--verify-package',fixture).status,0);});
test('the real installer refuses a modified runtime script',()=>{
 const file=path.join(fixture,'Tools/SchoolSetup/Runtime.ps1'),original=fs.readFileSync(file);
 try{fs.appendFileSync(file,'\n# tamper detection fixture\n');assert.equal(run('--verify-package',fixture).status,1);}finally{fs.writeFileSync(file,original);}
});
test('running the installer against an existing school cannot overwrite its identity',()=>{
 const file=path.join(fixture,'artifacts/LocalHost435/SCH-QASETUP/bridge/school-connection.public.json'),before=fs.readFileSync(file);
 assert.equal(run('--extract-test',fixture).status,1);assert.deepEqual(fs.readFileSync(file),before);
});
test('customer manifest contains runtimes but no source projects or school credentials',()=>{
 const files=Object.keys(JSON.parse(fs.readFileSync(path.join(fixture,'payload-manifest.json'))));
 assert(files.some(f=>f==='Dependencies/VCRuntime/vc_redist.x64.exe'));
 assert(files.some(f=>f==='Dependencies/WebView2/MicrosoftEdgeWebView2RuntimeInstallerX64.exe'));
 assert(!files.some(f=>/(?:\.(?:csproj|sln|private|pem|pfx|db3|sqlite)|school-connection\.public\.json)$/i.test(f)));
});
