'use strict';
// Test-host dependencies for the original year wizard. This loads the shipped
// capture/guard/seal implementation; it never supplies a no-op boundary guard.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
function install(context,root){
 const database=context.db;
 if(database.v12?.tenant?.registered!==true)return;
 const raw=path.join(root,'Resources/Raw');
 context.crypto=crypto.webcrypto;context.TextEncoder=TextEncoder;context.TextDecoder=TextDecoder;
 context.__workspaceEpoch='SYNTHETIC-CYCLE518';context.__schoolNativeInstallationId='SYNTHETIC-CYCLE518-WINDOWS';
 // Connection settings are device-only metadata. The business image comes
 // from the authenticated replica after every preceding real HTTP operation.
 const endpoint=process.env.SCHOOL_HTTP518_ENDPOINT?new URL('api/sync',process.env.SCHOOL_HTTP518_ENDPOINT).href:'https://synthetic.invalid/api/sync';
 database.settings.syncUrl=endpoint;database.v12.tenant.endpoint=endpoint;
 for(const name of ['sync-provider-core412','sync-profile-core','operation-delta250','operation-batch305','local-year-sync316','local-checkpoint403','sync-merge','sync-ack317'])vm.runInContext(fs.readFileSync(path.join(raw,name+'.js'),'utf8'),context,{filename:name+'.js#actual-year-boundary518'});
 context.SchoolLocalSha256510=text=>crypto.createHash('sha256').update(text).digest('hex');
 const known={database:context.SchoolDelta250.uploadSnapshot346(database),revision:Number(database.v12.tenant.revision)||1};
 context.SchoolAutoSync={baseline:()=>known,deviceId326:()=>context.__schoolNativeInstallationId,saved(){}};
 assert.equal(typeof context.SchoolSyncAck317.captureLocalBoundary510,'function');
 const save=context.saveDb;
 context.saveDb=function(...args){
  const journal=database._localSyncAck317;
  assert(journal&&journal.operations.length>0,'Registered year save must contain the actually sealed immutable original');
  for(const op of journal.operations)assert.equal(crypto.createHash('sha256').update(op.payloadJson).digest('hex'),op.payloadHash,'Original payload hash verified before fixture persistence');
  return save.apply(this,args);
 };
}
module.exports={install};
