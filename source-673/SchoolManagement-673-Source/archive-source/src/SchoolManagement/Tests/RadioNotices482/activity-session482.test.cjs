'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{activity,clone}=require('./harness.cjs');
for(const kind of ['segment','radio','assembly'])test(kind+' succeeds after its own native generation changes',async()=>{
 const e=activity({participants:kind==='radio'}),form=e.open(kind);await form.commit();
 assert.equal(e.saves.length,1);assert.equal(e.commitCount,1);assert.equal(e.c.__schoolNativeSaveGeneration,1);assert.equal(e.c.__schoolNativeSavePending,false);
 const records=kind==='segment'?e.data.radioSegments.slice(1):kind==='radio'?e.data.radioPrograms:e.data.v12.morningAssembly;
 assert.equal(records.length,1);if(kind==='radio'){assert.equal(e.data.v12.notifications.length,1);assert.equal(e.data.v12.notifications[0].public,false);assert.deepEqual([...e.data.v12.notifications[0].recipients].sort(),['P1','U1']);}
});
test('unrelated native background save keeps the current form usable',async()=>{
 const e=activity(),form=e.open();e.c.v139NativeSaveDatabase403(e.data);await e.c.SchoolOfflineData.committed();await form.commit();assert.equal(e.c.__schoolNativeSaveGeneration,2);assert.equal(e.data.radioSegments.length,2);
});
for(const kind of ['segment','radio','assembly'])test(kind+' waits for the disk ACK before completing',async()=>{
 const e=activity({participants:kind==='radio'}),form=e.open(kind);let finish,finished=false;e.c.SchoolOfflineData.committed=()=>new Promise(resolve=>{finish=resolve;});
 const pending=form.commit().then(()=>{finished=true;});await Promise.resolve();assert.equal(finished,false);assert.equal(e.saves.length,1);assert.equal(e.c.__schoolNativeSavePending,true);
 finish(true);await pending;assert.equal(finished,true);
});
for(const kind of ['segment','radio','assembly'])test(kind+' keeps record and notice IDs on retry after a failed ACK',async()=>{
 const e=activity({failCommit:true,participants:kind==='radio'}),form=e.open(kind);await assert.rejects(form.commit(),/Synthetic disk failure/);
 const original=clone({segments:e.data.radioSegments.map(x=>x.id),programs:e.data.radioPrograms.map(x=>x.id),assemblies:e.data.v12.morningAssembly.map(x=>x.id),notices:e.data.v12.notifications.map(x=>x.id)});
 e.options.failCommit=false;await form.commit();assert.deepEqual(clone({segments:e.data.radioSegments.map(x=>x.id),programs:e.data.radioPrograms.map(x=>x.id),assemblies:e.data.v12.morningAssembly.map(x=>x.id),notices:e.data.v12.notifications.map(x=>x.id)}),original);assert.equal(e.saves.length,2);
});
test('a rejected local save never reports success or awaits a nonexistent ACK',async()=>{
 const e=activity({failSave:true}),form=e.open();await assert.rejects(form.commit(),/تعذر حفظ العملية/);assert.equal(e.commitCount,0);assert.equal(e.saves.length,0);
 e.options.failSave=false;await form.commit();assert.equal(e.data.radioSegments.length,2);
});
for(const [kind,mutate]of [
 ['year',e=>{e.data.settings.academicYearId='Y2';}],
 ['school',e=>{e.data.settings.schoolCode='OTHER482';}],
 ['user',e=>{e.c.currentUser={...e.c.currentUser,id:'OTHER482'};}],
 ['workspace epoch',e=>{e.c.__workspaceEpoch='OTHER-EPOCH482';}],
 ['database',e=>{e.c.db=clone(e.data);}]
]){
 test(kind+' change before submission rejects without a business mutation',async()=>{
  const e=activity(),form=e.open();mutate(e);const before=JSON.stringify(e.data);await assert.rejects(form.commit(),/تغيرت جلسة/);assert.equal(JSON.stringify(e.data),before);assert.equal(e.saves.length,0);
 });
 test(kind+' change during disk persistence never completes the old form',async()=>{
  const e=activity(),form=e.open();let finish;e.c.SchoolOfflineData.committed=()=>new Promise(resolve=>{finish=resolve;});const pending=form.commit();await Promise.resolve();mutate(e);finish(true);await assert.rejects(pending,/تغيرت جلسة/);assert.equal(e.saves.length,1);
 });
}
test('closed year still rejects activity writes in the shared domain validator',async()=>{
 const e=activity(),form=e.open('radio');e.data.years[0].closed=true;await assert.rejects(form.commit(),/السنة الحالية المفتوحة/);assert.equal(e.saves.length,0);assert.equal(e.data.radioPrograms.length,0);
});
