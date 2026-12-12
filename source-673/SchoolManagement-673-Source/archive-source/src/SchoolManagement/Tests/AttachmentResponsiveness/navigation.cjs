// Standalone Chromium smoke test. Uses the real picker adapter, compressor,
// journal and coordinator. File picker, disk, worker dispatch and network
// boundaries are simulated. No connection to a school.
'use strict';
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../Resources/Raw');
async function check(browser,desktop){
 const page=await browser.newPage({viewport:desktop?{width:1280,height:800}:{width:360,height:780},hasTouch:!desktop});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://synthetic.invalid/**',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8">
 <button id="one" onclick="tab('students')">Students</button><button id="two" onclick="tab('finance')">Finance</button><output id="current"></output>
 <section id="att597Panel"><input id="att597Type"><input type="file" multiple id="att597Files">
 <button id="pick" data-att292="bulk-pick">Pick</button><button id="att597Run" data-att292="bulk-run">Import</button>
 <div id="att597Status"></div><div id="att292Error"></div><table><tbody id="att597Rows"></tbody></table></section>`}));
 await page.goto('https://synthetic.invalid/');
 for(const name of ['operation-delta250','operation-batch305','sync-ack317','input-activity302','role-permissions292-core','portal-core','student-attachments292-core','attachment-compression326','student-attachments292']){
  await page.addScriptTag({path:path.join(root,name+'.js')});
 }
 await page.evaluate(async desktop=>{
  const schoolId='SCH-TEST',endpoint='https://synthetic.invalid/api/sync';
  const students=Array.from({length:6},(_,i)=>({id:'S'+i,studentNo:'N'+i,name:'Synthetic '+i,guardianId:'P'+i,classId:'C1'}));
  const db={students,guardians:students.map(p=>({id:p.guardianId})),settings:{academicYearId:'Y1',schoolCode:schoolId,attachmentSettings292:{transferPolicy748:'automatic'}},studentAttachments292:[],v12:{operationLedger:[]}};
  const known={database:structuredClone(db),revision:1};
  const state={pushes:0,tabs:[],saves:0,local:0,checkpoints:0};
  Object.assign(window,{db,state,currentUser:{id:'U1',role:'admin',username:'admin',active:true},__schoolUiGeneration313:1,
   __schoolNativeHost:true,__schoolDesktopHost:desktop,SchoolSyncProfileCore:{config:()=>({schoolId,endpoint})},
   saveDb:()=>{state.local++;return true;},SchoolOfflineData:{committed:async()=>true},
   tab:name=>{document.getElementById('current').textContent=name;if(state.pushes&&!state.done)state.tabs.push({name,part:state.pushes});}});
  const canvas=document.createElement('canvas');canvas.width=1250;canvas.height=920;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#24528b';ctx.fillRect(0,0,1250,920);
  ctx.fillStyle='#efcd69';ctx.fillRect(100,100,500,430);
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg'));
  const pdf=new Blob(['%PDF-1.7\n',new Uint8Array(300000),'\n%%EOF'],{type:'application/pdf'});
  let files;
  window.schoolAppNavigate=url=>{
   const u=new URL(url),id=u.searchParams.get('id'),index=Number(u.searchParams.get('index'));
   if(u.hostname==='attachment-bulk-pick597')SchoolStudentFiles.bulkPreview597(id,files.map(({name})=>({name})));
   if(u.hostname==='attachment-bulk-read597'){
    const reader=new FileReader(),file=files[index];
    reader.onload=()=>SchoolStudentFiles.picked({requestId:id,index,name:file.name,size:file.size,mime:file.type,data:reader.result});
    reader.readAsDataURL(file);
   }
  };
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  for(const kind of ['studentPhoto','birthCertificate','guardianId']){
   const image=kind!=='birthCertificate',file=image?jpeg:pdf;
   files=students.map(p=>new File([file],p.studentNo+(image?'.jpg':'.pdf'),{type:file.type}));
   document.getElementById('att597Type').value=kind;
   document.getElementById('pick').click();
   if(desktop){
    const input=document.getElementById('att597Files'),transfer=new DataTransfer();
    files.forEach(f=>transfer.items.add(f));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
   }
   document.getElementById('att597Run').click();
   const start=performance.now();
   while(SchoolStudentFiles.attachmentBatchActive()){if(performance.now()-start>12000)throw Error('busy');await delay(12);}
   const rows=db.studentAttachments292.filter(row=>row.typeId===kind);
   if(rows.length!==6||rows.some(row=>row.ownerId!==(kind==='guardianId'?'P'+row.studentId.slice(1):row.studentId)))
    throw Error(kind+' '+document.getElementById('att597Status').textContent+' '+document.getElementById('att292Error').textContent+' '+document.getElementById('att597Rows').textContent.slice(0,200));
  }
  state.documents=db.studentAttachments292.length;state.audits=db.v12.operationLedger.length;
  const sync=SchoolSyncAck317,d=SchoolDelta250;
  Object.assign(window,{
   SchoolBackgroundSync349:{planningAvailable368:()=>true,diff368:async(a,b)=>d.diff(a,b),apply368:async(a,b)=>d.apply(a,b),
    journal368:i=>sync.createJournal(i.endpoint,i.auth,i.known,i.target),
    windows368:async j=>sync.deliveryWindows(j).map(gs=>gs.map(g=>g.operationIds[0])),predict368:async(a,g,r)=>sync.predictAccepted327(a,g,r)},
   SchoolAutoSync:{saveLocal370:async()=>state.saves++,commitLocal327:async f=>f(),checkpoint316:async server=>{
    if(server.studentAttachments292.length!==18||server.v12.operationLedger.length!==18)throw Error('incomplete checkpoint');
    state.checkpoints++;return {journalCommitted317:true};
   }}
  });
  const parts=[];
  const send=async(_,body)=>{
   if(body.action==='health')return {ok:true,schoolId,syncPayloadFragmentVersion:1};
   if(body.action==='sync_push'){
    state.pushes++;await delay(40);
    for(const op of body.operations){
     const f=op.payload.fragment;if(f.index!==parts.length)throw Error('fragment out of order');parts.push(Uint8Array.from(atob(f.data),c=>c.charCodeAt(0)));
    }
    return {ok:true,schoolId,serverRevision:2,acknowledgedOperationIds:body.operations.map(o=>o.operationId),rejectedOperations:[],
     operations:body.operations.map(o=>({operationId:o.operationId,status:o.payload.commit?'Applied':'Prepared',serverRevision:2}))};
   }
   if(body.action==='sync_pull'){
    const binary=await new Blob(parts).arrayBuffer(),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',binary))].map(v=>v.toString(16).padStart(2,'0')).join('');
    if(hash!==db._localSyncAck317.operations[0].payload.fragment.contentHash)throw Error('bad assembled bytes');
    return {ok:true,schoolId,deltaFrom:1,revision:2,serverRevision:2,changes:JSON.parse(new TextDecoder().decode(binary)),hasMore:false};
   }
   throw Error(body.action);
  };
  window.goNow=()=>{window.finished=sync.request(endpoint,{action:'sync',schoolId,database:db},known,send).then(out=>{state.partial=out.partial;}).catch(e=>state.error=e.stack).finally(()=>state.done=true);};
 },desktop);
 await page.evaluate(()=>window.goNow());
 await page.waitForFunction(()=>state.pushes||state.done);
 for(let i=0;i<8;i++){
  const button=page.locator(i%2?'#one':'#two');
  if(desktop)await button.click();else await button.tap();
  await page.waitForTimeout(20);
 }
 const result=await page.evaluate(async()=>{await finished;return state;});
 await page.close();
 console.log(desktop?'desktop':'mobile',JSON.stringify({result,errors}));
 assert.deepEqual(errors,[]);assert.ok(!result.error);
 assert.equal(result.documents,18);assert.equal(result.audits,18);assert.equal(result.checkpoints,1);
 assert.equal(result.partial,false);assert.equal(result.saves,1);assert.equal(result.tabs.length,8);
 assert.ok(new Set(result.tabs.map(t=>t.part)).size>=3);assert.ok(result.tabs.at(-1).part<result.pushes);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
 try{for(const desktop of [true,false])await check(browser,desktop);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
