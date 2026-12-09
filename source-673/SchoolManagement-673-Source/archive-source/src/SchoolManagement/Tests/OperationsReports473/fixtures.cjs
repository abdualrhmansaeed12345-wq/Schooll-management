'use strict';
const Q=require('../SyncMutations470/fixtures.cjs');
const spec=n=>({invoiceId:'I1',firstTotal:n,firstCount:1,firstStart:'2026-10-25',secondTotal:10-n,secondCount:1,secondStart:'2027-01-01'});
function one(name){const e=Q.environment(),{d,c,u}=e;
 if(name.startsWith('policy.')){
  if(name==='policy.delete')c.SchoolFeePolicy250.save(d,u,Q.policy());
  const before=Q.clone(d);
  if(name!=='policy.delete'){c.SchoolFeePolicy250.save(d,u,Q.policy());e.clock(Q.next);c.SchoolFeePolicy250.save(d,u,{...Q.policy(),minimumPayment:1});}
  c.SchoolFeePolicy250.remove(d,u,d.v12.feePolicies250[0].id,'Synthetic policy removal473');return{name,accept:true,input:Q.packet(e,before,d)};
 }
 if(name!=='plan.create-offline')c.SchoolInstallments250.save(d,u,spec(5));
 const before=Q.clone(d);e.clock(Q.next);
 if(name==='plan.create-offline'||name==='plan.edit-offline')for(const n of [5,6,4])c.SchoolInstallments250.save(d,u,spec(n));
 else if(name==='plan.cancel')c.SchoolInstallments250.cancel(d,u,'INST-I1');
 else if(name==='plan.legacy-cancel')Object.assign(d.v12.installmentPlans[0],{active:false,cancelledAt:Q.next,cancelledBy:u.id});
 else if(name==='plan.reactivate'){c.SchoolInstallments250.cancel(d,u,'INST-I1');const b=Q.clone(d);c.SchoolInstallments250.save(d,u,spec(6));return{name,accept:true,input:Q.packet(e,b,d)};}
 return{name,accept:true,input:Q.packet(e,before,d)};
}
const recoveryNames=['plan.create-offline','plan.edit-offline','plan.cancel','plan.legacy-cancel','policy.delete','policy.create-edit-delete'];
function cases(){const out=recoveryNames.map(one);out.push(one('plan.reactivate'));
 for(const field of ['version-zero','version-negative','version-fractional','version-unsafe','total','currency','student','invoice','schedule','actor','closed-year']){
  const row=one('plan.create-offline'),a=row.input.after,p=a.v12.installmentPlans[0];row.name='reject.'+field;row.accept=false;
  if(field.startsWith('version-'))p.version=({'version-zero':0,'version-negative':-1,'version-fractional':1.5,'version-unsafe':Number.MAX_SAFE_INTEGER+1})[field];
  if(field==='total')p.totalCents++;if(field==='currency')p.currency='USD';if(field==='student')p.studentId='FOREIGN';if(field==='invoice')p.invoiceId='FOREIGN';if(field==='schedule')p.schedule[0].amountCents++;if(field==='actor')p.updatedBy='FOREIGN';if(field==='closed-year')a.settings.closedYearIds=['Y1'];
  const e=Q.environment();row.input.changes=Q.clone(e.c.SchoolDelta250.diff(row.input.before,a));out.push(row);
 }
 return out;
}
module.exports={one,cases,recoveryNames};
if(require.main===module){const fs=require('node:fs');fs.writeFileSync(process.argv[2],JSON.stringify([...require('../SyncMutations470/build-fixtures.cjs').cases(),...cases()],null,2),{flag:'wx'});}
