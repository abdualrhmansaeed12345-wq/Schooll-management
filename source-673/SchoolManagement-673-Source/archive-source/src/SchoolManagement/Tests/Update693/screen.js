(async()=>{
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 try{
  if(!sessionStorage.getItem('posted')){
   for(const input of inputs)window.db=SchoolHistoricalImport452Core.prepare(db,db.users[0],input).after;
   window.currentUser=db.users[0];
   const view=await SchoolYearRegistration292.previewPromotion489(2);
   const ready=view.items.filter(r=>r.status==='ready');
   check(ready.length===2&&view.items.some(r=>r.status==='missingResult'),JSON.stringify(view.items));
   check(ready.find(r=>r.result==='passed').targetId===targets.up&&ready.find(r=>r.result==='failed').targetId===targets.stay,'wrong destination');
   const out=await SchoolYearRegistration292.registerAll392({studentIds:ready.map(r=>r.studentId),registrationDate:'2027-10-01',academicOnly674:true,promotionChoices489:Object.fromEntries(ready.map(r=>[r.studentId,r.targetId]))});
   check(out.registered.length===2,JSON.stringify(out));
   sessionStorage.setItem('posted','1');location.reload();return;
  }
  const review=await SchoolYearRegistration292.previewPromotion489(2);
  check(review.items.filter(r=>r.status==='registered').length===2,'lost enrollment after restart');
  check(review.items.some(r=>r.status==='missingResult'),'pending pupil changed');
  check(db.invoices.length===seed.invoices.length,'unexpected invoice');
  await fetch('/result',{method:'POST',body:'PASS historical grade import, promotion, retention, pending result, bulk registration and reopening'});
 }catch(error){await fetch('/result',{method:'POST',body:'FAIL '+String(error.stack||error)});}
})();
