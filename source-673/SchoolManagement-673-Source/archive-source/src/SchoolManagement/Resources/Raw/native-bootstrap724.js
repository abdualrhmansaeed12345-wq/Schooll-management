/* A first manager download stays in a native staging store until its exact base is proved. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolNativeBootstrap724=api;})(typeof window==='undefined'?globalThis:window,function(w){
'use strict';
const own=(v,k)=>!!v&&Object.prototype.hasOwnProperty.call(v,k),object=v=>!!v&&typeof v==='object'&&!Array.isArray(v),name=v=>String(v||'').trim().toLowerCase();
const failure=message=>Object.assign(Error(message||'لم يطابق تنزيل المدرسة المرحلي اعتماده الأصلي؛ بقيت بيانات الجهاز محفوظة.'),{code:'NATIVE_BOOTSTRAP_INVALID724'});
const enabled=()=>w.__schoolNativeHost===true&&w.__schoolNativeBootstrap724===true;
const manager=u=>object(u)&&String(u.id||'')&&u.active!==false&&!u.deletedAt&&!u.deleted&&u.disabled!==true&&!['disabled','deleted'].includes(name(u.accountStatus))&&(!u.branchId||u.isFullAdmin===true||name(u.username)==='admin')&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(String(u.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase()));
function token(value){return typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);}
function generation(value){return typeof value==='string'&&value.length>0&&value.length<=128&&!/[\x00-\x1f\x7f]/.test(value);}
function identity(result){return result?.ok===true&&result.accountAuthenticated===true&&result.adminKeyVerified===true&&result.syncAuthorized===true&&result.scoped===false&&result.authorizationOnly!==true&&result.partial!==true&&!result.conflict&&Number.isSafeInteger(result.revision)&&result.revision>=0&&manager(result.user)&&result.passwordOnlyLogin461Version===1&&result.managerCredential375Version===1&&/^MG375-[a-f0-9]{64}$/.test(result.managerCredential375||'');}
function manifest(result,body){
 const stage=result?.nativeBootstrap724;if(stage===undefined)return null;
 if(!enabled()||body?.nativeBootstrap724Version!==1||!identity(result)||!object(stage)||stage.version!==1||!token(stage.token)||!generation(stage.generation)||result.database!=null||result.data!=null||result.schoolId!==body.schoolId||name(result.user.username)!==name(body.username)||typeof body.installationId!=='string'||body.installationId.length<12||body.installationId.length>256)throw failure();
 return Object.freeze({version:1,token:stage.token,generation:stage.generation,schoolId:result.schoolId,revision:result.revision,username:name(body.username),userId:String(result.user.id),installationId:body.installationId});
}
function page(value,stage,request,received,expected){
 const receipt=value?.nativeBootstrapPage724;
 if(!object(receipt)||receipt.version!==1||receipt.token!==stage.token||own(value,'records')||own(value,'database')||own(value,'data')||value.schoolId!==stage.schoolId||value.revision!==stage.revision||JSON.stringify(value.path)!==JSON.stringify(request.path)||receipt.afterPosition!==request.afterPosition||!Number.isSafeInteger(receipt.count)||receipt.count<1||receipt.count>(request.desktopPageVersion747===1&&request.nativePageVersion726===1?600:200)||!Number.isSafeInteger(receipt.received)||receipt.received!==received+receipt.count||receipt.received>expected||!Number.isSafeInteger(receipt.bytes)||receipt.bytes<1||receipt.bytes>8*1024*1024||!Number.isSafeInteger(value.nextPosition)||value.nextPosition<=request.afterPosition||typeof value.hasMore!=='boolean'||value.hasMore!==(receipt.received<expected))throw failure();
 const preview=receipt.preview===undefined?[]:receipt.preview;
 if(!Array.isArray(preview)||preview.length>12||preview.some(text=>typeof text!=='string'||text.length>120))throw failure();
 return{count:receipt.count,received:receipt.received,bytes:receipt.bytes,position:value.nextPosition,preview};
}
function localUrl(value,path,stage,withGeneration){
 let url;try{url=new URL(value);}catch{throw failure();}
 const allowed=withGeneration?['token','generation']:['token'];
 if(url.origin!=='https://school.local'||url.pathname!==path||url.username||url.password||url.hash||url.searchParams.get('token')!==stage.token||withGeneration&&url.searchParams.get('generation')!==stage.generation||[...url.searchParams.keys()].length!==allowed.length||[...url.searchParams.keys()].some(key=>!allowed.includes(key)))throw failure();
 return url.href;
}
function selection(result,context={}){
 const stage=result?.nativeBootstrapComplete724;if(stage===undefined)return null;
 if(!enabled()||!identity(result)||result.pagedBootstrapComplete!==true||!object(stage)||stage.version!==1||!token(stage.token)||!generation(stage.generation)||own(result,'database')||own(result,'data')||own(result,'pagedBootstrap')||stage.schoolId!==result.schoolId||stage.revision!==result.revision||stage.userId!==String(result.user.id)||name(stage.username)!==name(result.user.username)||typeof stage.installationId!=='string'||stage.installationId.length<12||stage.installationId.length>256)throw failure();
 if(context.schoolId&&stage.schoolId!==context.schoolId||context.username&&name(stage.username)!==name(context.username)||context.installationId&&stage.installationId!==context.installationId||context.endpoint&&result.endpoint!=null&&result.endpoint!==context.endpoint)throw failure();
 const metadata=stage.metadata;
 if(!object(metadata)||Object.keys(metadata).some(key=>!['settings','users','v12'].includes(key))||!object(metadata.settings)||metadata.settings.demoOffline===true||metadata.settings.schoolCode!==stage.schoolId||!object(metadata.v12)||metadata.v12.scopedBootstrap===true||metadata.v12.tenant?.schoolId&&metadata.v12.tenant.schoolId!==stage.schoolId||!Array.isArray(metadata.users))throw failure();
 const accounts=metadata.users.filter(u=>String(u?.id)===stage.userId||name(u?.username)===name(stage.username));
 if(accounts.length!==1||String(accounts[0].id)!==stage.userId||name(accounts[0].username)!==name(stage.username)||!manager(accounts[0]))throw failure();
 const snapshotUrl=localUrl(stage.snapshotUrl,'/__school_bootstrap724',stage,true),blobUrl=localUrl(stage.blobUrl,'/__school_bootstrap_blob724',stage,false);
 const signatureUrl=stage.signatureUrl===undefined?'':localUrl(stage.signatureUrl,'/__school_bootstrap_signatures724',stage,false);
 const records725=stage.records725===true,pageUrl=records725?localUrl(stage.pageUrl,'/__school_bootstrap_page725',stage,false):'';
 return Object.freeze({...stage,snapshotUrl,blobUrl,signatureUrl,records725,pageUrl,account:accounts[0]});
}
function complete(result,checked,stage){
 const {pagedBootstrap,nativeBootstrap724,...header}=result,out={...header,pagedBootstrapComplete:true,nativeBootstrapComplete724:checked?.nativeBootstrapComplete724};
 const final=selection(out,{schoolId:stage.schoolId,username:stage.username,installationId:stage.installationId});
 if(!final||final.token!==stage.token||final.generation!==stage.generation||final.revision!==stage.revision||final.userId!==stage.userId)throw failure();
 return out;
}
function authorized(result){try{return !!selection(result);}catch{return false;}}
function cancel(stage){if(!stage||!token(stage.token)||!generation(stage.generation))return;try{w.schoolAppNavigate?.('schoolapp://bootstrap-cancel724?token='+stage.token+'&generation='+encodeURIComponent(stage.generation));}catch{/* A cancelled or expired native stage cannot mount. */}}
function signatureFormat(value){if(typeof value!=='string'||!/^\d{1,10}:\d{1,10}:\d{1,10}$/.test(value))return false;const parts=value.split(':').map(Number);return parts.every(Number.isSafeInteger)&&parts[1]<=4294967295&&parts[2]<=4294967295;}
// Only fixed local phases and bounded status numbers cross the worker boundary.
// Never display a worker exception, URL, capability, path, or school value.
function signatureFailure724(reply){
 const phases={
  snapshot:['SNAPSHOT','تعذرت قراءة النسخة المنزلة من مساحة التنزيل المحلية.',['read','status','empty','size']],
  parse:['PARSE','تعذر تحليل بيانات النسخة المنزلة.',['failed']],
  identity:['IDENTITY','تعذر التحقق من هوية النسخة المنزلة.',['failed','mismatch']],
  account:['ACCOUNT','تعذر التحقق من حساب الإدارة في النسخة المنزلة.',['failed','mismatch','read','status']],
  hydrate:['HYDRATE','تعذر تجهيز مراجع مرفقات النسخة المنزلة.',['failed']],
  summary:['SUMMARY','تعذر التحقق من ملخصات المرفقات المحلية.',['failed','read','status']],
  signature:['SIGNATURE','تعذر إكمال توقيع النسخة المنزلة.',['failed','read','status']],
  worker:['WORKER','تعذر إكمال التحقق من النسخة المنزلة.',['failed']]
 };
 const phase=typeof reply?.phase724==='string'&&own(phases,reply.phase724)?reply.phase724:'worker',entry=phases[phase];
 const reason=typeof reply?.reason724==='string'&&entry[2].includes(reply.reason724)?reply.reason724:entry[2][0];
 const status=(reason==='status'||reason==='read')&&Number.isInteger(reply?.status724)&&(reply.status724===0||reply.status724>=100&&reply.status724<=599)?reply.status724:null;
 const diagnostic='FD724-'+entry[0]+'-'+reason.toUpperCase()+(status===null?'':String(status));
 return Object.assign(failure(entry[1]+' لم تُفتح المدرسة. رمز التشخيص: '+diagnostic),{
  code:reply?.code==='LOCAL_MEDIA_UNAVAILABLE723'?'LOCAL_MEDIA_UNAVAILABLE723':'NATIVE_BOOTSTRAP_SIGNATURE724',
  diagnostic724:diagnostic,phase724:phase,reason724:reason,...(status===null?{}:{status724:status})
 });
}
// This function becomes code only from this packaged source. The remote server
// supplies JSON data; it never supplies a worker, a script, or an arbitrary URL.
function stageSignatureWorker724(){
 const scope=globalThis;
 scope.onmessage=async event=>{
  let phase724='snapshot',reason724='read',transport724=null;
  const status724=request=>{try{const value=request.status;return Number.isInteger(value)&&(value===0||value>=100&&value<=599)?value:0;}catch{return 0;}};
  try{
   const stage=event.data.stage;let last=0,reads=0;
   const send=scope.XMLHttpRequest.prototype.send;
   scope.XMLHttpRequest.prototype.send=function(...args){transport724=null;let failed=false;try{return send.apply(this,args);}catch(error){failed=true;transport724={phase724,reason724:'read',status724:status724(this)};throw error;}finally{if(!failed&&status724(this)!==200)transport724={phase724,reason724:'status',status724:status724(this)};reads++;const now=Date.now();if(now-last>=400){last=now;scope.postMessage({progress724:true,reads});}}};
   scope.postMessage({progress724:true,reads:0});
   const request=new scope.XMLHttpRequest();request.open('GET',stage.snapshotUrl,false);request.send();
   if(request.status!==200||typeof request.responseText!=='string'||!request.responseText.length||request.responseText.length>32*1024*1024){reason724=request.status!==200?'status':typeof request.responseText!=='string'||!request.responseText.length?'empty':'size';throw Error('Stage snapshot unavailable.');}
   phase724='parse';reason724='failed';transport724=null;
   const database=JSON.parse(request.responseText);
   phase724='identity';
   if(!database||typeof database!=='object'||Array.isArray(database)||database.settings?.schoolCode!==stage.schoolId||database.settings?.demoOffline===true||database.v12?.scopedBootstrap===true||['_localSync302','_localSyncV2','_localSyncAck317','_localDeviceCommands326'].some(key=>Object.hasOwn(database,key))){reason724='mismatch';throw Error('Invalid stage snapshot.');}
   phase724='hydrate';
   scope.SchoolLazyMedia723.configure({enabled:true,generation:stage.generation,url:stage.blobUrl,signatureUrl:stage.signatureUrl||'',records725:stage.records725===true,canonical:stage.canonical725===true,pageUrl:stage.pageUrl||''});scope.SchoolLazyMedia723.hydrate(database);
   // SQLite can stage users as a page descriptor even when the download is complete.
   // Read the authenticated account through the same staged view used for signing.
   phase724='account';
   let matches=0;
   if(Array.isArray(database.users)){
    for(const user of database.users){
     const sameId=String(user?.id)===stage.userId;
     const sameName=String(user?.username||'').trim().toLowerCase()===stage.username;
     if(!sameId&&!sameName)continue;
     if(!sameId||!sameName||++matches>1){reason724='mismatch';throw Error('Ambiguous stage account.');}
    }
   }
   if(matches!==1){reason724='mismatch';throw Error('Stage account missing.');}
   phase724='summary';
   await scope.SchoolLazyMedia723.preloadTextProofs724(progress=>scope.postMessage({progress724:true,reads:progress.count,summary724:true}));
   phase724='signature';transport724=null;
   const proof=scope.SchoolSignatureWorker367(database);scope.postMessage({signature724:proof.hash});
  }catch(error){const detail=transport724?.phase724===phase724?transport724:{phase724,reason724};scope.postMessage({failed724:true,code:error?.code==='LOCAL_MEDIA_UNAVAILABLE723'?'LOCAL_MEDIA_UNAVAILABLE723':'NATIVE_BOOTSTRAP_SIGNATURE724',...detail});}
 };
}
let active=null;
function verificationProgress724(bytes){
 if(!w.document?.dispatchEvent||typeof w.CustomEvent!=='function')return;
 const message='جارٍ التحقق من ملفات المدرسة المنزلة'+(bytes>0?': '+Math.floor(bytes/1048576)+' ميجابايت.':'…');
 w.document.dispatchEvent(new w.CustomEvent('school-sync-progress',{detail:message}));
 w.document.dispatchEvent(new w.CustomEvent('school-sync-state',{detail:{message,phase:'verifying-download',bootstrap724:true,bytes}}));
}
function nativeProgress(stageToken,bytes){
 const owner=active;
 if(!owner||stageToken!==owner.token||!Number.isSafeInteger(bytes)||bytes<0||bytes<=owner.nativeBytes||typeof owner.nativeProgress!=='function')return false;
 return owner.nativeProgress(bytes);
}
async function signature(stage,stillCurrent){
 if(active)throw failure('جارٍ التحقق من تنزيل مدرسة أخرى.');
 if(!enabled()||typeof w.Worker!=='function'||typeof w.Blob!=='function'||typeof w.URL?.createObjectURL!=='function'||typeof w.__schoolBackgroundWorkerSource349!=='string'||typeof w.__schoolBackgroundSignatureSource367!=='string')throw failure('عامل التحقق المحلي غير متاح؛ أعد فتح التطبيق دون مسح البيانات.');
 stillCurrent?.();const owner={token:stage.token,nativeBytes:-1};active=owner;
 let worker,url,timer,watch;
 try{
  url=w.URL.createObjectURL(new w.Blob([w.__schoolBackgroundWorkerSource349,'\n',w.__schoolBackgroundSignatureSource367,'\n(',stageSignatureWorker724.toString(),')();'],{type:'text/javascript'}));
  worker=new w.Worker(url);w.URL.revokeObjectURL(url);url=null;
  return await new Promise((resolve,reject)=>{
   const current=()=>{try{if(active!==owner)throw failure();stillCurrent?.();return true;}catch(error){reject(error);return false;}};
   const renew=()=>{clearTimeout(timer);timer=setTimeout(()=>reject(Object.assign(Error('توقف التحقق من ملفات المدرسة المنزلة؛ بقيت المساحة السابقة محفوظة.'),{code:'NATIVE_BOOTSTRAP_SIGNATURE_TIMEOUT724'})),120000);};
   owner.nativeProgress=bytes=>{if(!current())return false;owner.nativeBytes=bytes;renew();verificationProgress724(bytes);return true;};
   worker.onmessage=event=>{if(!current())return;const reply=event.data;if(reply?.progress724===true){renew();return;}if(reply?.failed724===true){reject(signatureFailure724(reply));return;}if(!signatureFormat(reply?.signature724)){reject(failure());return;}resolve(reply.signature724);};
   worker.onerror=()=>reject(failure('توقف عامل التحقق من تنزيل المدرسة؛ لم تُستبدل بيانات الجهاز.'));
   renew();verificationProgress724(0);watch=setInterval(current,250);worker.postMessage({stage:{token:stage.token,generation:stage.generation,schoolId:stage.schoolId,username:name(stage.username),userId:stage.userId,snapshotUrl:stage.snapshotUrl,blobUrl:stage.blobUrl,signatureUrl:stage.signatureUrl||'',records725:stage.records725===true,canonical725:stage.canonical725===true,pageUrl:stage.pageUrl||''}});
  });
 }finally{clearTimeout(timer);clearInterval(watch);worker?.terminate();if(url)w.URL.revokeObjectURL(url);if(active===owner)active=null;}
}
return{enabled,manifest,page,complete,selection,authorized,signature,cancel,signatureFormat,nativeProgress};
});
