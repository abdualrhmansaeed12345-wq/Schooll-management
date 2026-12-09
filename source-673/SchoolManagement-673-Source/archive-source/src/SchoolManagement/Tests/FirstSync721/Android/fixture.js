(async()=>{
 try{
  window.__schoolNativeHost=true;window.__schoolNativeWorkspaceChunks721=true;
  window.__schoolNativeMaxSnapshotBytes412=512*1024*1024;
  const schoolId='SCH-LARGEQA',revision=8,totals={students:1300,studentAttachments292:407,users:1};
  const metadata={settings:{schoolCode:schoolId},v12:{tenant:{schoolId}},students:[],studentAttachments292:[],users:[]};
  const body={action:'account_login',schoolId,username:'fixture',installationId:'android-first-sync-test'};
  const enc=new TextEncoder();
  let checked=false;
  async function raw(ep,q){
   if(q.action==='account_login')return {ok:true,schoolId,revision,adminKeyVerified:true,syncAuthorized:true,
    pagedBootstrap:{version:1,revision,metadata,collections:Object.entries(totals).map(([k,count])=>({path:[k],count}))}};
   if(q.action==='admin_bootstrap_check'){checked=true;return {ok:true,schoolId,revision,bootstrapComplete:true};}
   if(q.action!=='admin_bootstrap_page'||q.expectedRevision!==revision)throw Error('Unexpected page');
   const key=q.path[0],count=totals[key],start=q.afterPosition+1;
   const stop=Math.min(count,start+(key==='studentAttachments292'?1:200)),records=[];
   for(let i=start;i<stop;i++){
    const row=key==='users'?{id:'manager',username:'fixture',role:'admin',active:true}:
     key==='students'?{id:'s'+i,name:'طالب '+i}:{id:'f'+i,studentId:'s'+i,content:String.fromCharCode(65+i%25).repeat(1048576)};
    const json=JSON.stringify(row),hash=await crypto.subtle.digest('SHA-256',enc.encode(json));
    records.push({position:i,json,sha256:Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')});
   }
   return {ok:true,schoolId,revision,path:q.path,records,nextPosition:stop-1,hasMore:stop<count};
  }
  const result=await SchoolReliableSync.request('https://fixture.invalid/api/sync',body,raw,{bootstrap609(){}});
  if(!checked||!result.pagedBootstrapComplete)throw Error('No final revision proof');
  SchoolWorkspaceTransfer721.begin('android-test',result.database);
  window.fixture721='ready';
 }catch(e){window.fixture721='failed '+e.message;}
})();
