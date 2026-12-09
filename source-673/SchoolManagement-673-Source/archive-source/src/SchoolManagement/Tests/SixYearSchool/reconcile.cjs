'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const raw=path.resolve(__dirname,'../../Resources/Raw'),ledger=require(path.join(raw,'ledger250-core.js')),workspace=require(path.join(raw,'workspace-core.js'));
async function main(){
 const [dir,out]=process.argv.slice(2),db=JSON.parse(fs.readFileSync(path.join(dir,'school-linked.json'),'utf8')),stats=JSON.parse(fs.readFileSync(path.join(dir,'annual-stats.json'))),admin=JSON.parse(fs.readFileSync(path.join(dir,'credentials.json')));
 const rows=fs.readFileSync(path.join(dir,'accounts.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 const users=new Map(db.users.map(u=>[u.username,u]));assert.equal(users.size,rows.length+1);
 rows.push([admin.Username,admin.Password]);for(let offset=0;offset<rows.length;offset+=8){
   await Promise.all(rows.slice(offset,offset+8).map(async([key,password])=>assert(await workspace.verifyPassword(users.get(key),password,crypto.webcrypto))));
 }
 const count=scope=>Object.fromEntries(Object.entries(scope||{}).filter(e=>Array.isArray(e[1])).map(([key,values])=>[key,values.length]).filter(e=>e[1]>0));
 const attachments=db.studentAttachments292;const ids=new Set(db.students.map(s=>s.id));assert.equal(ids.size,1300);assert.equal(new Set(attachments.map(x=>x.id)).size,3906);
 assert(attachments.every(a=>ids.has(a.studentId)));
 const returners=db.students.filter(s=>['QA00045','QA00545'].includes(s.studentNo)).map(s=>{
  const years=db.enrollments.filter(e=>e.studentId===s.id).map(e=>Number(e.yearId)).sort();
  assert.deepEqual(years,[1,4,5,6]);const docs=attachments.filter(a=>a.studentId===s.id);
  assert.equal(docs.length,6);return {number:s.studentNo,years,documents:docs.length};
 });
 assert.equal(returners.length,2);
 const yearChecks=stats.map((s,i)=>{
   const y=i+1,enrollments=db.enrollments.filter(e=>String(e.yearId)===String(y));
   assert.equal(enrollments.length,s.enrolled);assert.equal(enrollments.length,new Set(enrollments.map(e=>e.studentId)).size);
   const billed=db.invoices.filter(v=>String(v.id).startsWith('SCHOOL-FEE-'+y+'-')).reduce((a,v)=>a+Number(v.total),0);
   assert.equal(billed,s.billed);
   const collected=db.financialVouchers.filter(v=>String(v.id).startsWith('RECEIPT-'+y+'-')).reduce((a,v)=>a+Number(v.amount),0);assert.equal(collected,s.collected);
   const salary=db.financialVouchers.filter(v=>String(v.id).startsWith('SAL-'+y+'-')).reduce((a,v)=>a+Number(v.amount),0);assert.equal(salary,s.salariesPaid);
   const att=db.attendance.filter(v=>String(v.yearId)===String(y)).length;
   return {year:s.year,enrolled:enrollments.length,billed,collected,salaryPaid:salary,attendanceRows:att};
 });
 const b=ledger.book(db);let debits=0,credits=0;for(const j of b.entries){let d=0,c=0;for(const line of j.lines){d+=ledger.cents(Number(line.debit)||0);c+=ledger.cents(Number(line.credit)||0);}assert.equal(d,c,'Unbalanced entry');debits+=d;credits+=c;}
 const trial=ledger.trial(db);assert.equal(debits,credits);const result={allStoredPasswordsVerified:users.size,students:ids.size,attachments:attachments.length,returners,yearChecks,collections:count(db),v12:count(db.v12),ledger:{entries:b.entries.length,diagnostics:b.diagnostics,trialBalanced:trial.balanced,debits:debits/100,credits:credits/100},archivedYears:db.years.map(y=>({id:y.id,name:y.name,status:y.status}))};
 fs.writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify({accounts:users.size,ledger:result.ledger,annualChecks:yearChecks.length}));
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
