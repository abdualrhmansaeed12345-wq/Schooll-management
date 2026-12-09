'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const raw=path.resolve(__dirname,'../../Resources/Raw'),core=name=>require(path.join(raw,name+'.js'));
const workspace=core('workspace-core'),branch=core('branches250-core'),erp=core('erp-core'),financial=core('finance-core');
const contract=core('salary-contract458-core'),assets=core('accounting-v56-core');
const form=new vm.Script(fs.readFileSync(path.join(raw,'staff-record-form.js'),'utf8'));
const specs=[
 ['إداري','مدير المدرسة','schoolManager'],['إداري','مدير فرع البنين','branchManager','boys'],['إداري','مديرة فرع البنات','branchManager','girls'],
 ['معلم','وكيل المدرسة','viceprincipal'],['معلم','مشرفة الدور','floorsupervisor','girls'],['معلم','معلم الرياضيات','teacher','boys'],['معلم','معلمة اللغة العربية','teacher','girls'],
 ['إداري','موظف التسجيل','registrar'],['محاسب','المحاسبة','accountant'],['إداري','أمين المخزن','employee'],['إداري','مسؤول النقل','employee'],
 ['إداري','مسؤولة الزي','employee'],['عامل','الخياط','tailor'],['سائق','السائق','driver'],['عامل','الحارس','employee'],['عامل','عاملة النظافة','employee'],['إداري','المدقق','auditor']];
if(process.env.SCHOOL_COMPLETE_ACADEMICS==='1')for(const sex of ['boys','girls'])for(const subject of ['الرياضيات','العربية','دعم المنهج'])specs.push(['معلم',(sex==='girls'?'معلمة ':'معلم ')+subject,'teacher',sex]);
const secret=()=>'Qa4'+crypto.randomBytes(12).toString('hex')+'!';
async function staff(d,branches,funds) {
 const defs=[],academic=core('academic-core');academic.init(d);
 for(const [i,[type,title,role,sex]] of specs.entries()){
  const inputs=Object.fromEntries(['Name','Number','Type','Gender','Salary','HireDate','Country','Governorate','Directorate','Qualification','Specialty','Phone','Active','RecordError','RecordSave'].map(x=>['staff'+x,{value:''}]));
  Object.assign(inputs.staffActive,{checked:true});
  const values={Name:title+' التجريبي '+(i+1),Number:'EMP-'+(i+1),Type:type,Gender:sex==='girls'?'female':'male',Salary:role==='driver'?'0':'12000',HireDate:'2023-09-01',Specialty:title};
  for(const [key,value] of Object.entries(values))inputs['staff'+key].value=value;
  const window={db:d,currentUser:d.users[0],SchoolErpCore:erp,SchoolRecordIds302:core('record-ids302'),saveDb:()=>{academic.saved(d);return true;}};
  form.runInNewContext({window,document:{getElementById:id=>inputs[id]||null}});
  assert(await window.SchoolStaffRecord.save(),inputs.staffRecordError.textContent);
  const person=d.staff.at(-1);
  if(sex)branch.assignPerson(d,d.users[0],'staff:'+person.id,branches[sex]);
  defs.push({id:person.id,role,branchId:sex?branches[sex]:''});
 }
 for(const [code,name,cost,months] of [['PRN','طابعة تعليمية',100000,48],['LAB','أجهزة مختبر',350000,60],['DSK','أثاث الفصول',200000,72]]){
  const asset=assets.saveAsset(d,d.users[0],{code:'QA-'+code,name,cost,usefulLifeMonths:months,acquisitionDate:'2023-09-02',salvageValue:1000,currency:'YER'});
  core('ledger250-core').post(d,d.users[0],{number:'BUY-ASSET-'+code,date:'2023-09-02',description:'شراء '+name,reference:asset.id,
    lines:[{accountId:'1301-ASSETS',debit:cost},{accountId:'1101-CASH',financialAccountId:funds.cash,credit:cost}]});
 }
 return defs;
}
async function accounts(d,defs,out,funds) {
 const candidates=[];
 for(const rec of defs){
  const chosen=workspace.candidates(d,rec.role).find(x=>String(x.ownerId)===String(rec.id));
  assert(chosen,'Role candidate '+rec.role);
  const role=rec.role==='schoolManager'?'manager':rec.role;
  const links={...chosen.links};
  if(rec.branchId)Object.assign(links,{branchId:rec.branchId,dataScope:'branch'});
  if(role==='accountant')Object.assign(links,{financialAccountId:funds.cash,financialAccountIds:[funds.cash],allowedAccountIds:[funds.cash],dataScope:'school'});
  if(role==='registrar')links.dataScope='school';
  candidates.push({...chosen,role,links,username:'emp'+String(rec.id).replace(/[^0-9a-z]/gi,'').toLowerCase(),value:secret()});
 }
 for(const role of ['parent','student'])for(const row of workspace.candidates(d,role))candidates.push({...row,username:(role==='parent'?'par':'stu')+String(row.ownerId).replace(/[^0-9a-z]/gi,'').toLowerCase(),value:secret()});
 if(!candidates.length)return;
 const staged=await workspace.prepareAccounts390(d.users,candidates,crypto.webcrypto);
 for(const {u,value} of staged){
  const line=[u.username,value,u.role,u.name,String(u.branchId||''),String(u.staffId||u.studentId||u.guardianId||'')];
  d.users.push(u);fs.appendFileSync(path.join(out,'accounts.jsonl'),JSON.stringify(line)+'\n',{mode:0o600});
 }
 for(const role of new Set(staged.map(x=>x.u.role))){
  const {u,value}=staged.find(x=>x.u.role===role);
  assert(await workspace.verifyPassword(u,value,crypto.webcrypto));
 }
}
function payroll(d,year,funds) {
 const start=2022+year,actor=d.users[0];let contracts=0,salariesPaid=0;
 for(const person of d.staff.filter(s=>Number(s.salary)>0)){
  const plan=contract.plan(d,person,{yearId:year,from:start+'-09-01',to:(start+1)+'-05-31',monthlyBase:person.salary,partialRule:'days',actorId:actor.id},core('payroll-v57-core'));
  Object.assign(person,plan.updatedStaff);contracts++;
  for(const [index,month] of plan.months.entries()){
   if(index===0&&Number(person.id)%3===0)continue;
   const amount=index===1?person.salary-5000:person.salary,id='SAL-'+year+'-'+person.id+'-'+month;
   financial.post(d,actor,{id,number:id,type:'payment',method:'cash',accountId:funds.cash,amount,currency:'YER',staffId:person.id,partyType:'staff',partyId:person.id,partyName:person.name,expenseKind:'staffSalary',expensePeriod:month,category:'salary',date:month+'-25',description:'دفع راتب تجريبي لشهر '+month});
   salariesPaid+=amount;
  }
 }
 return {contracts,salariesPaid};
}
module.exports={staff,accounts,payroll};
