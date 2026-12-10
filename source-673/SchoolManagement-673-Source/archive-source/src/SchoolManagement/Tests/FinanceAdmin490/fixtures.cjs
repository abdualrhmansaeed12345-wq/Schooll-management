'use strict';
// Only synthetic in-memory schools; the active calendar save closure is used.
const H=require('../SyncPeriods448/ui-periods-harness.cjs');
const copy=H.copy;
async function calendar(count=199,options={}){
 const ctx=H.context448(),seed=options.database?copy(options.database):H.seed448(ctx);
 const before={users:seed.users,...Object.fromEntries(Object.entries(seed).filter(([key])=>key!=='users'))};
 for(let i=0;i<count;i++)before.users.push({...copy(before.users[0]),id:'ADMIN490-'+i,username:'admin490-'+i,name:'Synthetic prior administrator '+i});
 const ui=H.harness448({database:before,values:{lessonsPerDay:6,weeklyPeriods:30,...options.values},...(options.weekDays?{weekDays:options.weekDays}:{})});
 const saved=await ui.save();
 if(saved.error||saved.saveCount!==1)throw Error('Active calendar form did not save: '+JSON.stringify({error:saved.error,notifications:saved.notifications,saveCount:saved.saveCount}));
 const after=copy(saved.after);
 for(let i=0;i<count;i++)after.users.find(u=>u.id==='ADMIN490-'+i).name='Synthetic revised administrator '+i;
 return {before,after,ctx,actor:copy(before.users[0]),changes:copy(ctx.SchoolDelta250.diff(before,after)),saveCount:saved.saveCount};
}
function validate(ctx,before,after,name){return H.validate448(ctx,H.packet448(ctx,before,after,name));}
module.exports={calendar,validate,copy,H};
