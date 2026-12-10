(async()=>{
 const find=s=>document.querySelector(s),wait=async fn=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,100));}throw Error('مهلة الاختبار: '+document.body.innerText.slice(-1200));};
 const check=(ok,msg)=>{if(!ok)throw Error(msg);},pick=(selector,value)=>{const el=find(selector);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
 try{
  const api=SchoolYearRegistration292;
  api.openPromotion489(2);await wait(()=>find('[data-pick688="S5"]'));
  if(sessionStorage.getItem('posted')){
   const rows=[...document.querySelectorAll('#yr489PromotionRows tr')];
   check(rows.filter(r=>r.innerText.includes('مسجل في السنة المستهدفة')).length===4,'missing registrations after reload');
   check(db.enrollments.filter(e=>String(e.yearId)==='2').length===4,'duplicate enrollment');
   check(db.invoices.length===seed.invoices.length+4,'duplicate or missing invoice');
   check(!db.enrollments.some(e=>e.studentId==='S5'&&String(e.yearId)==='2'),'pending pupil registered');
   check(JSON.stringify(db.enrollments.filter(e=>String(e.yearId)==='1'))===JSON.stringify(seed.enrollments),'history changed');
   await fetch('/result',{method:'POST',body:'PASS '+navigator.userAgent});return;
  }
  const filters=[...document.querySelectorAll('[data-controls688] select')];for(const select of filters.slice(0,3))pick('[aria-label="'+select.getAttribute('aria-label')+'"]',select.options[1].value);
  for(let n=1;n<=4;n++)find('[data-pick688="S'+n+'"]').click();
  find('[data-bulk688]').value='promote617';find('[data-apply688]').click();
  pick('[data-action688="S4"]','stay');
  for(let n=1;n<=4;n++)check(find('[data-section688="S'+n+'"]').value===(n===4?targets.stay:targets.up),'incorrect draft section');
  window.__schoolNativeSaveGeneration=Number(window.__schoolNativeSaveGeneration||0)+1;
  find('[data-save688]').click();await wait(()=>find('#yr489PromotionResult').textContent.includes('تم اعتماد 4'));
  check(db.invoices.length===seed.invoices.length&&db.enrollments.length===seed.enrollments.length,'decision posted finance or enrollment');
  const parent=db.users.find(u=>u.role==='parent');
  for(let n=1;n<=4;n++){const q=SchoolOnlineRegistration.quote(db,parent,'S'+n,2,[],db.years[1].start,'first');check(q.total===(n===4?900:1100)&&q.classId===(n===4?targets.stay:targets.up),'guardian quote');}
  find('[name=registrationDate]').value=db.years[1].start;find('#yr489PromotionForm [type=submit]').click();
  await wait(()=>db.enrollments.filter(e=>String(e.yearId)==='2').length===4);
  for(let i=1;i<=4;i++){const id='S'+i;check(db.invoices.some(v=>v.studentId===id&&v.total===(i===4?900:1100)),'fee mismatch');}
  sessionStorage.setItem('posted','yes');location.reload();
 }catch(error){await fetch('/result',{method:'POST',body:'FAIL '+error.stack+' '+document.body.innerText.slice(-1500)});}
})();
