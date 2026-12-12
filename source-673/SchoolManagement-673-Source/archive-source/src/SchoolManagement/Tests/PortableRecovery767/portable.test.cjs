'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const read=p=>require('fs').readFileSync(require('path').join(__dirname,'../..',p),'utf8');
const service=p=>read('ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.'+p+'.cs');
test('hosted and computer recovery share the guarded commit without a new HTTP action',()=>{
 const source=service('HostedRecovery577'), cli=service('PortableRecovery767');
 assert.match(source,/ValidInvitation\(invite\)[\s\S]*RestorePortable767Async\(request,ct,endpoint,hosted,null\)/);
 assert.match(cli,/RestorePortable767Async\(request,deadline.Token,endpoint,null,archive\)/);
 assert.doesNotMatch(read('ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.cs'),/RunComputerRestore767Async|RestorePortable767Async/);
 const steps=['RecoveryCredentials576.Assert','RecoveryBaseline579.Verify','PortableSourceRevision767','ValidateHistorical452','RECOVERY_PREVIEW_REQUIRED','pg_advisory_xact_lock','RECOVERY_TARGET_NOT_EMPTY','if(!apply)return','INSERT INTO schools','VerifyRecovery676Async','tx.CommitAsync'];
 let start=0;
 for(const step of steps){const at=source.indexOf(step,start);assert.ok(at>=start,step);start=at+step.length;}
 assert.doesNotMatch(source,/INSERT INTO native_operations|DELETE FROM schools|UPDATE schools/);
});
test('Windows recovery checks owner, host identity and preview and keeps passwords out of arguments',()=>{
 const s=read('Tools/SchoolSetup/Wizard.PortableRecovery767.cs');
 for(const token of ['HasApprovedHost','CheckLocalReady488','VerifyCompletePackage','MessageBoxDefaultButton.Button2','previewDigest577','roundtripVerified','StandardInput.WriteLineAsync'])assert.ok(s.includes(token));
 assert.equal(s.match(/ArgumentList\.Add\(/g).length,1);assert.match(s,/ArgumentList\.Add\("--school-restore767=true"\)/);
 assert.doesNotMatch(s,/Append\(request|Environment\[.*?\] = (?:request|password|oldCode|newCode)|WriteAllText/);
 assert.match(read('Resources/Raw/school-sync-center.js'),/للخادم نفسه.*?VPS.*?VPN.*?SchoolSetup/);
});
