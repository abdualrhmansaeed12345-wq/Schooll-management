(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolAccountingV56Core=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const Y326=()=>typeof module==='object'&&module.exports?require('./financial-year326-core.js'):globalThis.SchoolFinancialYear326;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),num=v=>Number.isFinite(Number(v))?Number(v):0,round=v=>Math.round(num(v)*100)/100;
const active=x=>!!x&&x.active!==false&&!x.deletedAt&&!x.cancelled&&!/cancelled|canceled|voided|deleted|ملغ|محذوف/i.test(String(x.status||''));
const defaults=[
 ['1101-CASH','1101','الصناديق والنقدية','asset'],['1102-BANK','1102','البنوك','asset'],['1103-AR','1103','ذمم الطلاب وأولياء الأمور','asset'],['1104-BOOKS','1104','مخزون الكتب والمواد','asset'],['1105-ADVANCES','1105','سلف الموظفين','asset'],['1301-ASSETS','1301','الأصول الثابتة','asset'],['1391-DEPRECIATION','1391','مجمع الإهلاك','contraAsset'],
 ['1106-PREPAID534','1106-534','مصروفات مدفوعة مقدماً','asset'],['2104-ACCRUED534','2104-534','التزامات ومصروفات مستحقة','liability'],
 ['2101-AP','2101','ذمم الموردين','liability'],['2102-SALARY','2102','رواتب مستحقة','liability'],['3101-CAPITAL','3101','رأس مال وحقوق المدرسة','equity'],['3201-RETAINED','3201','الأرباح المرحلة','equity'],
 ['4101-FEES','4101','إيرادات الرسوم الدراسية','revenue'],['4102-BOOKS','4102','إيرادات الكتب والزي','revenue'],['4103-OTHER','4103','إيرادات أخرى','revenue'],['4104-FX-GAIN','4104','أرباح فروق صرف محققة','revenue'],
 ['5101-SALARY','5101','مصروف الرواتب','expense'],['5102-GENERAL','5102','مصروفات مدرسية عامة','expense'],['5103-DISCOUNT','5103','خصومات ومنح الطلاب','expense'],['5104-FX-LOSS','5104','خسائر فروق صرف محققة','expense'],['5201-DEPRECIATION','5201','مصروف إهلاك الأصول','expense']
].map(([id,code,name,type])=>({id,code,name,type,active:true,system:true}));
const accountReferenceKeys=new Set(['debitAccountId','creditAccountId','glAccountId','ledgerAccountId','expenseAccountId','revenueAccountId','receivableAccountId','payableAccountId','inventoryAccountId','salaryAccountId','discountAccountId','capitalAccountId','retainedAccountId']);
const normCode=v=>String(v??'').trim().toUpperCase();
function remapAccountReferences(value,map,seen=new Set()){
 if(!value||typeof value!=='object'||seen.has(value))return;seen.add(value);
 if(Array.isArray(value)){for(const x of value)remapAccountReferences(x,map,seen);return;}
 for(const [k,v] of Object.entries(value)){
  if(accountReferenceKeys.has(k)&&map.has(String(v)))value[k]=map.get(String(v));
  else if(v&&typeof v==='object')remapAccountReferences(v,map,seen);
 }
}
function consolidateAccounts(d){
 d.v12=d.v12||{};const accounts=Array.isArray(d.v12.accounts)?d.v12.accounts:[];d.v12.journalLines=Array.isArray(d.v12.journalLines)?d.v12.journalLines:[];d.v12.ledger250=d.v12.ledger250||{};d.v12.ledger250.analytics=Array.isArray(d.v12.ledger250.analytics)?d.v12.ledger250.analytics:[];
 const byCode=new Map(),remap=new Map(),removed=[],dropRefs=new Set();
 const defaultByCode=new Map(defaults.map(a=>[normCode(a.code),a.id]));
 const score=a=>(String(a.id)===String(defaultByCode.get(normCode(a.code)))?1000:0)+(a.system?100:0)+(a.active!==false?10:0)+(a.posting?2:0);
 for(const a of accounts){const code=normCode(a?.code);if(!a||!code)continue;const prior=byCode.get(code);if(!prior){byCode.set(code,a);continue;}const keep=score(a)>score(prior)?a:prior,drop=keep===a?prior:a;byCode.set(code,keep);dropRefs.add(drop);if(drop.id!=null&&keep.id!=null&&String(drop.id)!==String(keep.id))remap.set(String(drop.id),String(keep.id));removed.push({fromId:String(drop.id??''),toId:String(keep.id??''),code,name:String(drop.name||''),keptName:String(keep.name||'')});}
 if(removed.length){
  for(const line of d.v12.journalLines)if(remap.has(String(line.accountId)))line.accountId=remap.get(String(line.accountId));
  for(const a of d.v12.ledger250.analytics)if(remap.has(String(a.accountId)))a.accountId=remap.get(String(a.accountId));
  for(const a of accounts)if(remap.has(String(a.parentId)))a.parentId=remap.get(String(a.parentId));
  remapAccountReferences(d.settings||{},remap);for(const key of ['financialVouchers','payments','expenses','bookPurchases','purchaseInvoices'])remapAccountReferences(d[key]||[],remap);
  d.v12.accounts=accounts.filter(a=>!dropRefs.has(a));
  d.v12.accountConsolidationLog=Array.isArray(d.v12.accountConsolidationLog)?d.v12.accountConsolidationLog:[];d.v12.accountConsolidationLog.push({at:new Date().toISOString(),kind:'duplicate-code-merge',count:removed.length,rows:removed});d.v12.accountConsolidationLog=d.v12.accountConsolidationLog.slice(-30);
 }
 const valid=new Set((d.v12.accounts||[]).map(a=>String(a.id))),funds=rows(d,'financialAccounts');for(const f of funds){if(!f||f.deletedAt)continue;const expected=(f.type==='bank'?'1102-BANK':(f.type==='cash'||!f.type?'1101-CASH':''));if(expected&&valid.has(expected)&&(!f.glAccountId||!valid.has(String(f.glAccountId))))f.glAccountId=expected;}
 return{merged:removed.length,removed,remap:Object.fromEntries(remap)};
}
function init(d){d.settings=d.settings||{};d.v12=d.v12||{};d.v12.accounts=Array.isArray(d.v12.accounts)?d.v12.accounts:[];d.v12.journalEntries=Array.isArray(d.v12.journalEntries)?d.v12.journalEntries:[];d.v12.journalLines=Array.isArray(d.v12.journalLines)?d.v12.journalLines:[];for(const a of defaults)if(!d.v12.accounts.some(x=>same(x.id,a.id)))d.v12.accounts.push({...a});consolidateAccounts(d);d.schoolAssets=Array.isArray(d.schoolAssets)?d.schoolAssets:[];return d;}
function id(prefix){return prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);}
function dateOk(value,from,to){const v=String(value||'').slice(0,10);return (!from||!v||v>=from)&&(!to||!v||v<=to);}function baseValue(d,row,value){const base=String(d.settings?.baseCurrency||'YER').toUpperCase(),code=String(row?.currency||base).toUpperCase();if(code===base)return round(value);const fixed=num(row?.baseExchangeRate??row?.exchangeRate);if(fixed>0)return round(num(value)*fixed);const c=rows(d,'currencies').find(x=>String(x.code||x.id).toUpperCase()===code),b=rows(d,'currencies').find(x=>String(x.code||x.id).toUpperCase()===base),rate=x=>num(x?.rate)||((num(x?.buyRate)+num(x?.sellRate))/2)||1;return round(num(value)*rate(c)/rate(b));}
function postJournal(d,user,input){
 if(!user||user.active===false)throw Error('لا توجد جلسة مالية فعالة.');
 if(!input||!/^\d{4}-\d{2}-\d{2}$/.test(input.date||'')||Number.isNaN(Date.parse(input.date+'T12:00:00Z'))||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date)throw Error('حدد تاريخ سند قيد صحيحاً.');
 const scope=String(input.yearId||d.settings?.academicYearId||'');if(scope&&Y326().closed(d,scope))throw Error('السنة الدراسية مقفلة للقراءة فقط.');const dateYear=rows(d,'years').find(y=>y.start&&y.end&&input.date>=y.start&&input.date<=y.end&&Y326().closed(d,y.id));if(dateYear)throw Error('تاريخ القيد يقع داخل سنة دراسية مقفلة: '+(dateYear.name||dateYear.id));for(const p of (d.v12?.ledger250?.periods||[]))if(p.status==='closed'&&input.date>=p.from&&input.date<=p.to)throw Error('الفترة المالية مقفلة: '+p.from+' إلى '+p.to+'.');
 const finance517=typeof module==='object'&&module.exports?require('./finance-core.js'):globalThis.SchoolFinanceCore;
 if(!finance517?.assertFinancialDateOpen)throw Error('فحص سنة القيد غير متاح؛ لم يُحفظ القيد.');
 finance517.assertFinancialDateOpen(d,input.date,scope);
 const chart=[...(d.v12?.accounts||[]),...defaults],funds=rows(d,'financialAccounts');
 const lines=(input.lines||[]).map(x=>{
  const debit=Number(x.debit||0),credit=Number(x.credit||0);
  if(!Number.isFinite(debit)||!Number.isFinite(credit)||debit<0||credit<0||debit>1e12||credit>1e12)throw Error('المدين والدائن يجب أن يكونا مبلغين صالحين غير سالبين.');
  if(debit>0&&credit>0)throw Error('سطر القيد يكون مديناً أو دائناً فقط.');
  const line={accountId:String(x.accountId||''),debit:round(debit),credit:round(credit),memo:String(x.memo||'').trim()};
  if(line.debit===0&&line.credit===0)return null;
  const detail=chart.find(a=>same(a.id,line.accountId)&&a.active!==false);
  if(!detail)throw Error('أحد حسابات القيد غير موجود.');
  if(detail.posting===false||detail.level!=null&&Number(detail.level)!==5)throw Error('الترحيل يكون على الحساب التفصيلي في الرتبة الخامسة فقط.');
  for(const key of ['studentId','staffId','supplierId','assetId','costCenterId','branchId'])if(x[key]!=null&&x[key]!=='')line[key]=x[key];
  const kind=line.accountId==='1101-CASH'?'cash':line.accountId==='1102-BANK'?'bank':'';
  if(kind){
   const possible=funds.filter(a=>!a.deletedAt&&a.active!==false&&(a.type||'cash')===kind),fund=x.financialAccountId?possible.find(a=>same(a.id,x.financialAccountId)):possible.length===1?possible[0]:null;
   if(!fund)throw Error('حدد الصندوق أو البنك الفعلي في سطر القيد.');
   const currency=String(fund.currency||d.settings?.baseCurrency||'YER'),exchangeRate=currency===String(d.settings?.baseCurrency||'YER')?1:Number(x.accountExchangeRate||fund.exchangeRate||baseValue(d,{currency},1));
   if(!Number.isFinite(exchangeRate)||exchangeRate<=0)throw Error('سعر صرف حساب الصندوق أو البنك غير صالح.');
   Object.assign(line,{financialAccountId:fund.id,accountCurrency:currency,accountExchangeRate:exchangeRate,accountAmount:round((line.debit-line.credit)/exchangeRate)});
  }
  return line;
 }).filter(Boolean);
 if(lines.length<2)throw Error('أضف طرفين على الأقل لسند القيد.');
 const debit=round(lines.reduce((n,l)=>n+l.debit,0)),credit=round(lines.reduce((n,l)=>n+l.credit,0));if(debit<=0||Math.abs(debit-credit)>.001)throw Error('سند القيد غير متوازن: يجب تساوي المدين والدائن.');
 const existing=d.v12?.journalEntries||[],number=String(input.number||'').trim()||('JV-'+new Date().getFullYear()+'-'+String(existing.filter(x=>x.sourceType==='manualJournal'&&Y326().numberScope(d,x,input.yearId||d.settings?.academicYearId)).length+1).padStart(5,'0'));
 if(existing.some(x=>String(x.number).toLowerCase()===number.toLowerCase()&&Y326().numberScope(d,x,input.yearId||d.settings?.academicYearId)))throw Error('رقم سند القيد مستخدم مسبقاً.');
 init(d);const now=new Date().toISOString(),jid=id('JV'),entry={id:jid,number,date:input.date,description:String(input.description||'سند قيد يدوي').trim(),reference:String(input.reference||'').trim(),sourceType:'manualJournal',sourceId:jid,status:'posted',total:debit,yearId:input.yearId||d.settings.academicYearId||'',createdBy:user.id||'',createdByName:user.name||user.fullName||user.username||'',createdAt:now,updatedAt:now};
 d.v12.journalEntries.unshift(entry);lines.forEach((line,index)=>d.v12.journalLines.push({...line,id:jid+'-'+(index+1),journalId:jid,line:index+1,yearId:entry.yearId}));return entry;
}
function manualFinancialLines(d,filter={},includeFundDocuments=false){
 const entries=d.v12?.journalEntries||[],map=new Map(entries.map(j=>[String(j.id),j])),out=[];let linesByJournal;
 // A balance read owns this index. Preserve the original String-ID matching,
 // line order and duplicates; never cache it across a payment or another read.
 for(const j of entries){if(!active(j)||!['posted','reversed',''].includes(String(j.status||''))||!dateOk(j.date,filter.from,filter.to))continue;if(filter.yearId){if(j.yearId!=null&&j.yearId!==''){if(!same(filter.yearId,j.yearId))continue;}else{const year=rows(d,'years').find(y=>same(y.id,filter.yearId)),at=String(j.date||j.createdAt||'').slice(0,10);if(!(year?.start&&year?.end&&at>=year.start&&at<=year.end))continue;}}
  let origin=j,seen=new Set();while(origin&&(origin.sourceType==='reversal'||origin.reversesJournalId)){if(seen.has(String(origin.id))){origin=null;break;}seen.add(String(origin.id));origin=map.get(String(origin.reversesJournalId||origin.sourceId));}
  if(origin?.sourceType!=='manualJournal'&&!(includeFundDocuments&&['partnerContribution250','upperAdministrationSupply250'].includes(origin?.sourceType)))continue;
  if(!linesByJournal){linesByJournal=new Map();for(const line of d.v12?.journalLines||[]){if(line.journalId==null)continue;const key=String(line.journalId),list=linesByJournal.get(key);if(list)list.push(line);else linesByJournal.set(key,[line]);}}
  if(j.id!=null)for(const line of linesByJournal.get(String(j.id))||[])out.push({entry:j,origin,line});
 }
 return out;
}
function accountMovements(d,accountId,filter={}){
 let result=0;const funds=rows(d,'financialAccounts');
 for(const {line}of manualFinancialLines(d,filter,true)){
  const kind=line.accountId==='1101-CASH'?'cash':line.accountId==='1102-BANK'?'bank':'';if(!kind)continue;
  const possible=funds.filter(x=>!x.deletedAt&&(x.type||'cash')===kind),account=line.financialAccountId?possible.find(x=>same(x.id,line.financialAccountId)):possible.length===1?possible[0]:null;
  if(!account||!same(account.id,accountId))continue;
  const rate=String(account.currency||d.settings?.baseCurrency||'YER')===String(d.settings?.baseCurrency||'YER')?1:Number(line.accountExchangeRate)||baseValue(d,{currency:account.currency},1);
  result+=line.accountAmount!=null?num(line.accountAmount):(num(line.debit)-num(line.credit))/rate;
 }
 return round(result);
}
function manualAccountTotals(d,filter={}){const totals={};for(const {line}of manualFinancialLines(d,filter))totals[line.accountId]=round((totals[line.accountId]||0)+num(line.debit)-num(line.credit));return totals;}

function reverseJournal(d,user,journalId,reason){Y326().assertJournalUnsettled(d,journalId);init(d);const source=d.v12.journalEntries.find(x=>same(x.id,journalId));if(!source||source.status!=='posted')throw Error('القيد غير موجود أو سبق عكسه.');const lines=d.v12.journalLines.filter(x=>same(x.journalId,journalId));if(!lines.length)throw Error('تفاصيل القيد غير موجودة.');const reversal=postJournal(d,user,{number:'REV-'+source.number+'-'+Date.now().toString(36),date:new Date().toISOString().slice(0,10),description:'عكس '+source.number+' — '+String(reason||'تصحيح قيد'),reference:source.number,yearId:source.yearId,lines:lines.map(x=>({...x,accountId:x.accountId,debit:x.credit,credit:x.debit,memo:'عكس: '+(x.memo||source.description)}) )});reversal.sourceType='reversal';reversal.sourceId=source.id;reversal.reversesJournalId=source.id;source.status='reversed';source.reversedAt=new Date().toISOString();source.reversedBy=user?.id||'';return reversal;}
function saveAsset(d,user,input){
 if(!user||user.active===false)throw Error('لا توجد جلسة فعالة لحفظ الأصل.');
 if(!input||!String(input.name||'').trim())throw Error('اسم الأصل مطلوب.');
 const costValue=Number(input.cost),salvageValue=Number(input.salvageValue??0),lifeValue=Number(input.usefulLifeMonths),date=String(input.acquisitionDate||'');
 if(!Number.isFinite(costValue)||costValue<=0||costValue>1e12)throw Error('تكلفة الأصل يجب أن تكون مبلغاً صالحاً أكبر من صفر.');
 if(!Number.isFinite(salvageValue)||salvageValue<0||salvageValue>=costValue)throw Error('القيمة التخريدية يجب أن تكون مبلغاً صالحاً أقل من التكلفة.');
 if(!Number.isInteger(lifeValue)||lifeValue<1||lifeValue>1200)throw Error('حدد العمر الإنتاجي بعدد صحيح من الأشهر.');
 const timestamp=Date.parse(date+'T12:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==date)throw Error('حدد تاريخ شراء أصل صحيحاً.');
 const existing=rows(d,'schoolAssets'),original=existing.find(x=>same(x.id,input.id));
 if(input.id&&!original)throw Error('الأصل المطلوب تعديله غير موجود.');
 const code=String(input.code||'').trim()||original?.code||('AST-'+String(existing.length+1).padStart(5,'0'));
 if(existing.some(x=>x!==original&&String(x.code).toLowerCase()===code.toLowerCase()))throw Error('كود الأصل مستخدم مسبقاً.');
 const base=String(d.settings?.baseCurrency||'YER').toUpperCase(),currency=String(input.currency||original?.currency||base).toUpperCase();
 const supplied=input.exchangeRate!=null&&String(input.exchangeRate).trim()!=='';
 let rate=supplied?Number(input.exchangeRate):currency===base?1:currency===original?.currency&&Number(original?.exchangeRate)>0?Number(original.exchangeRate):null;
 if(rate==null){if(!rows(d,'currencies').some(c=>String(c.code||c.id).toUpperCase()===currency))throw Error('أدخل سعر صرف عملة الأصل.');rate=baseValue(d,{currency},1);}
 if(!Number.isFinite(rate)||rate<=0)throw Error('سعر صرف الأصل يجب أن يكون رقماً صالحاً أكبر من صفر.');
 if(currency===base)rate=1;
 const cost=round(costValue),salvage=round(salvageValue);
 if(!Number.isFinite(cost*rate)||cost*rate>1e12)throw Error("قيمة الأصل المحولة خارج النطاق المسموح.");
 const baseCost=round(cost*rate),baseSalvageValue=round(salvage*rate);
 if(!Number.isFinite(baseCost)||baseCost>1e12||cost<=0||salvage>=cost)throw Error('قيم الأصل بعد التقريب والتحويل خارج النطاق المسموح.');
 const now=new Date().toISOString(),record={code,name:String(input.name).trim(),category:String(input.category||'أثاث وتجهيزات').trim(),acquisitionDate:date,cost,salvageValue:salvage,usefulLifeMonths:lifeValue,location:String(input.location||'').trim(),custodianId:String(input.custodianId||rows(d,'staff').find(x=>String(x.fullName||x.name||'').trim()===String(input.custodian||'').trim())?.id||'').trim(),custodian:String(input.custodian||'').trim(),currency,exchangeRate:rate,baseCost,baseSalvageValue,status:String(input.status||'مستخدم'),notes:String(input.notes||'').trim(),active:input.active!==false,updatedAt:now,updatedBy:user.id||''};
 init(d);const row=original||{id:id('AST'),createdAt:now,createdBy:user.id||''};Object.assign(row,record);if(!original)d.schoolAssets.unshift(row);return row;
}

function monthsBetween(from,to){const a=new Date(String(from).slice(0,10)+'T12:00:00'),b=new Date(String(to).slice(0,10)+'T12:00:00');if(Number.isNaN(a.valueOf())||Number.isNaN(b.valueOf())||b<a)return 0;let m=(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth();if(b.getDate()>=a.getDate())m++;return Math.max(0,m);}
function assetBookValue(asset,asOf=new Date().toISOString().slice(0,10)){const cost=round(asset.baseCost??asset.cost),salvage=round(asset.baseSalvageValue??asset.salvageValue),life=Math.max(1,Math.floor(num(asset.usefulLifeMonths))),months=Math.min(life,monthsBetween(asset.acquisitionDate,asOf)),monthly=(cost-salvage)/life,depreciation=round(Math.min(cost-salvage,monthly*months));return {cost,salvage,life,months,depreciation,bookValue:round(cost-depreciation)};}
// Report reads reuse the existing ledger (including its historical-document fallback).
// Own chart initialization here: viewing a report must not append ledger groups to live data.
function reportBook504(d){
 const L=typeof module==='object'&&module.exports?require('./ledger250-core.js'):globalThis.SchoolLedger250;
 if(!L?.book)throw Error('خدمة الأستاذ العام غير جاهزة؛ أعد فتح التقرير بعد اكتمال التحميل.');
 const lazy=globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723:null;
 const work={...d,settings:lazy?lazy.cloneJson(d.settings||{}):JSON.parse(JSON.stringify(d.settings||{})),financialAccounts:lazy?lazy.cloneJson(rows(d,'financialAccounts')):rows(d,'financialAccounts').map(a=>({...a})),v12:{...d.v12,accounts:lazy?lazy.cloneJson(rows(d.v12,'accounts')):rows(d.v12,'accounts').map(a=>({...a})),journalEntries:lazy?lazy.cloneJson(rows(d.v12,'journalEntries')):rows(d.v12,'journalEntries').slice(),journalLines:lazy?lazy.cloneJson(rows(d.v12,'journalLines')):rows(d.v12,'journalLines').map(l=>({...l})),accountConsolidationLog:lazy?lazy.cloneJson(rows(d.v12,'accountConsolidationLog')):rows(d.v12,'accountConsolidationLog').slice(),ledger250:lazy?lazy.cloneJson(d.v12?.ledger250||{}):JSON.parse(JSON.stringify(d.v12?.ledger250||{}))}};
 for(const key of ['financialVouchers','payments','expenses','bookPurchases','purchaseInvoices'])work[key]=lazy?lazy.cloneJson(rows(d,key)):JSON.parse(JSON.stringify(rows(d,key)));
 const book=L.book(work);return {...book,accounts:work.v12.accounts};
}
function reportBalances504(d,book,filter={},includeClosing=false,includeOpening=false){
 const totals=new Map();
 for(const entry of book.entries){const day=String(entry.date||'').slice(0,10);
  // A managed year-opening journal is a carried copy, not a second economic
  // event. The complete school ledger retains its source-year documents.
  // Unlinked/imported opening journals remain real opening balances.
  if(entry.sourceType==='yearOpening292'&&rows(d.v12,'yearClosings').some(c=>c.status==='posted'&&same(c.openingJournalId,entry.id)&&same(c.toYearId,entry.yearId)))continue;
  if(filter.to&&day>filter.to||!includeOpening&&filter.from&&day<filter.from)continue;
  if(filter.yearId&&filter.yearId!=='*'&&!Y326().inYear(d,entry,filter.yearId))continue;
  if(!includeClosing&&['periodClose250','periodReopen250'].includes(entry.sourceType))continue;
  for(const line of entry.lines){const id=String(line.accountId),cents=Math.round(num(line.debit)*100)-Math.round(num(line.credit)*100);totals.set(id,(totals.get(id)||0)+cents);}
 }
 return id=>(totals.get(String(id))||0)/100;
}
function businessTotals(d,filter={},reportBook){
 const book=reportBook||reportBook504(d),period=reportBalances504(d,book,filter),position=reportBalances504(d,book,filter,true,true),result={invoiceIssued:0,collected:0,receivables:position('1103-AR'),otherRevenue:0,revenue:0,purchaseExpense:0,salaryExpense:0,otherExpense:0,depreciationExpense:0,expenses:0,profit:0,advances:position('1105-ADVANCES'),supplierLiability:-position('2101-AP'),bookSales:-period('4102-BOOKS'),bookCostOfSales:period('5202-BOOK-COST'),inventoryPurchases:0,unvaluedBookSales:0};
 for(const account of book.accounts){const value=period(account.id);if(account.type==='revenue'){if(['4101-FEES','4102-BOOKS'].includes(account.id))result.invoiceIssued=round(result.invoiceIssued-value);else result.otherRevenue=round(result.otherRevenue-value);}else if(account.type==='expense'){const key=account.id==='5101-SALARY'?'salaryExpense':account.id==='5202-BOOK-COST'?'purchaseExpense':account.id==='5201-DEPRECIATION'?'depreciationExpense':'otherExpense';result[key]=round(result[key]+value);}}
 // Older charts use the existing general-expense account for derived book
 // costs. Classify that source here without creating or renaming chart IDs.
 const derivedCost=reportBalances504(d,{entries:book.entries.filter(e=>['bookCost','bookCost-reversal'].includes(e.sourceType))},filter)('5102-GENERAL');result.bookCostOfSales=round(result.bookCostOfSales+derivedCost);result.purchaseExpense=round(result.purchaseExpense+derivedCost);result.otherExpense=round(result.otherExpense-derivedCost);
 result.revenue=round(result.invoiceIssued+result.otherRevenue);result.expenses=round(result.purchaseExpense+result.salaryExpense+result.otherExpense+result.depreciationExpense);result.profit=round(result.revenue-result.expenses);result.bookProfit=round(result.bookSales-result.bookCostOfSales);
 const inPeriod=row=>active(row)&&dateOk(row.date||row.createdAt,filter.from,filter.to)&&(!filter.yearId||filter.yearId==='*'||Y326().inYear(d,row,filter.yearId));
 for(const invoice of rows(d,'invoices').filter(inPeriod))result.unvaluedBookSales+=(invoice.items||[]).filter(l=>l.type==='book'&&l.costKnown!==true).length;
 for(const voucher of rows(d,'financialVouchers').filter(inPeriod))if(voucher.type==='receipt'&&(voucher.invoiceId||(voucher.allocations||[]).some(a=>a.targetType==='invoice')))result.collected=round(result.collected+num(voucher.baseAmount??baseValue(d,voucher,voucher.amount)));
 for(const entry of book.entries)if(['purchase','bookPurchase','bookPurchases'].includes(entry.sourceType)&&inPeriod(entry))for(const line of entry.lines)if(line.accountId==='1104-BOOKS')result.inventoryPurchases=round(result.inventoryPurchases+num(line.debit)-num(line.credit));
 return result;
}
// Cash management result is a separate view of the same posted book. It never
// changes the accrual ledger, invoice balances or a historical exchange rate.
function cashTotals524(d,filter={},reportBook){
 const book=reportBook||reportBook504(d),accounts=new Map(book.accounts.map(a=>[String(a.id),a]));
 const out={basis:'cash',invoiceIssued:0,otherRevenue:0,bookSales:0,revenue:0,purchaseExpense:0,salaryExpense:0,otherExpense:0,depreciationExpense:0,expenses:0,profit:0,cashReceived:0,cashPaid:0,excludedNet:0,diagnostics:[]};
 const cash=l=>['1101-CASH','1102-BANK'].includes(String(l.accountId)),net=l=>Math.round(num(l.credit)*100)-Math.round(num(l.debit)*100),sums=new Map();
 const add=(key,value)=>sums.set(key,(sums.get(key)||0)+value);
 for(const entry of book.entries){
  const day=String(entry.date||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||filter.from&&day<filter.from||filter.to&&day>filter.to||filter.yearId&&filter.yearId!=='*'&&!Y326().inYear(d,entry,filter.yearId))continue;
  if(['openingFund','yearOpening292','periodClose250','periodReopen250'].includes(entry.sourceType))continue;
  const funds=entry.lines.filter(cash);if(!funds.length)continue;
  if(entry.lines.reduce((n,l)=>n+net(l),0)!==0){out.diagnostics.push('استبعد من النتيجة النقدية قيد غير متوازن: '+(entry.number||entry.id));continue;}
  const other=entry.lines.filter(l=>!cash(l)),movement=-funds.reduce((n,l)=>n+net(l),0);
  // Bank/cash transfers are movements of the school's own money.
  if(!other.length)continue;
  for(const l of funds){const value=-net(l);add(value>=0?'cashReceived':'cashPaid',Math.abs(value));}
  const economic=other.filter(l=>!['4104-FX-GAIN','5104-FX-LOSS'].includes(l.accountId));
  // A settlement's cash result uses the money received/paid, including its
  // realised FX difference, rather than counting the carried debt as cash.
  if(economic.length&&economic.every(l=>l.accountId==='1103-AR')){add('invoiceIssued',movement);continue;}
  if(economic.length&&economic.every(l=>l.accountId==='2101-AP')){add('purchaseExpense',-movement);continue;}
  for(const l of other){const value=net(l),account=accounts.get(String(l.accountId));
   if(l.accountId==='1103-AR'||l.accountId==='4101-FEES'){add('invoiceIssued',value);}
   else if(account?.type==='revenue'){add('otherRevenue',value);if(l.accountId==='4102-BOOKS')add('bookSales',value);}
   else if(['2101-AP','1104-BOOKS'].includes(l.accountId))add('purchaseExpense',-value);
   else if(['2102-SALARY','5101-SALARY'].includes(l.accountId))add('salaryExpense',-value);
   else if(account?.type==='expense')add('otherExpense',-value);
   else add('excludedNet',value); // Capital, loans, assets and staff advances.
  }
 }
 for(const [key,value]of sums)out[key]=value/100;
 out.revenue=round(out.invoiceIssued+out.otherRevenue);out.expenses=round(out.purchaseExpense+out.salaryExpense+out.otherExpense);out.profit=round(out.revenue-out.expenses);
 out.collected=out.invoiceIssued;out.diagnostics=[...new Set(out.diagnostics)];return out;
}
// 547: Prove the displayed book margin from the five (or any number of)
// *sold* book lines and their related posted revenue/COGS journal entries.
// This is a read-only reconciliation, never a second posting engine. A manual
// or unrelated revenue/cost entry must not silently inflate book-sale profit.
function bookMarginProof547(d,filter={},book,totals){
 const image=book||reportBook504(d),all=rows(d,'invoices'),byId=new Map(all.filter(x=>x?.id!=null&&(x.items||[]).some(l=>l.type==='book')).map(x=>[String(x.id),x]));
 const selected=rows(d,'years').find(y=>same(y.id,filter.yearId)),byEntry=new Map(image.entries.filter(e=>e.id!=null).map(e=>[String(e.id),e]));
 const selectedEntry=e=>{
  const day=String(e.date||'').slice(0,10);
  if(filter.from&&day<filter.from||filter.to&&day>filter.to)return false;
  if(!filter.yearId||filter.yearId==='*')return true;
  return e.yearId!=null&&e.yearId!==''?same(e.yearId,filter.yearId):
   !!(selected?.start&&selected?.end&&day>=selected.start&&day<=selected.end);
 };
 const costs=new Map(),revenue=new Map(),sourceCount=new Map();
 const getOwner=e=>{
  const type=String(e.sourceType||'');
  if(['invoice','invoice-reversal','bookCost','bookCost-reversal'].includes(type))return String(e.invoiceId||e.sourceId||'');
  if(type==='reversal'&&e.reversesJournalId){
   const old=byEntry.get(String(e.reversesJournalId));
   return old?getDirectOwner(old):'';
  }
  return '';
 };
 const getDirectOwner=e=>['invoice','invoice-reversal','bookCost','bookCost-reversal'].includes(String(e.sourceType||''))?String(e.invoiceId||e.sourceId||''):'';
 const add=(map,id,cents)=>map.set(id,(map.get(id)||0)+cents);
 for(const entry of image.entries){
  if(!selectedEntry(entry))continue;
  const invoiceId=getOwner(entry),invoice=byId.get(invoiceId);if(!invoice)continue;
  const bookCostEntry=['bookCost','bookCost-reversal'].includes(entry.sourceType)||
   entry.sourceType==='reversal'&&['bookCost','bookCost-reversal'].includes(byEntry.get(String(entry.reversesJournalId))?.sourceType);
  const income=entry.lines.filter(l=>String(l.accountId)==='4102-BOOKS').reduce((n,l)=>n+Math.round(num(l.credit)*100)-Math.round(num(l.debit)*100),0);
  const cogs=entry.lines.filter(l=>String(l.accountId)==='5202-BOOK-COST'||bookCostEntry&&String(l.accountId)==='5102-GENERAL').reduce((n,l)=>n+Math.round(num(l.debit)*100)-Math.round(num(l.credit)*100),0);
  if(income)add(revenue,invoiceId,income);
  if(cogs)add(costs,invoiceId,cogs);
  const type=entry.sourceType==='reversal'?byEntry.get(String(entry.reversesJournalId))?.sourceType:entry.sourceType;
  if(['invoice','invoice-reversal'].includes(type))add(sourceCount,invoiceId,type==='invoice'?1:-1);
 }
 const moneyCents=v=>Math.round(round(v)*100),totalSales=[...revenue.values()].reduce((a,b)=>a+b,0),
 totalCost=[...costs.values()].reduce((a,b)=>a+b,0),issues=[],proof=[];
 const bookedSales=moneyCents(totals?.bookSales||0),bookedCost=moneyCents(totals?.bookCostOfSales||0);
 if(totalSales!==bookedSales)issues.push('توجد قيود إيراد كتب لا تتطابق مع فواتير بيع الكتب؛ راجع دفتر الأستاذ.');
 if(totalCost!==bookedCost)issues.push('توجد قيود تكلفة كتب لا تتطابق مع فواتير بيع الكتب؛ راجع تكاليف المبيعات.');
 for(const [id,invoice]of byId){
  const activeEntries=sourceCount.get(id)||0;
  const relevant=revenue.has(id)||costs.has(id)||activeEntries!==0;
  if(!relevant)continue;
  const books=(invoice.items||[]).filter(l=>l.type==='book');
  if(books.some(l=>l.costKnown!==true||!Number.isFinite(Number(l.unitCost))||!Number.isFinite(Number(l.quantity??1)))){
   issues.push('فاتورة بيع كتب بلا تكلفة شراء مثبتة في تاريخها.');continue;
  }
  // The booked 4102 revenue must ALSO match the true book lines on the
  // saved invoice, after the original proportional discount and invoice FX.
  // A balanced but misclassified GL entry cannot prove 5 sold books' profit.
  const lines=invoice.items||[],lineGross=line=>num(line.quantity??1)*num(line.unitPrice??0);
  const invoiceGross=lines.reduce((sum,line)=>sum+lineGross(line),0),
        booksGross=books.reduce((sum,line)=>sum+lineGross(line),0);
  const netInvoice=Number(invoice.total??invoice.grandTotal??invoice.netTotal??invoice.amount??invoiceGross);
  if(!Number.isFinite(invoiceGross)||invoiceGross<=0||!Number.isFinite(netInvoice)||netInvoice<0||
     lines.some(line=>!Number.isFinite(Number(line.quantity??1))||!Number.isFinite(Number(line.unitPrice??0))||lineGross(line)<0)){
   issues.push('قيمة سطور فاتورة بيع الكتب غير صالحة للمطابقة مع قيد البيع.');
  }else{
   const expectedSaleCents=moneyCents(baseValue(d,invoice,netInvoice)*booksGross/invoiceGross)*activeEntries;
   if(Math.abs(expectedSaleCents-(revenue.get(id)||0))>1)
    issues.push('إيراد بيع الكتب في القيد لا يطابق صافي قيم الكتب في الفاتورة، بعد الخصم وسعر صرفها المثبت.');
  }
  // A purchase is recorded at its own historical FX rate. A sale must not
  // revalue the unit purchase cost using the sale's currency/rate.
  const expected=books.reduce((sum,line)=>{
   const purchase=rows(d,'bookPurchases').find(p=>same(p.id,line.purchaseId));
   const value=num(line.quantity??1)*num(line.unitCost);
   return sum+(purchase?baseValue(d,purchase,value):round(value));
  },0);
  const expectedCents=moneyCents(expected)*activeEntries,actualCents=costs.get(id)||0;
  if(activeEntries!==0&&Math.abs(expectedCents-actualCents)>1)issues.push('تكلفة فاتورة الكتب لا تطابق تكلفة الشراء المثبتة في سطور الفاتورة.');
  proof.push({invoiceId:id,bookLineCount:books.length,bookUnitCount:books.reduce((n,line)=>n+num(line.quantity??1),0),netSales:(revenue.get(id)||0)/100,cost:actualCents/100,margin:((revenue.get(id)||0)-actualCents)/100});
 }
 if(totals?.unvaluedBookSales>0)issues.push('بعض فواتير الكتب تفتقد تكلفة شراء موثقة.');
 return {verified:issues.length===0,bookSales:totalSales/100,bookCostOfSales:totalCost/100,
  bookProfit:(totalSales-totalCost)/100,invoiceCount:proof.length,bookLineCount:proof.reduce((n,x)=>n+x.bookLineCount,0),bookUnitCount:proof.reduce((n,x)=>n+x.bookUnitCount,0),
  reasons:[...new Set(issues)],details:proof};
}
function profitComparison524(d,filter={}){
 const book=reportBook504(d),accrual=businessTotals(d,filter,book),margin=bookMarginProof547(d,filter,book,accrual);
 // An unproved number is not a profit. Keep the raw ledger values available
 // for reconciliation without silently restating signed historical journals.
 accrual.bookMarginProof547=margin;
 if(!margin.verified)accrual.bookProfit=null;
 else accrual.bookProfit=margin.bookProfit;
 return {accrual,cash:cashTotals524(d,filter,book)};
}
// 592: Read-only invoice breakdown. The invoice total is authoritative;
// unknown historic line differences are displayed, not silently assigned to tuition.
const feeLabels592={tuition:'رسوم الدراسة',uniform:'رسوم الزي المدرسي',transport:'رسوم النقل',books:'رسوم الكتب',registration:'رسوم التسجيل',activity:'رسوم الأنشطة',exam:'رسوم الاختبارات',service:'خدمات إضافية',penalty:'غرامات',other:'بنود غير مصنفة'};
function feeCategory592(l){
 const type=String(l?.feeType||'').toLowerCase(),code=String(l?.serviceCode||'').toLowerCase(),name=String(l?.name||'');
 if(l?.catalogUniform710===true||l?.uniform571?.version===571||code.startsWith('uniform571:')||type==='uniform')return 'uniform';
 if(l?.isTransport===true||type==='transport'||code.startsWith('transport'))return 'transport';
 if(l?.type==='book'||type==='books'||l?.bookId)return 'books';
 if(Object.hasOwn(feeLabels592,type))return type;
 if(Object.hasOwn(feeLabels592,code))return code;
 if(/زي مدرسي|الزي|ملابس/.test(name))return 'uniform';
 if(/نقل|مواصلات|حافلة|باص/.test(name))return 'transport';
 if(/كتب|كتاب/.test(name))return 'books';
 if(/رسوم (الدراسة|دراسية|التعليم)|قسط دراسي/.test(name))return 'tuition';
 if(/تسجيل/.test(name))return 'registration';
 return 'other';
}
function invoiceBreakdown592(d,invoices){
 const groups=new Map(),seen=new Set(),diagnostics=[],cents=v=>Math.round(num(v)*100),amount=v=>v/100;
 for(const inv of (invoices||[]).filter(active).filter(i=>!i.cancelledAt&&!i.canceledAt)){
  const key=inv.id==null?'legacy:'+JSON.stringify([inv.number,inv.date,inv.studentId,inv.total??inv.amount,inv.currency]):String(inv.id);if(seen.has(key))continue;seen.add(key);
  const currency=String(inv.currency||d.settings?.legacyCurrency||d.settings?.baseCurrency||'YER').toUpperCase(),group=groups.get(currency)||{currency,items:[],invoices:[],categories:new Map(),gross:0,discount:0,net:0};
  const total=cents(inv.total??inv.grandTotal??inv.netTotal??inv.amount),discount=cents(inv.discount??inv.discountAmount??0),gross=total+discount;
  const add=(category,label,qty,unit,value)=>{group.categories.set(category,(group.categories.get(category)||0)+value);group.items.push({invoiceId:inv.id,number:inv.number||inv.id,date:inv.date||'',category:feeLabels592[category],label,quantity:qty,unitPrice:unit,amount:amount(value)});};
  let sum=0;
  for(const line of Array.isArray(inv.items)?inv.items:[]){
   const qty=Number(line.quantity??1),unit=Number(line.unitPrice??line.price);
   if(!Number.isFinite(qty)||qty<=0||!Number.isFinite(unit)||unit<0){diagnostics.push('بند فاتورة غير مكتمل: '+(inv.number||inv.id));continue;}
   const value=cents(qty*unit);sum+=value;add(feeCategory592(line),String(line.name||line.description||'بند فاتورة'),qty,unit,value);
  }
  if(sum!==gross){
   add('other',sum>gross?'فرق تسوية البنود — يحتاج مراجعة':'مبلغ غير مصنف من الفاتورة الأصلية',null,null,gross-sum);
   diagnostics.push('تفاصيل الفاتورة '+(inv.number||inv.id)+' لا تطابق إجماليها قبل الخصم؛ ظهر الفرق مستقلًا.');
  }
  group.gross+=gross;group.discount+=discount;group.net+=total;group.invoices.push({id:inv.id,number:inv.number||inv.id,date:inv.date||'',gross:amount(gross),discount:amount(discount),net:amount(total)});groups.set(currency,group);
 }
 return {groups:[...groups.values()].map(g=>({...g,gross:amount(g.gross),discount:amount(g.discount),net:amount(g.net),categories:[...g.categories].map(([key,value])=>({key,label:feeLabels592[key],amount:amount(value)}))})),diagnostics:[...new Set(diagnostics)]};
}
// The historical chart intentionally shares 4102 between physical books and
// school uniforms. Prove the combined original journal against its saved
// invoice, then split only the reporting copy; never modify real accounts.
function bookMarginSplit592(d,filter,book,totals){
 const invoices=new Map(rows(d,'invoices').map(i=>[String(i.id),i])),originals=new Map(book.entries.map(e=>[String(e.id),e]));
 const finance=typeof module==='object'&&module.exports?require('./finance-core.js'):globalThis.SchoolFinanceCore;
 if(!finance?.invoiceRevenueLines)return bookMarginProof547(d,filter,book,totals);
 const modified=book.entries.map(e=>{
  const original=e.sourceType==='reversal'?originals.get(String(e.reversesJournalId)):e;
  if(!original||!['invoice','invoice-reversal'].includes(original.sourceType))return e;
  const invoice=invoices.get(String(original.invoiceId||original.sourceId));if(!invoice)return e;
  const items=Array.isArray(invoice.items)?invoice.items:[];
  const shared=items.filter(l=>String(l.revenueAccountId||(l.type==='book'?'4102-BOOKS':'4101-FEES'))==='4102-BOOKS');
  const uniform=shared.filter(l=>feeCategory592(l)==='uniform');
  if(!uniform.length||shared.some(l=>l.type!=='book'&&feeCategory592(l)!=='uniform'))return e;
  const gross=l=>num(l.quantity??1)*num(l.unitPrice),allGross=items.reduce((n,l)=>n+gross(l),0),bookGross=shared.filter(l=>l.type==='book').reduce((n,l)=>n+gross(l),0);
  if(allGross<=0||items.some(l=>!Number.isFinite(Number(l.quantity??1))||!Number.isFinite(Number(l.unitPrice))||gross(l)<0))return e;
  const value=baseValue(d,invoice,invoice.total??invoice.grandTotal??invoice.netTotal??invoice.amount),expected=finance.invoiceRevenueLines(invoice,value).filter(l=>l.accountId==='4102-BOOKS').reduce((n,l)=>n+num(l.credit)-num(l.debit),0);
  const lines=e.lines.filter(l=>String(l.accountId)==='4102-BOOKS'),actual=round(lines.reduce((n,l)=>n+num(l.credit)-num(l.debit),0));
  const direction=(original.sourceType==='invoice-reversal'?-1:1)*(e.sourceType==='reversal'?-1:1);
  if(lines.length!==1||Math.abs(actual-expected*direction)>.01)return e;
  const bookAmount=round(value*bookGross/allGross)*direction;
  return {...e,lines:e.lines.map(l=>l===lines[0]?{...l,credit:Math.max(0,bookAmount),debit:Math.max(0,-bookAmount)}:l)};
 });
 const adjusted={...book,entries:modified},netSales=round(-reportBalances504(d,adjusted,filter)('4102-BOOKS'));
 return bookMarginProof547(d,filter,adjusted,{...totals,bookSales:netSales});
}
// 593: account balances use the same posted book as the existing statements.
function debitCredit593(d,filter={}){
 const book=reportBook504(d),groups=new Map(),accounts=new Map(book.accounts.map(a=>[String(a.id),a])),sources=new Map(book.entries.map(e=>[String(e.id),e]));
 const watched=new Set(['1103-AR','1105-ADVANCES','2101-AP','2102-SALARY','2104-ACCRUED534','1106-PREPAID534']);
 const indexes595=new Map(),voucherIndex595=new Map(),warnings595=new Set(book.diagnostics||[]);
 const byId=(table,id)=>{if(id==null||id==='')return undefined;if(!indexes595.has(table)){const map=new Map();for(const row of rows(d,table))if(row.id!=null&&!map.has(String(row.id)))map.set(String(row.id),row);indexes595.set(table,map);}return indexes595.get(table).get(String(id));};
 for(const v of rows(d,'financialVouchers'))for(const id of [v.id,v.journalSourceId,v.id==null?null:'P-'+v.id,v.id==null?null:'E-'+v.id])if(id!=null&&id!==''&&!voucherIndex595.has(String(id)))voucherIndex595.set(String(id),v);
 const owner=(entry,line)=>{
  const original=sources.get(String(entry.reversesJournalId||''))||entry;
  const source=String(original.sourceId||''),voucher=voucherIndex595.get(source),invoice=byId('invoices',source)||byId('invoices',voucher?.invoiceId),purchase=byId('bookPurchases',source)||byId('bookPurchases',voucher?.purchaseId);
  let type='',id='';
  if(line.accountId==='1103-AR'){type='student';id=line.studentId||voucher?.studentId||invoice?.studentId||'';}
  else if(['1105-ADVANCES','2102-SALARY'].includes(line.accountId)){type='staff';id=line.staffId||voucher?.staffId||'';}
  else if(line.accountId==='2101-AP'){type='supplier';id=line.supplierId||voucher?.supplierId||purchase?.supplierId||'';}
  else {type='obligation';id=line.supplierId||voucher?.supplierId||'';}
  const record=byId(type==='student'?'students':type==='staff'?'staff':'suppliers',id);
  if(!id){const witness=String(original.id||entry.id||source);warnings595.add('طرف غير محدد في قيد الذمم: '+(original.number||witness));return {type,id:'',unresolved:true,groupKey:witness,label:'طرف غير محدد — '+(original.number||witness)};}
  if(!record&&type!=='obligation')warnings595.add('مرجع طرف غير موجود في كشف الذمم: '+type+' / '+id);
  return {type,id:String(id),unresolved:!record&&type!=='obligation',groupKey:String(id),label:record?.fullName||record?.name||record?.supplier||id};
 };
 const selected=rows(d,'years').find(y=>same(y.id,filter.yearId)),requested=filter.to||new Date().toISOString().slice(0,10),asOf=selected?.end&&selected.end<requested?selected.end:requested;
 for(const e of book.entries){
  const day=String(e.date||'').slice(0,10);
  if(day>asOf||['periodClose250','periodReopen250'].includes(e.sourceType))continue;
  if(e.sourceType==='yearOpening292'&&rows(d.v12,'yearClosings').some(c=>c.status==='posted'&&same(c.openingJournalId,e.id)&&same(c.toYearId,e.yearId)))continue;
  const inYear=!filter.yearId||filter.yearId==='*'||(e.yearId!=null&&e.yearId!==''?same(e.yearId,filter.yearId):!!(selected?.start&&selected?.end&&day>=selected.start&&day<=selected.end));
  const inPeriod=inYear&&(!filter.from||day>=filter.from);
  for(const l of e.lines){
   const accountId=String(l.accountId);if(!watched.has(accountId))continue;
   const p=owner(e,l),key=JSON.stringify([accountId,p.type,p.groupKey]),g=groups.get(key)||{accountId,account:accounts.get(accountId)?.name||accountId,...p,opening:0,debit:0,credit:0,balance:0};
   const debit=Math.round(num(l.debit)*100),credit=Math.round(num(l.credit)*100);g.balance+=debit-credit;
   if(inPeriod){
    g.debit+=debit;g.credit+=credit;
    if(filter.supplierMovements696&&p.type==='supplier'){
     (g.movements||=[]).push({date:day,number:e.number||e.sourceId||e.id,label:e.description||l.description||e.sourceType,debit:debit/100,credit:credit/100});
    }
   }else g.opening+=debit-credit;
   groups.set(key,g);
  }
 }
 const result=[...groups.values()].map(g=>({...g,opening:g.opening/100,debit:g.debit/100,credit:g.credit/100,balance:g.balance/100,receivable:Math.max(0,g.balance)/100,payable:Math.max(0,-g.balance)/100})).filter(g=>g.opening||g.debit||g.credit||g.balance);
 result.sort((a,b)=>a.type.localeCompare(b.type)||String(a.label).localeCompare(String(b.label),'ar')||a.accountId.localeCompare(b.accountId));
 const total=(k)=>round(result.reduce((n,g)=>n+g[k],0));
 const summaries595=['student','staff','supplier','obligation'].map(type=>{const list=result.filter(g=>g.type===type),sum=key=>round(list.reduce((n,g)=>n+g[key],0));return {type,opening:sum('opening'),debit:sum('debit'),credit:sum('credit'),receivable:sum('receivable'),payable:sum('payable'),unresolved:list.filter(g=>g.unresolved).length};});
 return {asOf,rows:result,receivable:total('receivable'),payable:total('payable'),debit:total('debit'),credit:total('credit'),summaries595,unresolved595:result.filter(g=>g.unresolved).length,diagnostics:[...warnings595]};
}
function profitDetail592(d,filter={}){
 const book=reportBook504(d),period=reportBalances504(d,book,filter),accrual=businessTotals(d,filter,book),cash=cashTotals524(d,filter,book),margin=bookMarginSplit592(d,filter,book,accrual);
 const invoices=rows(d,'invoices').filter(i=>active(i)&&!i.cancelledAt&&!i.canceledAt&&dateOk(i.date||i.createdAt,filter.from,filter.to)&&(!filter.yearId||filter.yearId==='*'||Y326().inYear(d,i,filter.yearId)));
 const breakdown=invoiceBreakdown592(d,invoices),byInvoice=new Set(invoices.map(i=>String(i.id)));
 const voucherMap=new Map(),purchaseMap=new Map(rows(d,'bookPurchases').map(p=>[String(p.id),p]));
 for(const v of rows(d,'financialVouchers'))for(const key of [v.id,v.journalSourceId,'P-'+v.id,'E-'+v.id])if(key!=null)voucherMap.set(String(key),v);
 for(const v of [...rows(d,'payments'),...rows(d,'expenses')])if(!voucherMap.has(String(v.id)))voucherMap.set(String(v.id),v);
 const originals=new Map(book.entries.map(e=>[String(e.id),e]));
 const context=e=>{const original=originals.get(String(e.reversesJournalId||e.sourceId))||e,v=voucherMap.get(String(original.sourceId))||{},p=purchaseMap.get(String(v.purchaseId||original.sourceId))||{};return {v,p,description:[original.description,v.description,v.expenseKind,v.category,p.description].filter(Boolean).join(' '),original};};
 const costLabel=(e,a)=>{
  const x=context(e),s=x.description;
  if(a.id==='5202-BOOK-COST'||['bookCost','bookCost-reversal'].includes(e.sourceType))return 'تكلفة الكتب المباعة';
  if(x.p.uniformInvoiceId571)return 'تكلفة تفصيل الزي المدرسي';
  if(a.id==='5103-DISCOUNT')return 'خصومات ومنح مرحلة بقيد مستقل';
  if(a.id==='5101-SALARY')return 'الرواتب والأجور';
  if(a.id==='5201-DEPRECIATION')return 'إهلاك الأصول';
  if(a.id==='5104-FX-LOSS')return 'خسائر فروق الصرف';
  if(/كهرباء|electricity/i.test(s))return 'الكهرباء';
  if(/مياه|الماء|water/i.test(s))return 'المياه';
  if(/إيجار|ايجار|rent/i.test(s))return 'الإيجار';
  if(/وقود|ديزل|بنزين|fuel/i.test(s))return 'الوقود والنقل';
  if(/صيانة|maintenance/i.test(s))return 'الصيانة';
  if(/استحقاق|التزام|recurring534/i.test(s))return 'التزامات ومصروفات دورية أخرى';
  return a.name||'مصروفات أخرى';
 };
 const accounts=new Map(book.accounts.map(a=>[String(a.id),a])),expenseGroups=new Map(),revenueRows=[];
 for(const a of book.accounts)if(a.type==='revenue'&&period(a.id)!==0)revenueRows.push({label:a.name||a.id,amount:round(-period(a.id))});
 // Group by source, keeping reversal signs and using the very same year/date/closing rules as the financial statements.
 for(const e of book.entries){
  const sub=reportBalances504(d,{entries:[e]},filter);
  for(const id of new Set(e.lines.map(l=>String(l.accountId)))){
   const a=accounts.get(id);if(a?.type!=='expense')continue;
   const value=sub(id);if(!value)continue;
   const label=costLabel(e,a);expenseGroups.set(label,round((expenseGroups.get(label)||0)+value));
  }
 }
 const cashGroups=new Map();
 for(const e of book.entries){
  const x=context(e);let label='مصروفات ومدفوعات تشغيلية أخرى';
  if(x.p.uniformInvoiceId571)label='سداد مورد الزي / الخياط';
  else if(x.v.purchaseId||e.lines.some(l=>l.accountId==='2101-AP'||l.accountId==='1104-BOOKS'))label='سداد الموردين والمشتريات الأخرى';
  else if(e.lines.some(l=>['5101-SALARY','2102-SALARY'].includes(l.accountId)))label='سندات صرف الرواتب';
  else if(/كهرباء|electricity/i.test(x.description))label='سداد الكهرباء';
  else if(/مياه|الماء|water/i.test(x.description))label='سداد المياه';
  else if(/إيجار|ايجار|rent/i.test(x.description))label='سداد الإيجار';
  else if(/وقود|ديزل|بنزين|fuel/i.test(x.description))label='سداد الوقود والنقل';
  else if(/صيانة|maintenance/i.test(x.description))label='سداد الصيانة';
  else if(/التزام|recurring534|مصروف دوري/i.test(x.description))label='سداد الالتزامات الأخرى';
  const list=cashGroups.get(label)||[];list.push(e);cashGroups.set(label,list);
 }
 const cashExpenses=[...cashGroups].map(([label,entries])=>({label,amount:cashTotals524(d,filter,{...book,entries}).expenses})).filter(x=>x.amount!==0);
 const uniform=typeof module==='object'&&module.exports?require('./school-uniform555-core.js'):globalThis.SchoolUniform555,uniformGroups=new Map();
 for(const row of uniform?.financialRows571?.(d,filter.yearId||'*')||[]){
  if(!byInvoice.has(String(row.invoiceId)))continue;
  const currency=String(row.currency||d.settings?.baseCurrency||'YER').toUpperCase(),g=uniformGroups.get(currency)||{currency,sales:0,cost:0,margin:0,pending:0};
  if(row.recognized){g.sales=round(g.sales+row.netBilled);g.cost=round(g.cost+row.recognizedCost);g.margin=round(g.margin+row.margin);}else g.pending++;
  uniformGroups.set(currency,g);
 }
 // Payroll calculations are a management disclosure, never an extra posting.
 // Only a real booked deduction already included in revenue/expense affects profit.
 const P=typeof module==='object'&&module.exports?require('./payroll-v57-core.js'):globalThis.SchoolPayrollV57;
 let payroll={absence:0,deductions:0,paid:0,available:!!P?.model};const selected=rows(d,'years').find(y=>same(y.id,filter.yearId));
 if(P?.model)for(const staff of rows(d,'staff').filter(active)){
  const m=P.model(d,staff,{from:filter.from||selected?.start,to:filter.to||selected?.end,yearId:filter.yearId}).total;
  for(const key of ['absence','deductions','paid'])payroll[key]=round(payroll[key]+num(m[key]));
 }
 return {breakdown,revenueRows,expenseRows:[...expenseGroups].map(([label,amount])=>({label,amount})),cashExpenses,accrual,cash,bookMargin:margin,uniform:[...uniformGroups.values()].map(g=>({...g,marginPercent:g.sales>0?round(100*g.margin/g.sales):null,markupPercent:g.cost>0?round(100*g.margin/g.cost):null})),payroll,diagnostics:[...new Set([...book.diagnostics,...breakdown.diagnostics,...cash.diagnostics])]};
}
function withdrawalPreview524(d,input={}){
 const invoice=rows(d,'invoices').find(i=>same(i.id,input.invoiceId)&&active(i));if(!invoice)throw Error('اختر فاتورة طالب قائمة لمراجعة الانسحاب.');
 const student=rows(d,'students').find(s=>same(s.id,invoice.studentId));if(!student)throw Error('ملف الطالب غير موجود.');
 const year=rows(d,'years').find(y=>same(y.id,invoice.yearId)),life=rows(d,'studentLifecycle292').filter(r=>same(r.studentId,student.id)&&same(r.yearId,invoice.yearId)&&['withdrawn','transferred_out'].includes(r.toStatus)).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
 const valid=value=>{const s=String(value||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number.isNaN(Date.parse(s+'T12:00:00Z'))||new Date(s+'T12:00:00Z').toISOString().slice(0,10)!==s)throw Error('حدد تواريخ خدمة وانسحاب صحيحة.');return s;};
 const serviceStart=valid(input.serviceStart||year?.start),serviceEnd=valid(input.serviceEnd||year?.end),withdrawalDate=valid(input.withdrawalDate||life?.effectiveDate||new Date().toISOString().slice(0,10));
 if(serviceEnd<serviceStart)throw Error('نهاية الخدمة تسبق بدايتها.');
 const days=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000)+1,totalDays=days(serviceStart,serviceEnd),attendedDays=withdrawalDate<serviceStart?0:withdrawalDate>=serviceEnd?totalDays:days(serviceStart,withdrawalDate);
 const tuitionLines=(invoice.items||[]).filter(l=>l.feeType==='tuition'),gross=round(tuitionLines.reduce((n,l)=>n+num(l.quantity??1)*num(l.unitPrice),0)),invoiceGross=num(invoice.amount)||num(invoice.total)+num(invoice.discount),netTuition=round(gross*(invoiceGross>0?num(invoice.total)/invoiceGross:1));
 const tuition=round(input.tuitionAmount===undefined?netTuition:Number(input.tuitionAmount));
 if(!Number.isFinite(Number(input.tuitionAmount===undefined?netTuition:input.tuitionAmount))||tuition<0||tuition>num(invoice.total))throw Error('صافي الرسوم الدراسية يجب أن يكون بين صفر وإجمالي الفاتورة.');
 const credit=round(tuition*(totalDays-attendedDays)/totalDays),earned=round(tuition-credit),book=reportBook504(d),issued=book.entries.find(e=>e.sourceType==='invoice'&&same(e.sourceId,invoice.id)),carrying=issued?.lines.filter(l=>l.accountId==='1103-AR').reduce((n,l)=>n+num(l.debit)-num(l.credit),0),rate=num(invoice.total)>0&&carrying>0?carrying/num(invoice.total):baseValue(d,invoice,1),creditBase=round(credit*rate);
 const revenueIds=[...new Set(tuitionLines.map(l=>l.revenueAccountId||'4101-FEES'))],revenueAccountId=revenueIds.length===1?revenueIds[0]:'4101-FEES';
 return {invoice,student,year,serviceStart,serviceEnd,withdrawalDate,totalDays,attendedDays,tuitionAmount:tuition,tuitionKnown:tuitionLines.length>0,earned,credit,creditBase,revenueAccountId,currency:invoice.currency||d.settings?.baseCurrency||'YER',reference:'WD524|'+invoice.id};
}
function postWithdrawal524(d,user,input){
 if(!user||user.active===false||!(user.isFullAdmin===true||['admin','manager','financialmanager','مدير','مديرالنظام','مديرالمدرسة'].includes(String(user.role||'').replace(/[\s_-]/g,'').toLowerCase())))throw Error('تسوية الانسحاب تحتاج صلاحية الإدارة المالية.');
 const p=withdrawalPreview524(d,input),status=String(p.student.status||'').toLowerCase();
 if(!['withdrawn','transferred_out','منسحب','منقول إلى مدرسة أخرى'].includes(status))throw Error('سجل انسحاب الطالب أو نقله إلى مدرسة أخرى أولاً.');
 if(!same(p.invoice.yearId,d.settings?.academicYearId)||Y326().closed(d,p.invoice.yearId))throw Error('تسوية الفاتورة تتم في سنة مفتوحة؛ الأرصدة المرحلة تعالج بقيد تسوية السنة الحالية.');
 if(user.branchId&&!same(user.branchId,p.invoice.branchId||p.student.branchId))throw Error('الفاتورة خارج فرع المستخدم.');
 if(p.reference.length>80)throw Error('مرجع الفاتورة طويل؛ استخدم قيد تسوية موثق من دفتر اليومية.');
 if(!p.tuitionKnown&&input.tuitionAmount===undefined)throw Error('الفاتورة قديمة بلا تصنيف رسوم دراسية؛ حدد صافي الرسوم الدراسية بعد استبعاد التسجيل والكتب والخدمات.');
 if(p.creditBase<=0)throw Error('لا توجد رسوم مستقبلية لتسويتها في النطاق المحدد.');
 const existing=rows(d.v12,'journalEntries').find(j=>j.sourceType==='manualJournal'&&j.reference===p.reference);
 if(existing)throw Error('توجد تسوية سابقة لهذه الفاتورة: '+existing.number+'؛ راجع القيد وتصحيحه لمنع تكرار التخفيض.');
 const date=String(input.date||new Date().toISOString().slice(0,10));if(date<p.withdrawalDate)throw Error('تاريخ التسوية يجب ألا يسبق تاريخ الانسحاب.');
 if(new Set((p.invoice.items||[]).filter(l=>l.feeType==='tuition').map(l=>l.revenueAccountId||'4101-FEES')).size>1)throw Error('رسوم الفاتورة موزعة على أكثر من حساب إيراد؛ راجع تسوية تفصيلية في دفتر اليومية.');
 const account=[...rows(d.v12,'accounts'),...defaults].find(a=>same(a.id,p.revenueAccountId));if(account?.type!=='revenue')throw Error('راجع حساب إيراد الرسوم الدراسية قبل التسوية.');
 const journal=postJournal(d,user,{date,yearId:p.invoice.yearId,reference:p.reference,description:'تسوية رسوم غير مقدمة بعد الانسحاب — '+(p.student.name||p.student.fullName||p.student.id)+' — '+p.withdrawalDate+' — '+p.credit+' '+p.currency,lines:[{accountId:p.revenueAccountId,debit:p.creditBase,credit:0,memo:p.serviceStart+' — '+p.serviceEnd},{accountId:'1103-AR',studentId:p.student.id,debit:0,credit:p.creditBase,memo:'رصيد دائن موثق؛ لا يمثل رد مبلغ نقدي'}]});
 journal.withdrawal524={version:1,invoiceId:p.invoice.id,serviceStart:p.serviceStart,serviceEnd:p.serviceEnd,withdrawalDate:p.withdrawalDate,tuitionAmount:p.tuitionAmount};return journal;
}
function cashBalances(d,filter={}){init(d);const accounts=rows(d,'financialAccounts').filter(x=>!x.deletedAt),core=typeof module==='object'&&module.exports?require('./finance-core.js'):window.SchoolFinanceCore;return {accounts,total:round(accounts.reduce((n,a)=>n+baseValue(d,a,core?.balance?core.balance(d,a.id,filter):a.openingBalance),0))};}
function unpostedDepreciation(d,book,day){
 const posted=reportBalances504(d,book,{to:day},true,true)('1391-DEPRECIATION');
 const registered=round(rows(d,'schoolAssets').filter(a=>active(a)&&String(a.acquisitionDate||'')<=day).reduce((n,a)=>n+assetBookValue(a,day).depreciation,0));
 return Math.max(0,round(registered+posted));
}
function previousDay(day){
 const date=new Date(day+'T12:00:00Z');
 date.setUTCDate(date.getUTCDate()-1);
 return date.toISOString().slice(0,10);
}
function addUnpostedDepreciation(t,amount){
 t.depreciationExpense=round(t.depreciationExpense+amount);
 t.expenses=round(t.expenses+amount);
 t.profit=round(t.revenue-t.expenses);
}
function monthlyProfit(d,book,filter){
 if(!filter.from||filter.from>filter.to)return [];
 const result=[];
 let prior=unpostedDepreciation(d,book,previousDay(filter.from));
 for(let from=filter.from;from<=filter.to;){
  const [year,month]=from.split('-').map(Number);
  const next=new Date(Date.UTC(year,month,1)).toISOString().slice(0,10);
  const to=next<=filter.to?previousDay(next):filter.to;
  const scope={...filter,from,to};
  const accrual=businessTotals(d,scope,book),cash=cashTotals524(d,scope,book);
  const closing=unpostedDepreciation(d,book,to);
  addUnpostedDepreciation(accrual,round(closing-prior));
  result.push({month:from.slice(0,7),from,to,accrual,cash});
  prior=closing;
  from=next;
 }
 return result;
}
function statements(d,filter={}){
 const asOf=filter.to||new Date().toISOString().slice(0,10);
 const year=rows(d,'years').find(y=>same(y.id,filter.yearId));
 const period={...filter,from:filter.from||year?.start||'',to:asOf};
 const book=reportBook504(d),t=businessTotals(d,period,book),position=businessTotals(d,{to:asOf},book),net=reportBalances504(d,book,{to:asOf},true,true);
 const sum=type=>round(book.accounts.filter(a=>a.type===type).reduce((n,a)=>n+net(a.id),0));
 const assets=rows(d,'schoolAssets').filter(x=>active(x)&&(!x.acquisitionDate||String(x.acquisitionDate).slice(0,10)<=asOf)).map(x=>({...x,...assetBookValue(x,asOf)}));
 const registryCost=round(assets.reduce((n,x)=>n+x.cost,0)),registryDep=round(assets.reduce((n,x)=>n+x.depreciation,0)),unpostedCost=Math.max(0,round(registryCost-net('1301-ASSETS'))),unpostedDep=Math.max(0,round(registryDep+net('1391-DEPRECIATION')));
 const priorUnpostedDep=period.from?unpostedDepreciation(d,book,previousDay(period.from)):0;
 addUnpostedDepreciation(t,period.from&&period.from>asOf?0:round(unpostedDep-priorUnpostedDep));
 const cash=round(net('1101-CASH')+net('1102-BANK')),inventory=net('1104-BOOKS'),fixedCost=round(net('1301-ASSETS')+unpostedCost),depreciation=round(-net('1391-DEPRECIATION')+unpostedDep),fixedNet=round(fixedCost-depreciation);
 const totalAssets=round(sum('asset')+sum('contraAsset')+unpostedCost-unpostedDep),liabilities=round(-sum('liability')),equity=round(-sum('equity')-sum('revenue')-sum('expense')-unpostedDep),openingEquity=round(equity-t.profit),difference=round(totalAssets-liabilities-equity);
 const otherAssets=round(totalAssets-cash-position.receivables-position.advances-inventory-fixedNet),otherLiabilities=round(liabilities-position.supplierLiability),openingFunds=round(rows(d,'financialAccounts').filter(x=>!x.deletedAt&&(!x.openingDate||x.openingDate<=asOf)).reduce((n,x)=>n+baseValue(d,x,num(x.openingBalance)),0)),diagnostics=book.diagnostics.map(message=>({code:'LEDGER_REVIEW',message}));
 if(Math.abs(difference)>=.01)diagnostics.push({code:'BALANCE_DIFFERENCE',message:'توجد فروقات فعلية بين الأصول والالتزامات وحقوق الملكية. راجع أرصدة البداية وتمويل الأصول والقيود؛ لم يُضف رأس مال افتراضي لتغطية الفرق.'});
 if(unpostedCost>0)diagnostics.push({code:'ASSET_REGISTER_UNPOSTED',message:'قيمة سجل الأصول تتجاوز قيود اقتنائها وتمويلها؛ راجع قيود الأصل قبل اعتماد الميزانية.'});
 const seen=new Set();for(const v of rows(d,'financialVouchers')){if(seen.has(String(v.id)))diagnostics.push({code:'DUPLICATE_VOUCHER_ID',recordId:v.id,message:'يوجد تكرار معرف سند مالي يحتاج مراجعة.'});seen.add(String(v.id));}
 for(const i of rows(d,'invoices').filter(active))if(num(i.paid)>num(i.total??i.grandTotal??i.netTotal??i.amount)+.01)diagnostics.push({code:'INVOICE_OVERPAID',recordId:i.id,message:'مدفوع فاتورة يتجاوز إجماليها؛ راجع التحصيل والمرتجعات.'});
 for(const {line}of manualFinancialLines(d,{to:asOf}))if(['1101-CASH','1102-BANK'].includes(line.accountId)&&!line.financialAccountId){const kind=line.accountId==='1101-CASH'?'cash':'bank',matches=rows(d,'financialAccounts').filter(a=>!a.deletedAt&&(a.type||'cash')===kind);if(matches.length!==1)diagnostics.push({code:'UNLINKED_CASH_JOURNAL',message:'سطر قيد قديم غير مرتبط بصندوق أو بنك محدد.'});}
 const cashTotals=cashTotals524(d,period,book);for(const message of cashTotals.diagnostics)diagnostics.push({code:'CASH_REVIEW',message});
 return {asOf,from:period.from,months:filter.monthly?monthlyProfit(d,book,period):[],cashTotals,totals:{...t,basis:'accrual',receivables:position.receivables,advances:position.advances,supplierLiability:position.supplierLiability},position,assets,fixedCost,depreciation,fixedNet,cash,inventory,otherAssets,otherLiabilities,totalAssets,liabilities,equity,openingEquity,openingFunds,equityEntries:round(-sum('equity')-openingFunds),difference,diagnostics,balanced:Math.abs(difference)<.01&&diagnostics.length===0};
}

return {debitCredit593,invoiceBreakdown592,profitDetail592,init,consolidateAccounts,postJournal,reverseJournal,manualFinancialLines,manualAccountTotals,accountMovements,saveAsset,assetBookValue,businessTotals,statements,cashTotals524,profitComparison524,bookMarginProof547,withdrawalPreview524,postWithdrawal524,baseValue,active,round};
});
