/* A task switch is not logout. Credentials are supplied only by native SecureStorage. */
(function(w,d){
'use strict';if(w.SchoolSession250)return;
let restoring=false,explicit=false,sequence=0,recoverySent=false,installAttempts=0;
const key='school.session.view250';
function identity(){const u=w.currentUser,s=w.db?.settings||{};return u?{user:String(u.id),username:String(u.username||''),school:String(s.schoolCode||''),demo:!!w.SchoolEntryIsolation?.demo}:null;}
function capture(){const id=identity();if(!id||explicit||w.SchoolWorkspaceEntry?.isLeaving())return;const view={...id,route:w.SchoolDesign?.currentRoute?.()||'dashboard',portal:w.SchoolPortalTabs?.view250?.()||null,x:w.scrollX,y:w.scrollY,at:Date.now()};try{localStorage.setItem(key,JSON.stringify(view));}catch{}}
function clear(){explicit=true;sequence++;try{localStorage.removeItem(key);}catch{}w.__schoolNativeSession=null;}
function loginFallback(stillCurrent){
 if(typeof stillCurrent==='function'&&!stillCurrent())return;
 // Authentication can finish before the native workspace commit callback.
 // A recovery deadline must never reload an already authenticated session.
 if(w.currentUser){w.__schoolNativeSession=null;return;}
 w.__schoolNativeSession=null;
 const message='تعذر استعادة الجلسة. يجري فتح شاشة الدخول مع الحفاظ على بيانات المدرسة والعمليات المحفوظة.';
 const node=d.getElementById('spLoginError');if(node)node.textContent=message;
 if(!recoverySent&&w.__schoolNativeHost&&typeof w.schoolAppNavigate==='function'){recoverySent=true;w.schoolAppNavigate('schoolapp://session-recover-login');}
}
async function restore(){
 if(restoring||explicit||recoverySent||!w.__schoolNativeHost||!w.__schoolNativeSession||w.currentUser||w.SchoolLogin?.isBusy?.()===true||w.SchoolEntryIsolation?.demo||!w.SchoolEntryIsolation?.locked())return false;
 const saved=w.__schoolNativeSession,data=w.db,u=data?.users?.find(x=>String(x.id)===String(saved.userId)&&String(x.username||'')===saved.username&&x.active!==false&&!x.deletedAt);
 if(!u||String(data.settings?.schoolCode||'')!==String(saved.schoolId||'')||!saved.password){w.__schoolNativeSession=null;return false;}
 restoring=true;const attempt=++sequence,epoch=w.__workspaceEpoch,generation=w.__schoolUiGeneration313;
 // A failed or delayed restore belongs only to the native workspace that
 // requested it. It must not recover a newer login or move another user's view.
 const stillCurrent=()=>!explicit&&attempt===sequence&&w.__workspaceEpoch===epoch&&w.__schoolUiGeneration313===generation&&w.__schoolNativeSession===saved&&String(w.db?.settings?.schoolCode||'')===String(saved.schoolId||'');
 let view=null,timer;try{view=JSON.parse(localStorage.getItem(key)||'null');}catch{}
 try{
  const deadline={},timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(deadline),20000);});
  const result=await Promise.race([Promise.resolve(w.SchoolLogin.login(saved.username,saved.password)),timeout]);
  if(!stillCurrent())return false;
  if(result===deadline||!result||!w.currentUser){loginFallback(stillCurrent);return false;}
  if(String(w.currentUser.id)!==String(saved.userId)||String(w.currentUser.username||'')!==String(saved.username||'')||String(w.db?.settings?.schoolCode||'')!==String(saved.schoolId||''))return false;
  const restoredDb=w.db,restoredUser=w.currentUser;
  const currentView=()=>!explicit&&attempt===sequence&&w.db===restoredDb&&w.currentUser===restoredUser&&w.__workspaceEpoch===epoch&&w.__schoolUiGeneration313===generation&&String(w.db?.settings?.schoolCode||'')===String(saved.schoolId||'');
  w.__schoolNativeSession=null;
  if(view&&view.user===String(w.currentUser.id)&&view.school===String(w.db.settings?.schoolCode||'')){
   setTimeout(()=>{if(!currentView())return;if(w.SchoolPortalCore?.isPortal?.(w.currentUser)){if(view.portal)w.SchoolPortalTabs?.restoreView250?.(view.portal);}else if(view.route&&w.SchoolNavigation?.catalog?.().some(x=>x.route===view.route))w.go?.(view.route);setTimeout(()=>{if(currentView())w.scrollTo(view.x||0,view.y||0);},180);},850);
  }
  return true;
 }catch{loginFallback(stillCurrent);return false;}
 finally{clearTimeout(timer);restoring=false;}
}
function install(){
 if(!w.SchoolLogin){if(++installAttempts<100)setTimeout(install,200);else if(w.__schoolNativeSession)loginFallback();return;}
 d.addEventListener('visibilitychange',()=>{if(d.hidden)capture();});w.addEventListener('pagehide',capture,{passive:true});
 d.addEventListener('school:session',()=>{if(w.currentUser)explicit=false;});
 d.addEventListener('click',e=>{if(e.target.closest('[data-sn-logout],[data-sn-relogin],[data-sp=logout],[data-v30-session],[data-admin-account-exit]'))clear();},true);
 setTimeout(restore,250);
}
w.SchoolSession250={capture,clear,restore};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);

