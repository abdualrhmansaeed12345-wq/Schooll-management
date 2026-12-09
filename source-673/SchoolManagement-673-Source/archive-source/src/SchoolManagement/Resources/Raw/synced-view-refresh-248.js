/* Apply verified server changes to visible read-only lists; never refresh an open editor. */
(function(w,d){'use strict';let pending=false,timer=0;
function editing(){if(d.hidden||!w.currentUser)return true;if(d.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return true;return [...d.querySelectorAll('.sw-dialog,.v56-modal,.tdp-modal,.repair-modal,.modal-mask,.sm292-dialog,dialog[open],[role=dialog]')].some(el=>el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden');}
const views = [
 ()=>w.schoolGradeRefresh372?.(),
 ()=>w.SchoolStudentManagement292?.refreshSyncedList?.(),
 ()=>w.SchoolNotificationAdmin255?.refreshSyncedList?.(),
 ()=>w.SchoolWorkspace?.refreshSyncedLists?.(),
 ()=>w.SchoolErp?.refreshSyncedList?.(),
 ()=>w.SchoolFinanceCenterV54?.refreshSyncedList?.(),
 ()=>w.SchoolDashboardDataRefresh?.()
];
let cursor=0, changed=false, again=false, idle=0, owner639=null, route639=null;
const context639=()=>({actor:w.currentUser,epoch:w.__workspaceEpoch,school:String(w.db?.settings?.schoolCode||w.db?.v12?.tenant?.schoolId||'')});
const same639=(a,b)=>!!a&&a.actor===b.actor&&a.epoch===b.epoch&&a.school===b.school;
const currentRoute639=()=>w.SchoolDesign?.currentRoute?.()||'';
function reset639(){cancelScheduled();cursor=0;changed=false;again=false;pending=false;owner639=null;route639=null;}
function cancelScheduled(){
 clearTimeout(timer);timer=0;
 if(idle){w.cancelIdleCallback(idle);idle=0;}
}
function nextSlice(){
 if(typeof w.requestIdleCallback==='function' && typeof w.cancelIdleCallback==='function'){
  idle=w.requestIdleCallback(()=>{idle=0;run(true);},{timeout:250});
 }else timer=setTimeout(()=>run(true),0);
}
function run(sliced){
 cancelScheduled();
 if(!pending)return;
 if(!same639(owner639,context639())){reset639();return;}
 if(editing())return;
 // Give navigation and scrolling priority over background list decoration.
 // The sync transport and durable local writes are not delayed by this gate.
 if(sliced&&w.SchoolInputActivity302?.busy?.()){queue(650);return;}
 const route=currentRoute639();if(route!==route639){cursor=0;changed=false;again=false;route639=route;}
 const x=w.scrollX,y=w.scrollY;
 try{
  do {
   const updated=views[cursor++]();
   if(updated){changed=true;w.scrollTo(x,y);}
   if(sliced && cursor<views.length){nextSlice();return;}
  } while(cursor<views.length);
  if(changed){w.SchoolMoneyUI?.refresh();w.SchoolTouchLayout?.refresh();w.scrollTo(x,y);}
  cursor=0;changed=false;pending=again;again=false;
  if(pending)queue();
 }catch(error){cursor=0;changed=false;pending=true;w.console?.error?.('Unable to refresh the saved local view',error);}
}
function refresh(){run(false);}
function queue(delay=180){if(timer||idle)return;timer=setTimeout(()=>{timer=0;nextSlice();},delay);}
function invalidate(event){if(event?.detail?.businessChanged===false)return;const next=context639();if(!same639(owner639,next)){reset639();owner639=next;route639=currentRoute639();}if(cursor)again=true;pending=true;queue();}
d.addEventListener('school-sync-applied',invalidate);d.addEventListener('school-data-saved',invalidate);d.addEventListener('focusout',()=>{if(pending)queue();});d.addEventListener('click',()=>{if(pending)queue();});d.addEventListener('visibilitychange',()=>{if(pending&&!d.hidden)queue();});
w.SchoolSyncedViewRefresh={refresh,pending:()=>pending};
})(window,document);
