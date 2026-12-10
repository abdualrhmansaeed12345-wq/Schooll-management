'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const core=name=>require(path.join(raw,name+'.js'));
const ERP=core('erp-core'), Finance=core('finance-core'), Ledger=core('ledger250-core');
const Fee=core('fee-settings292-core'), Recurring=core('recurring-expenses534-core');
const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const start=index.indexOf('function schoolV8SaveAccount(');
const fundForm=new vm.Script(index.slice(start,index.indexOf('\nfunction ',start+10))+'\n;schoolV8SaveAccount()');
function createFund(d,actor,type,name){
    const controls={sv8AccountName:{value:name},sv8AccountType:{value:type},sv8BankNo:{value:type==='bank'?'TEST-ACCOUNT-001':''},
        sv8BankParentVisible:{checked:false},sv8AccountBranch:{value:''},sv8OpeningBalance:{value:'0'},sv8AccountActive:{checked:true}};
    let writes=0;
    const ctx={window:{SchoolDelta250:core('operation-delta250')},db:d,currentUser:actor,document:{getElementById:k=>controls[k]},
        schoolV8IsAdmin:()=>core('school-setup-core').manager(actor),schoolV8AccountBranchScope:()=>actor.branchId||'',
        schoolV8Toast:m=>{throw Error(m);},schoolV8Get:(rows,id)=>rows.find(r=>String(r.id)===String(id)),schoolV8Now:()=>new Date().toISOString(),
        schoolV8NextId:rows=>core('record-ids302').next(rows),schoolV8UserName:a=>a.name,schoolV8Persist:()=>{writes++;return true;},
        schoolV8CloseModal(){},schoolV8ShowAccounts(){}};
    d.financialAccounts??=[];
    fundForm.runInNewContext(ctx);
    assert.equal(writes,1);return d.financialAccounts.find(r=>r.name===name);
}
function initialize(d) {
    const u=d.users[0];
    const cash=createFund(d,u,'cash','صندوق الإدارة التجريبي'), bank=createFund(d,u,'bank','بنك المدرسة التجريبي');
    for(const [name,amount] of [['الشريك التجريبي الأول',6000000],['الشريك التجريبي الثاني',4000000]]){
        const p=Ledger.partnerSave(d,u,{name});
        Ledger.contribute(d,u,{partnerId:p.id,financialAccountId:cash.id,amount,currency:'YER',date:'2023-09-01'});
    }
    return {cash:cash.id,bank:bank.id};
}
function year(d,activeYear,finance,cohort) {
    const actor=d.users[0],start=2022+activeYear,fees=new Map();
    const inYear=d.classes.filter(c=>String(c.yearId)===String(activeYear)&&c.active!==false);
    for(const c of inYear){
        const existing=d.feePlans.find(f=>f.active!==false&&String(f.classId)===String(c.id)&&String(f.yearId)===String(activeYear)&&f.feeType==='tuition');
        const fee=existing||Fee.saveDefinition(d,actor,{id:'TUITION-'+activeYear+'-'+c.id,name:'القسط الدراسي',classId:c.id,branchId:c.branchId,yearId:activeYear,
            term:'الفصل الأول',feeType:'tuition',amount:15000,dueDate:start+'-10-01',revenueAccountId:'4101-FEES',active:true});
        fees.set(String(c.id),fee);
    }
    const byCode=new Map(d.students.map(s=>[s.studentNo,s]));
    const enrollment=new Map(d.enrollments.filter(r=>String(r.yearId)===String(activeYear)).map(r=>[String(r.studentId),r]));
    let billed=0,collected=0;
    for(const e of cohort){
        const s=byCode.get('QA'+String(e.no).padStart(5,'0')), c=enrollment.get(String(s.id)).classId, fee=fees.get(String(c));
        const id='SCHOOL-FEE-'+activeYear+'-'+e.no;
        const request={id,number:id,studentId:s.id,classId:c,date:start+'-09-04',term:'الفصل الأول',
            items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:fee.amount}]};
        const i=ERP.invoice(d,actor,request);
        Finance.postInvoiceJournal(d,actor,i);
        billed+=i.total;
        if(e.no%4!==0){
            const amount=e.no%3===0?5000:i.total, bank=e.no%5===0;
            const payId='RECEIPT-'+activeYear+'-'+e.no;
            Finance.post(d,actor,{id:payId,number:payId,type:'receipt',invoiceId:i.id,studentId:s.id,partyType:'student',partyId:s.id,yearId:activeYear,
                accountId:bank?finance.bank:finance.cash,method:bank?'bank':'cash',reference:bank?'TEST-REF-'+payId:'',amount,currency:'YER',date:start+'-10-03',description:'تحصيل القسط الدراسي التجريبي'});
            collected+=amount;
        }
    }
    const key='RENT-'+activeYear,date=start+'-09-01',monthly=activeYear===3?Math.ceil(billed/8):15000;
    const operate=(action,data,at)=>Recurring.apply(d,actor,{id:key+'-'+action,at:at+'T12:00:00.000Z',action,...data});
    operate('define',{input:{id:key,name:'إيجار المبنى '+start,kind:'rent',beneficiary:'مؤجر تجريبي',amount:monthly,
        currency:'YER',start:date,end:(start+1)+'-05-31',frequency:'monthly',dueDay:1}},date);
    operate('schedule',{obligationId:key,until:(start+1)+'-05-31'},date);
    for(let month=0;month<9;month++){
        const mm=new Date(Date.UTC(start,8+month,5)).toISOString().slice(0,10),due=key+':'+mm.slice(0,7);
        Recurring.apply(d,actor,{id:key+'-REC-'+month,at:mm+'T12:00:00.000Z',action:'recognize',date:mm,dueIds:[due]});
        if(month===0)operate('pay',{obligationId:key,date:mm,accountId:finance.cash,allocations:[{dueId:due,amount:Math.min(5000,monthly)}]},mm);
    }
    return {billed,collected,rentAccrued:9*monthly};
}
function distribute(d,y,finance) {
    const actor=d.users[0],start=2022+y;
    const period=Ledger.distributionPeriods392(d).find(p=>p.from===start+'-09-01'&&p.to===(start+1)+'-08-31');
    assert(period);
    if(period.availableCents<=0)return {profit:period.profitCents/100,distributed:0};
    const amount=Math.floor(period.availableCents/200), date=(start+1)+'-09-02';
    const input={id:'PROFIT-'+y,periodId:period.id,date,amount};
    const result=Ledger.distribute(d,actor,input);
    assert.equal(Ledger.distribute(d,actor,input).id,result.id);
    const part=result.parts[0],analytic=Ledger.init(d).analytics.find(a=>a.code==='PROFIT-'+part.id);
    const paid=Math.floor(part.amountCents/400);
    if(paid>0)Ledger.post(d,actor,{number:'PARTNER-PAY-'+y,date,description:'صرف جزئي من نصيب الشريك',reference:result.id,
        lines:[{accountId:'2103-PARTNERS',analyticAccountId:analytic.id,debit:paid},{accountId:'1101-CASH',financialAccountId:finance.cash,credit:paid}]});
    return {profit:period.profitCents/100,distributed:amount,paid};
}
module.exports={initialize,year,distribute};
