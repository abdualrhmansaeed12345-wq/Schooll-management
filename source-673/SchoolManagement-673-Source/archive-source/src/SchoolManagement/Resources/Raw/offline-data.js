(function(w){
'use strict';
let waiters=[];
const previous=w.v138NativeDbSaveComplete;
const scope658=()=>({document:w.__schoolUiGeneration313,db:w.db,school:String(w.db?.settings?.schoolCode||w.db?.v12?.tenant?.schoolId||''),demo:!!w.db?.settings?.demoOffline});
const sameScope658=scope=>{const next=scope658();return scope.document===next.document&&scope.db===next.db&&scope.school===next.school&&scope.demo===next.demo;};
const changed658=()=>Error('تغيرت مساحة العمل أثناء انتظار تأكيد الحفظ المحلي؛ أعد المحاولة من المساحة الصحيحة.');
function settle658(item,error){waiters=waiters.filter(x=>x!==item);clearTimeout(item.timer);if(error)item.reject(error);else item.resolve();}
function settleNativeAck(seq,ok,error,generation){
 const currentGeneration=Number(w.__schoolNativeSaveGeneration||0);
 for(const item of [...waiters]){
  if(!sameScope658(item.scope)){settle658(item,changed658());continue;}
  if(w.__schoolNativeSaveAck?.current===false)continue;
  // The packaged bridge marks current ACKs; also reject an explicitly
  // stale generation independently. Newer coalesced saves remain valid
  // within the same workspace, including the synchronous flush path.
  if(generation!=null&&(Number(generation)!==currentGeneration||Number(generation)<item.generation))continue;
  if(String(seq)!=='flush'&&!(Number(seq)>=item.seq))continue;
  settle658(item,ok?null:Error(error||'تعذر حفظ بيانات الحساب داخل التطبيق.'));
 }
}
w.v138NativeDbSaveComplete=function(seq,ok,error,generation,...details){
 const priorAck=w.__schoolNativeSaveAck;
 try{previous?.(seq,ok,error,generation,...details);}
 catch(failure){
  // The native bridge records the ACK before notifying UI listeners. A
  // listener error must not strand a waiter or reuse an earlier receipt.
  const ack=w.__schoolNativeSaveAck;
  if(ack&&ack!==priorAck&&ack.current===true&&String(ack.seq)===String(seq)&&
     ack.ok===ok&&Number(ack.generation)===Number(w.__schoolNativeSaveGeneration)&&
     w.__schoolNativeSavePending===false){
   settleNativeAck(seq,ok,error,generation??ack.generation);
  }
  throw failure;
 }
 settleNativeAck(seq,ok,error,generation);
};
function installationId(){const native=String(w.__schoolNativeInstallationId||'').trim();if(native)return native;let id=String(w.localStorage.getItem('school.v1393.installation.id')||'').trim();if(!id){const bytes=new Uint8Array(24);w.crypto.getRandomValues(bytes);id='APP-'+Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');w.localStorage.setItem('school.v1393.installation.id',id);}return id;}
function binding(config,user){const next={username:String(user.username||'').trim().toLowerCase(),userId:user.id,schoolId:config.schoolId,endpoint:config.endpoint,installationId:installationId(),downloadedAt:new Date().toISOString()},credential=w.SchoolOfficeSync?.retainCredential495?.(w.db?.settings?.offlineAccount,next,user);if(credential)next.credential495=credential;return next;}
function bound(config,username,installation){const b=w.db?.settings?.offlineAccount;return !!b&&b.username===String(username).trim().toLowerCase()&&b.installationId===installation&&b.schoolId===config.schoolId&&b.endpoint===config.endpoint;}
async function downloaded(config,user){const db=w.db;db.settings=db.settings||{};db.settings.offlineAccount=binding(config,user);
 if(!w.__schoolNativeHost){w.localStorage.setItem('school.management.full.v1',JSON.stringify(db));return;}
 const saved=typeof w.v139NativeSaveDatabase403==='function'?w.v139NativeSaveDatabase403(db):w.v139NativeSaveJson(JSON.stringify(db));
 if(saved===false)throw Error('تعذر إرسال قاعدة الحساب إلى خدمة الحفظ على الجهاز.');
 await committed();
}
async function committed(){
 if(!w.__schoolNativeHost)return;
 if(w.__schoolNativeSaveFailed)throw Error('تعذر الحفظ المحلي؛ أعد حفظ العملية قبل المزامنة.');
 if(!w.__schoolNativeSavePending)return;
 await new Promise((resolve,reject)=>{
  const clock=()=>typeof performance!=='undefined'&&performance.now?performance.now():Date.now();
  const generation=Number(w.__schoolNativeSaveGeneration||0),seq=Number(w.__schoolNativeSaveSeq||0)+(w.__schoolNativeSaveDispatchedGeneration===generation?0:1),started=clock(),item={resolve,reject,seq,generation,scope:scope658()};
  const expired=()=>{
   if(!sameScope658(item.scope)){settle658(item,changed658());return;}
   const currentGeneration=Number(w.__schoolNativeSaveGeneration||0),currentSeq=Number(w.__schoolNativeSaveSeq||0);
   const progress=w.__schoolNativeSaveProgress,now=clock(),age=progress?(progress.elapsedAt==null?Date.now()-progress.at:now-progress.elapsedAt):Infinity,active=progress&&progress.generation===currentGeneration&&progress.seq>=1&&progress.seq===currentSeq&&age>=0&&age<30000;
   const preparing=w.__schoolNativeSavePreparing369,preparationAge=preparing?now-preparing.startedAt:Infinity,preparation=preparing&&preparing.generation===Number(w.__schoolNativeSaveGeneration||0)&&preparationAge>=0&&preparationAge<120000;
   // The bounded worker prepares/compresses before native chunks exist. Its
   // active generation may finish after 30 seconds; only the disk ACK resolves.
   const staged=w.SchoolBackgroundSync349?.saveProgress601?.(),stageAge=staged?Date.now()-staged.at:Infinity,stageActive=staged&&staged.generation===currentGeneration&&stageAge>=0&&stageAge<120000;
   if(now-started<300000&&(active||preparation||stageActive)){item.timer=setTimeout(expired,Math.min(30000,300000-(now-started)));return;}
   if(generation===currentGeneration&&!item.retryRequested){
    // Multiple callers can wait for one native write. Share the retry across
    // existing waiters, while a later explicit save can still retry.
    for(const peer of waiters){
     if(peer.generation===generation&&sameScope658(peer.scope))peer.retryRequested=true;
    }
    try{w.v139RetryNativeSave?.(generation,item.seq);}catch(_){/* A failed retry must not strand the original waiter. */}
   }
   settle658(item,Object.assign(Error('لم يصل تأكيد الحفظ المحلي. تبقى العملية على الجهاز.'),{code:'LOCAL_SAVE_TIMEOUT'}));
  };
  item.timer=setTimeout(expired,30000);waiters.push(item);
  try{if(w.v139FlushNativeSave(true)===false)throw Error('لا توجد نسخة محلية جاهزة للحفظ.');}
  catch(e){settle658(item,e);}
 });
}
w.SchoolOfflineData={bound,downloaded,installationId,committed};
})(window);
