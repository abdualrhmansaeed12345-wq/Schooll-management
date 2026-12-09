'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {seed,certificateModel,harness,gradeRows,clone,visible,P,L,T}=require('./fixtures.cjs');
test('monthly component maxima and total maximum are shown in headers, with scores alone in subject cells',()=>{
 const h=harness(),rows=gradeRows(h.db),before=clone(rows),html=h.view.monthlyGradeGroups(rows),head=/<thead>([\s\S]*?)<\/thead>/.exec(html)[1],body=/<tbody>([\s\S]*?)<\/tbody>/.exec(html)[1],p=P.policy(h.db,'UI451-YEAR');
 for(const f of p.monthlyComponents)assert(head.includes(f.label+' — من '+f.max.toLocaleString('ar')));
 assert(head.includes('الإجمالي — من '+P.monthlyMaximum(p).toLocaleString('ar')));
 assert(!visible(body).includes('/'),'per-subject cells do not repeat denominators');
 assert(body.includes('title="الإجمالي — من '+P.monthlyMaximum(p).toLocaleString('ar')+'"'));
 assert.deepEqual(rows,before);
});
test('subject-specific policies disclose both maxima honestly and preserve their distinct totals',()=>{
 const h=harness(),base=P.defaults(),half=clone(base);half.monthlyMaximum=50;half.allowCustomMonthlyMaximum=true;half.monthlyComponents=half.monthlyComponents.map(f=>({...f,max:f.max/2}));
 h.db.years[0].gradePolicy.scopedAssessmentPolicies326=[{scope:{subjectId:'UI451-ARABIC'},policy:half}];
 const rows=gradeRows(h.db);for(const f of P.policy(h.db,'UI451-YEAR',rows[1]).monthlyComponents)rows[1][f.key]=f.max;
 const html=h.view.monthlyGradeGroups(rows),head=/<thead>([\s\S]*?)<\/thead>/.exec(html)[1];assert(head.includes('من '+(50).toLocaleString('ar')+' أو '+(100).toLocaleString('ar')+' حسب المادة'));assert(head.includes('من '+(20).toLocaleString('ar')+' أو '+(40).toLocaleString('ar')+' حسب المادة'));
 assert(html.includes('title="الإجمالي — من '+(50).toLocaleString('ar')+'"'));assert(html.includes('title="الإجمالي — من '+(100).toLocaleString('ar')+'"'));assert(html.includes('<b>'+(50).toLocaleString('ar')+'</b>'));
});
test('incomplete monthly results stay incomplete and never display a fabricated zero',()=>{
 const h=harness(),rows=gradeRows(h.db);delete rows[0][P.policy(h.db,'UI451-YEAR').monthlyComponents[0].key];const html=h.view.monthlyGradeGroups(rows);assert(html.includes('غير مكتمل'));assert(html.includes('<b>—</b>'));
});
test('the full portal grade page still hides unpublished monthly records and other children',()=>{
 const h=harness();h.view.S.page='grades';const rows=gradeRows(h.db);h.db.monthlyAssessments=[rows[0],{...rows[1],id:'UNPUBLISHED',approved:false,published:false,status:'draft'},{...rows[1],id:'OTHER-CHILD',studentId:'UI451-STUDENT-1'}];
 const html=h.view.gradesPage();assert(html.includes('الرياضيات'));assert(!html.includes('<td>اللغة العربية</td>'));assert(!html.includes('UNPUBLISHED'));
});
for(const role of ['parent','student'])test(role+' data editor survives background render with no focused field',()=>{
 const h=harness(role),before=h.form;h.page.innerHTML='original editor DOM';h.file.files=[{name:'synthetic.png'}];h.context.SchoolPortal.render();assert.equal(h.page.innerHTML,'original editor DOM');assert.equal(h.nodes.spRequestTarget.value,'student:UI451-STUDENT-2');assert.equal(h.nodes.spRequestText.value,'نص لم يرسل بعد');assert.equal(h.file.files[0].name,'synthetic.png');assert.equal(h.nodes.spRequestForm,before);
});
test('request editor preservation does not cross school, user, year, child or explicit successful-submit refresh',()=>{
 for(const change of [h=>{h.db.settings.schoolCode='SCH-UI451-OTHER';},h=>{h.context.currentUser={...h.context.currentUser,id:'DIFFERENT'};},h=>{h.db.years.push({id:'OTHER-YEAR',active:true});h.db.settings.academicYearId='OTHER-YEAR';},h=>{h.view.S.child='UI451-STUDENT-1';},h=>{h.force=true;}]){
  const h=harness();h.page.innerHTML='old request editor';change(h);h.context.SchoolPortal.render(h.force===true);assert.notEqual(h.page.innerHTML,'old request editor');
 }
});
function attach(h,wait){const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFYkAAAAASUVORK5CYII=','base64');h.file.files=[{name:'synthetic.png',type:'image/png',size:bytes.length,bytes,arrayBuffer:async()=>{if(wait)await wait;return Uint8Array.from(bytes).buffer;}}];}
test('photo submission locks the selected student until reading completes and enqueues that exact student',async()=>{
 const h=harness();let release;attach(h,new Promise(resolve=>release=resolve));const running=h.view.submitRequest({target:h.form});assert.equal(h.nodes.spRequestTarget.disabled,true);assert.equal(h.nodes.spRequestField.disabled,true);h.context.SchoolPortal.render();release();await running;assert.equal(h.queued.length,1,h.nodes.spRequestError.textContent);assert.equal(h.queued[0].payload.targetType,'student');assert.equal(h.queued[0].payload.targetId,'UI451-STUDENT-2');assert.equal(h.queued[0].payload.attachments[0].kind,'studentPhoto');assert.equal(h.nodes.spRequestTarget.disabled,false);
});
test('a programmatic target change while a photo is being read cannot attach it to the guardian',async()=>{
 const h=harness();let release;attach(h,new Promise(resolve=>release=resolve));const running=h.view.submitRequest({target:h.form});h.nodes.spRequestTarget.value='guardian:UI451-GUARDIAN';release();await running;assert.equal(h.queued.length,0);assert.equal((h.db.v12.dataChangeRequests||[]).length,0);assert.match(h.nodes.spRequestError.textContent,/تغير صاحب البيانات/);assert.equal(h.nodes.spRequestTarget.disabled,false);
});
test('a failed attachment leaves the request and existing disabled controls editable with their original state',async()=>{
 const h=harness();h.button.disabled=true;h.file.files=[{name:'invalid.exe',type:'application/octet-stream',size:20}];await h.view.submitRequest({target:h.form});assert.equal(h.queued.length,0);assert.equal(h.nodes.spRequestTarget.disabled,false);assert.equal(h.button.disabled,true);assert.equal(h.nodes.spRequestText.value,'نص لم يرسل بعد');assert.match(h.nodes.spRequestError.textContent,/JPG/);
});
test('four distinct certificate designs preserve grades, identities and A4 page boundaries',()=>{
 assert.deepEqual(T.designs.map(x=>x.id),['classic','modern','green','minimal']);const model=certificateModel(),before=clone(model),outputs=new Set();
 for(const design of T.designs){const html=T.certificatePages({...model,certificateSettings:{templateId:design.id}})[0];assert(html.includes('ct-design-'+design.id));assert(html.includes(model.student.name));assert(html.includes('الرياضيات'));assert(html.includes('data-certificate-sheet'));outputs.add(html);}
 assert.equal(outputs.size,4);assert.match(T.css(),/width:287mm;height:200mm/);assert.deepEqual(model,before);
});
test('legacy and malformed template identifiers safely use the existing classic certificate',()=>{
 const m=certificateModel();assert.equal(T.certificatePages(m)[0],T.certificatePages({...m,certificateSettings:{templateId:'classic'}})[0]);const bad=T.certificatePages({...m,certificateSettings:{templateId:'\"><script>alert(1)</script>'}})[0];assert(bad.includes('ct-design-classic'));assert(!bad.includes('<script>'));
});
test('saving a school design uses the existing settings ledger and cannot change issued snapshots',()=>{
 const db=seed(),admin=db.users.find(x=>x.role==='admin'),m=certificateModel();L.saveSettings(db,admin,{templateId:'modern'},'2026-10-29T00:00:00Z');const first=L.issue(db,admin,m,[],'2026-10-29T00:01:00Z').record,before=clone(first);
 assert.equal(first.document.certificateSettings.templateId,'modern');L.saveSettings(db,admin,{templateId:'green'},'2026-10-29T00:02:00Z');assert.deepEqual(first,before);assert(T.certificatePages(first.document)[0].includes('ct-design-modern'));assert.equal(db.settings.certificateSettings292.templateId,'green');assert(db.v12.operationLedger.some(row=>row.kind==='certificateSettings'&&row.after.templateId==='green'));
});
test('certificate design configuration still requires administrator/report configure permission',()=>{
 const db=seed(),before=clone(db);assert.throws(()=>L.saveSettings(db,db.users[0],{templateId:'minimal'}),/صلاحية/);assert.deepEqual(db,before);
});
