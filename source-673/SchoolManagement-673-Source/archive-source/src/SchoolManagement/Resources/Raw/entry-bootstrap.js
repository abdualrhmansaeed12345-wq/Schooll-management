/* Separate namespaces and separate native files; existing browser keys are never deleted. */
(function(w){'use strict';
const DB='school.management.full.v1',LOCK='school.workspace.official-locked.v1';const P=Storage.prototype,original={get:P.getItem,set:P.setItem,remove:P.removeItem,key:P.key,clear:P.clear};
const read=k=>{try{return original.get.call(localStorage,k);}catch(_){return null;}};
function officialData(v){try{const x=typeof v==='string'?JSON.parse(v):v;if(!x||x.settings?.demoOffline)return false;return x.settings?.workspaceOfficialAuthenticated===true||!!(x.settings?.offlineAccount?.username&&x.settings?.offlineAccount?.schoolId)||!!(x.v12?.tenant?.registered&&x.v12?.tenant?.schoolId);}catch(_){return false;}}
let locked=w.__workspaceOfficialLocked===true||read(LOCK)==='1'||officialData(read('school.official234.'+DB));
const native=w.__schoolNativeHost===true,params=new URLSearchParams(location.search),demo=!locked&&(native?w.__workspaceDemo===true:params.get('workspace')==='demo');
const accountKey495=native?String(w.__workspaceAccountKey495||''):'';if(accountKey495&&!/^school-account495-SCH-[A-Z2-9]{6,24}-[a-f0-9]{64}$/.test(accountKey495))throw Error('هوية مساحة الحساب غير صالحة.');
const prefix=demo?'school.demo234.':accountKey495?accountKey495+'.':(String(w.__workspaceSchool||params.get('school')||'').trim()?'school.official289.'+String(w.__workspaceSchool||params.get('school')).toUpperCase()+'.':'school.official234.');
const selectedSchool=String(native?w.__workspaceSchool||'':params.get('school')||'').toUpperCase();if(selectedSchool&&!/^SCH-[A-Z2-9]{6,24}$/.test(selectedSchool))throw Error('رمز المدرسة غير صالح.');
const role=native?String(w.__workspaceRole||''):params.get('role')||'';w.__workspaceDemo=demo;w.__workspaceOfficialLocked=locked;
P.getItem=function(k){return original.get.call(this,this===localStorage?prefix+String(k):k);};
P.setItem=function(k,v){return original.set.call(this,this===localStorage?prefix+String(k):k,v);};
P.removeItem=function(k){return original.remove.call(this,this===localStorage?prefix+String(k):k);};
P.clear=function(){if(this!==localStorage)return original.clear.call(this);const keys=[];for(let i=0;i<this.length;i++){const k=original.key.call(this,i);if(k?.startsWith(prefix))keys.push(k);}for(const k of keys)original.remove.call(this,k);};
if(demo){
 let data=null;const initial401=document.getElementById('school-startup-data401');try{const b=w.__v139NativeDatabaseB64||w.__v138NativeDatabaseB64;if(initial401)data=JSON.parse(initial401.textContent);else if(b)data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0))));}catch(_){}
 if(!data?.settings?.demoOffline){try{data=JSON.parse(localStorage.getItem(DB)||'null');}catch(_){}}
 if(!data?.settings?.demoOffline||data.settings.publicDemoSchema!==2332)data=w.SchoolDemoSeed();
 if (!data.settings.demoCalendar742Reviewed) {
   // Repair only the exact built-in sample rows. Never recreate a user's removed or edited assignment.
   const seedLesson = data.timetable?.find(row => row.id === 1 && row.staffId === 301 && row.classId === 401 && row.subjectId === 501 && row.yearId === 601 && row.period === 1 && row.time === '08:00');
   if (seedLesson && !seedLesson.start && !seedLesson.end) Object.assign(seedLesson,{start:'08:00',end:'08:40'});
   const samples = [[2,401,502,304,'معلم العربية التجريبي'],[3,401,503,305,'معلم العلوم التجريبي'],[4,401,504,306,'معلم التربية الإسلامية التجريبي'],[5,402,501,307,'معلم الرياضيات التجريبي']];
   for (const [id,classId,subjectId,staffId,name] of samples) {
     const sample = data.classSubjects?.find(row => row.id===id && row.classId===classId && row.subjectId===subjectId && row.staffId===staffId);
     if (!sample || sample.weeklyPeriods != null) continue;
     sample.weeklyPeriods = 4;
     if (Array.isArray(data.staff) && !data.staff.some(member=>String(member.id)===String(staffId)))
       data.staff.push({id:staffId,name,fullName:name,type:'معلم',active:true});
   }
   const cash = data.financialAccounts?.find(row=>row.id==='DEMO-CASH' && row.type==='cash' && row.name==='الصندوق التجريبي');
   if (cash && !cash.glAccountId) cash.glAccountId='1101-CASH';
   data.settings.demoCalendar742Reviewed=true;
 }
 data.settings.syncUrl='';data.settings.syncApiUrl='';data.settings.syncV6={endpoint:'',schoolId:'DEMO-LOCAL',token:''};data.settings.syncToken='';data.settings.syncEnabled=false;data.settings.autoSync=false;data.v12.tenant={endpoint:'',schoolId:'DEMO-LOCAL',registered:false};
 const text=JSON.stringify(data);localStorage.setItem(DB,text);if(initial401)initial401.textContent=text;else{const bytes=new TextEncoder().encode(text);let bin='';for(const b of bytes)bin+=String.fromCharCode(b);w.__v139NativeDatabaseB64=btoa(bin);w.__v138NativeDatabaseB64=w.__v139NativeDatabaseB64;}
 const denied=()=>Object.assign(Error('هذه بيانات تجريبية على الجهاز فقط؛ لم يتم إرسالها أو مزامنتها.'),{code:'DEMO_ISOLATED'});
 w.fetch=()=>Promise.reject(denied());if(w.XMLHttpRequest)w.XMLHttpRequest.prototype.send=function(){throw denied();};if(w.WebSocket)w.WebSocket=function(){throw denied();};if(w.EventSource)w.EventSource=function(){throw denied();};try{Object.defineProperty(navigator,'sendBeacon',{value:()=>false});}catch(_){}
}
w.SchoolEntryIsolation=Object.freeze({demo,role,native,school:selectedSchool,profiles:()=>{try{return JSON.parse(read('school.profiles289')||'[]')}catch(_){return[]}},rememberSchool:(schoolId,name,role)=>{if(!/^SCH-[A-Z2-9]{6,24}$/.test(String(schoolId)))return;let list=[];try{list=JSON.parse(read('school.profiles289')||'[]')}catch(_){}list=list.filter(x=>x.schoolId!==schoolId);list.push({schoolId,name:String(name||schoolId).slice(0,160),role:String(role||'')});original.set.call(localStorage,'school.profiles289',JSON.stringify(list));},locked:()=>locked,officialData,lock:function(){if(demo)throw Error('لا يمكن للتجربة اعتماد حساب رسمي.');original.set.call(localStorage,LOCK,'1');locked=true;w.__workspaceOfficialLocked=true;},demoKey:'school.demo234.'+DB});
if(w.__workspaceParentCredentials290&&!demo)document.documentElement.classList.add('entry-account-handoff526');
document.documentElement.classList.add(demo?'entry-demo':'entry-official');if(locked)document.documentElement.classList.add('entry-school-locked');
})(window);
