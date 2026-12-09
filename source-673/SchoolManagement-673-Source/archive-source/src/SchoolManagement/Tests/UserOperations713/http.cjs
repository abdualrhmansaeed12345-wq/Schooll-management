'use strict';

const fs=require('node:fs');
const {fixture: hosted}=require('../Update708/uniform-fixture.cjs');
const {fixture,target}=require('./fixtures.cjs');
const accounts=require('../../Resources/Raw/account-management292.js');
const checks=['name-only','change-grant','unblock'];
const cases=checks.map((name,index)=>{
  const school='SCH-REGISTRATION510-CURRENT-'+String(index).padStart(3,'0');
  const {db,actor,h}=hosted('readyPurchase',school),seed=fixture(),user=target(seed);
  actor.username='registrationadmin510';
  db.staff.push(seed.staff.find(s=>s.id===user.staffId));
  db.users.push(user);
  db.financialAccounts.push(...seed.financialAccounts);
  db.v12.branches250=seed.v12.branches250;
  db.v12.accountAudit292=[];
  const before=structuredClone(db),input={name:user.name,username:user.username,role:user.role};
  if(name==='name-only')input.name='أمين صندوق النور';
  if(name==='unblock')input.blockedUntil='';
  if(name==='change-grant'){
    const permissions=structuredClone(user.officePermissions);permissions.finance.add=false;
    input.prepared527={officePermissions:permissions};
  }
  const change=accounts.save(db,actor,user,input);
  if(name==='change-grant')accounts.endSessions(db,actor,user.id,change.audit527.at);
  const transaction=h.packet(before,db);h.validate(transaction);
  return {name:'accounts713.'+name,accepted:true,input:transaction,verifyTables:[['v12','accountAudit292'],['financialVouchers'],['invoices']]};
});
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
