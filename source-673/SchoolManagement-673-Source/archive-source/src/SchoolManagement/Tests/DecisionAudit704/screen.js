(async()=>{
 const find=s=>document.querySelector(s),wait=async fn=>{
  for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,50));}
  throw Error('مهلة: '+document.body.innerText.slice(-1100));
 };
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 const open=async()=>{SchoolYearRegistration292.openPromotion489(2);await wait(()=>find('[data-pick688="S1"]'));};
 const snapshot=()=>JSON.parse(localStorage.getItem('school688'));
 const ids=seed.students.map(s=>s.id);
 try{
  await open();
  if(!sessionStorage.approved){
   for(const id of ids)find('[data-pick688="'+id+'"]').click();
   find('[data-bulk688]').value='promote617';find('[data-apply688]').click();
   for(const id of ids)check(find('[data-section688="'+id+'"]').value===targets.up,'شعبة القرار');
   find('[data-save688]').click();
   if(window.expectedRejection){
    await wait(()=>find('#yr489PromotionResult').textContent.includes('قرار الإدارة يقبل إضافة مستقلة فقط'));
    check(!localStorage.getItem('school688'),'unexpected save');
    await fetch('/result',{method:'POST',body:'PASS reproduced original local rejection '+JSON.stringify(window.lastPaths)});return;
   }
   await wait(()=>find('#yr489PromotionResult').textContent.includes('تم اعتماد '+ids.length));
   const approved=snapshot();
   check(approved.enrollments.length===seed.enrollments.length&&approved.invoices.length===seed.invoices.length,'اعتماد القرار أنشأ مستنداً إضافياً');
   check(approved.yearTransitions.length===ids.length&&approved.v12.auditChain.length===1,'عدم تطابق القرار أو التدقيق');
   check(approved.yearTransitions.every(t=>t.toClassId===targets.up),'وجهة القرار');
   sessionStorage.approved=JSON.stringify(approved);sessionStorage.trace=JSON.stringify(window.lastPaths);location.reload();return;
  }
  if(!sessionStorage.registered){
   for(const id of ids){
    const pick=find('[data-pick688="'+id+'"]'),row=pick.closest('tr');
    check(row.innerText.includes('قرار الإدارة معتمد')&&row.innerText.includes('الثالث الابتدائي'),'القرار والشعبة بعد إعادة الفتح');
    pick.click();
   }
   check(find('[data-save688]').disabled,'اعتماد قرار مكرر');
   find('[name=registrationDate]').value=db.years[1].start;
   find('[name=academicOnly674]').checked=ids.length===1;
   find('[type=submit]').click();
   await wait(()=>snapshot().enrollments.filter(e=>String(e.yearId)==='2').length===ids.length);
   sessionStorage.registered='1';location.reload();return;
  }
  const end=snapshot(),enrolled=end.enrollments.filter(e=>String(e.yearId)==='2');
  check(ids.every(id=>enrolled.filter(e=>e.studentId===id&&e.classId===targets.up).length===1),'قيد مفقود أو مكرر');
  const bills=end.invoices.filter(i=>!seed.invoices.some(old=>old.id===i.id));
  check(ids.length===1?bills.length===0:bills.length===ids.length&&ids.every(id=>bills.filter(i=>i.studentId===id).length===1),'عدد الفواتير');
  for(const id of ids)check(find('[data-pick688="'+id+'"]').disabled,'إعادة تسجيل');
  find('[data-yr489-all]').click();
  check(find('[type=submit]').disabled&&find('[data-save688]').disabled,'تكرار الاعتماد أو التسجيل');
  find('[data-save688]').click();find('[type=submit]').click();
  check(JSON.stringify(snapshot())===JSON.stringify(end),'تغيرت مستندات عند الإعادة');
  if(new URLSearchParams(location.search).has('capture')){
   const response=await fetch('/capture',{method:'POST',body:JSON.stringify({before:seed,approved:JSON.parse(sessionStorage.approved),end})});
   check(response.ok,'capture');
  }
  await fetch('/result',{method:'POST',body:'PASS '+ids.length+' decisions and enrollments, '+bills.length+' new invoices; decision save paths '+sessionStorage.trace});
 }catch(e){await fetch('/result',{method:'POST',body:'FAIL '+e.stack+' '+document.body.innerText.slice(-800)+' '+JSON.stringify(window.lastPaths)});}
})();
