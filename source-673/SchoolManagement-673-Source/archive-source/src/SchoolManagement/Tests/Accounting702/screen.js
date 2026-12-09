(async()=>{
 const db=await (await fetch('data.json')).json(),q=s=>document.querySelector(s);
 window.db=db;window.currentUser=db.users[0];window.setContent=(_title,html)=>q('#content').innerHTML=html;
 window.saveDb=()=>{localStorage.setItem('school-qa-accounting',JSON.stringify(db));return true;};
 const click=(action,owner=document)=>owner.querySelector('[data-f250="'+action+'"]').click();
 function submit(selector,fields){const form=q(selector);for(const [name,value] of Object.entries(fields))form.elements.namedItem(name).value=value;form.requestSubmit();if(form.isConnected)throw Error(q('#f250Error')?.textContent||selector);}
 const before=SchoolFinanceCore.balance(db,'CASH1');
 SchoolFinance250UI.show('partners');click('new-partner');submit('#f250PartnerForm',{name:'مالك تجريبي'});
 const partner=db.v12.ledger250.partners.at(-1);
 click('new-contribution');submit('#f250ContributionForm',{partnerId:partner.id,financialAccountId:'CASH1',amount:60000,date:'2026-11-20'});
 if(SchoolFinanceCore.balance(db,'CASH1')!==before+60000)throw Error('Partner capital missing from cash');
 click('new-admin-supply');submit('#f250AdminSupplyForm',{financialAccountId:'CASH1',amount:40000,date:'2026-11-21',reference:'QA-SEND'});
 if(SchoolFinanceCore.balance(db,'CASH1')!==before+20000)throw Error('Supply missing from cash');
 SchoolFinance250UI.show('trial');q('#f250TrialFrom').value='2026-11-20';q('#f250TrialTo').value='2026-11-21';click('run-trial');
 q('[data-f250="trial-account"][data-id="1201-HQ-CURRENT"]').click();
 if(!q('#finance250Modal').textContent.includes('40,000'))throw Error('Trial account detail');
 click('journal-detail',q('#finance250Modal'));
 if(!q('#finance250Modal').textContent.includes('40,000'))throw Error('Journal detail');
 if(JSON.parse(localStorage.getItem('school-qa-accounting')).v12.ledger250.adminSupplies.length!==1)throw Error('Persistent document');
 await fetch('/result',{method:'POST',body:'PASS manager partner capital 60000, branch supply 40000, cash delta +20000, trial -> account -> journal, persisted document'});
})().catch(e=>fetch('/result',{method:'POST',body:'FAIL '+e.stack}));
