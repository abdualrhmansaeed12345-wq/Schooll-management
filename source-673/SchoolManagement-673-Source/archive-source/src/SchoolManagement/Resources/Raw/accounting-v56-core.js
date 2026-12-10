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
 // A chart repair must never rename an account in a frozen journal. Keep a
 // conflicting code for review once either account has historical postings.
 const counts737=new Map();for(const a of accounts){const code=normCode(a?.code);if(code)counts737.set(code,(counts737.get(code)||0)+1);}
 const protectedCodes737=new Set();if([...counts737.values()].some(n=>n>1)){const used=new Set(d.v12.journalLines.map(l=>String(l.accountId)));for(const a of accounts)if(counts737.get(normCode(a?.code))>1&&used.has(String(a.id)))protectedCodes737.add(normCode(a.code));}
 const defaultByCode=new Map(defaults.map(a=>[normCode(a.code),a.id]));
 const score=a=>(String(a.id)===String(defaultByCode.get(normCode(a.code)))?1000:0)+(a.system?100:0)+(a.active!==false?10:0)+(a.posting?2:0);
 for(const a of accounts){const code=normCode(a?.code);if(!a||!code||protectedCodes737.has(code))continue;const prior=byCode.get(code);if(!prior){byCode.set(code,a);continue;}const keep=score(a)>score(prior)?a:prior,drop=keep===a?prior:a;byCode.set(code,keep);dropRefs.add(drop);if(drop.id!=null&&keep.id!=null&&String(drop.id)!==String(keep.id))remap.set(String(drop.id),String(keep.id));removed.push({fromId:String(drop.id??''),toId:String(keep.id??''),code,name:String(drop.name||''),keptName:String(keep.name||'')});}
 if(removed.length){
  for(const line of d.v12.journalLines)if(remap.has(String(line.accountId)))line.accountId=remap.get(String(line.accountId));
  for(const a of d.v12.ledger250.analytics)if(remap.has(String(a.accountId)))a.accountId=remap.get(String(a.accountId));
  for(const a of accounts)if(remap.has(String(a.parentId)))a.parentId=remap.get(String(a.parentId));
  remapAccountReferences(d.settings||{},remap);for(const key of ['financialVouchers','payments','expenses','bookPurchases','purchaseInvoices'])remapAccountReferences(d[key]||[],remap);
  d.v12.accounts=accounts.filter(a=>!dropRefs.has(a));
  d.v12.accountConsolidationLog=Array.isArray(d.v12.accountConsolidationLog)?d.v12.accountConsolidationLog:[];d.v12.accountConsolidationLog.push({at:new Date().toISOString(),kind:'duplicate-code-merge',count:removed.length,rows:removed});d.v12.accountConsolidationLog=d.v12.accountConsolidationLog.slice(-30);
 }
 const valid=new Set((d.v12.accounts||[]).map(a=>String(a.id))),funds=rows(d,'financialAccounts');for(const f of funds){if(!f||f.deletedAt)continue;const expected=(f.type==='bank'?'1102-BANK':(f.type==='cash'||!f.type?'1101-CASH':''));if(expected&&valid.has(expected)&&(!f.glAccountId||!valid.has(String(f.glAccountId))))f.glAccountId=expected;}
 return{merged:removed.length,removed,remap:Object.fromEntries(remap),protectedCodes737:[...protectedCodes737]};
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
 for(const invoice of rows(d,'invoices').filter(inPeriod))result.unvaluedBookSales+=(invoice.items||[]).filter(l=>l.type==='book'&&(invoice.accountingVersion737===737?l.bookCost737?.known!==true:l.costKnown!==true)).length;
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
  if(books.some(l=>(invoice.accountingVersion737===737?(l.bookCost737?.known!==true||typeof l.bookCost737?.unitCost!=='number'||!Number.isFinite(l.bookCost737.unitCost)||l.bookCost737.unitCost<0):(l.costKnown!==true||!Number.isFinite(Number(l.unitCost))))||!Number.isFinite(Number(l.quantity??1)))){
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
   if(invoice.accountingVersion737===737)return sum+round(num(line.quantity??1)*num(line.bookCost737?.unitCost));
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

// 737: Management's posted ledger. Unlike the legacy compatibility book this
// read never initializes the chart, fabricates a journal, values an asset or
// changes a historical rate. Missing postings remain visible as exceptions.
function managerSummary737(d,filter={},user){
 const dep=(file,name)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):globalThis[name];
 const management=dep('financial-management292-core','SchoolFinancialManagement292Core');
 if(!management?.permission?.(user,'view'))throw Error('عرض الملخص المحاسبي يحتاج صلاحية الاطلاع المالي.');
 const permissions=dep('role-permissions292-core','SchoolRolePermissions292Core'),readAllowed=permissions?.createReadScopeChecker?.(d,user),userScope=permissions?.effectiveScope?.(d,user),system=permissions?.isSystemAdmin?.(user)===true;
 if(!readAllowed||!system&&!userScope?.dataTypes?.includes('financial'))throw Error('نطاق الحساب لا يسمح بعرض البيانات المالية.');
 const permittedBranches=system||userScope.branchMode==='all'?null:new Set(userScope.branchMode==='selected'?userScope.branchIds.map(String):[String(user.branchId||'')].filter(Boolean));
 const branches=dep('branches250-core','SchoolBranches250Core'),forcedBranch=String(branches?.scope?.(d,user)||'');
 if(forcedBranch&&filter.branchId&&String(filter.branchId)!==forcedBranch)throw Error('الفرع المطلوب خارج نطاق الحساب.');
 if(filter.branchId&&permittedBranches&&!permittedBranches.has(String(filter.branchId)))throw Error('الفرع المطلوب خارج نطاق الدور.');
 const branchId=forcedBranch||String(filter.branchId||''),yearId=String(filter.yearId||''),year=rows(d,'years').find(y=>same(y.id,yearId));
 if(yearId&&yearId!=='*'&&!year)throw Error('السنة المطلوبة غير موجودة.');
 const currency=String(d.settings?.baseCurrency||'YER'),schoolId=String(d.v12?.tenant?.schoolId||d.settings?.schoolId||'');
 if(filter.schoolId&&schoolId&&!same(filter.schoolId,schoolId)||user?.schoolId&&schoolId&&!same(user.schoolId,schoolId))throw Error('البيانات خارج نطاق المدرسة.');
 const validDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
 const from=String(filter.from||year?.start||''),to=String(filter.to||year?.end||new Date().toISOString().slice(0,10));
 if(from&&!validDay(from)||!validDay(to)||from&&from>to)throw Error('حدد فترة محاسبية صحيحة.');
 const issues=[],issueKeys=new Set(),issue=(code,message,table='',id='',severity='high',activity='',details={})=>{const key=code+'|'+table+'|'+id;if(!issueKeys.has(key)){issueKeys.add(key);issues.push({code,message,table,id:String(id||''),severity,...(activity?{activity}:{}),...details});}};
 const chart=new Map(),codes=new Map();
 for(const a of rows(d.v12,'accounts')){if(a?.id==null)continue;const key=String(a.id),code=normCode(a.code);if(chart.has(key)){issue('DUPLICATE_ACCOUNT_ID','معرف حساب محاسبي مكرر: '+key,'v12.accounts',key);continue;}chart.set(key,a);if(code){if(codes.has(code))issue('DUPLICATE_ACCOUNT_CODE','رمز حساب مكرر محفوظ للمراجعة دون تغيير قيوده: '+code,'v12.accounts',key);else codes.set(code,key);}}
 const index=key=>new Map(rows(d,key).filter(r=>r?.id!=null).map(r=>[String(r.id),r]));
 const invoices=index('invoices'),purchases=index('bookPurchases'),vouchers=index('financialVouchers'),funds=index('financialAccounts'),centers=index('financialCostCenters292'),warehouses=index('schoolWarehouses'),obligations=index('recurringObligations534');
 const sourceDocs=new Map(),doc=(type,id,row)=>{if(id!=null&&!sourceDocs.has(type+'|'+id))sourceDocs.set(type+'|'+id,row);};
 for(const row of invoices.values())for(const type of ['invoice','invoice-reversal','bookCost','bookCost-reversal'])doc(type,row.id,row);
 for(const row of purchases.values()){for(const type of ['purchase','bookPurchase','bookPurchases'])doc(type,row.id,row);if(row.accountingRevision)doc('purchase-amendment',row.id+'-'+row.accountingRevision,row);}
 for(const row of rows(d,'financialVouchers')){doc(row.journalSourceType||'voucher',row.journalSourceId||row.id,row);doc('payment','P-'+row.id,row);doc('expense','E-'+row.id,row);}
 for(const [table,type]of [['payments','payment'],['expenses','expense']])for(const row of rows(d,table))doc(type,row.id,row);
 const obligationJournals=new Map();
 for(const key of ['recurringDues534','recurringPayments534'])for(const row of rows(d,key)){const o=obligations.get(String(row.obligationId));if(!o)continue;const source={...row,branchId:row.branchId||o.branchId,obligationId:o.id,obligationKind:o.kind};if(row.journalId)obligationJournals.set(String(row.journalId),source);for(const old of row.recognitionHistory||[])if(old.journalId)obligationJournals.set(String(old.journalId),source);const voucher=vouchers.get(String(row.voucherId));if(voucher)sourceDocs.set((voucher.journalSourceType||'expense')+'|'+(voucher.journalSourceId||'E-'+voucher.id),{...voucher,branchId:voucher.branchId||o.branchId,obligationId:o.id,obligationKind:o.kind});}
 const allEntries=rows(d.v12,'journalEntries'),entryMap=new Map(),linesByJournal=new Map(),persistedSources=new Map(),transportCreditLinks=new Map();
 const posted=j=>active(j)&&!j.cancelledAt&&!j.canceledAt&&['posted','reversed'].includes(String(j.status||''));
 for(const entry of allEntries){if(entry?.id!=null&&!entryMap.has(String(entry.id)))entryMap.set(String(entry.id),entry);if(posted(entry)){const key=entry.sourceType+'|'+entry.sourceId,list=persistedSources.get(key)||[];list.push(entry);persistedSources.set(key,list);}}
 for(const line of rows(d.v12,'journalLines')){const key=String(line.journalId??''),list=linesByJournal.get(key)||[];list.push(line);linesByJournal.set(key,list);}
 function origin(entry){const seen=new Set();let old=entry;while(old?.reversesJournalId||old?.sourceType==='reversal'){if(seen.has(String(old.id)))return entry;seen.add(String(old.id));const prior=entryMap.get(String(old.reversesJournalId||old.sourceId));if(!prior)return old;old=prior;}return old||entry;}
 function source(entry){const old=origin(entry);return transportCreditLinks.get(String(old.id))?.credit||sourceDocs.get(old.sourceType+'|'+old.sourceId)||obligationJournals.get(String(old.id))||obligationJournals.get(String(entry.id))||{};}
 const sourceBranch=row=>String(row.branchId||invoices.get(String(row.invoiceId))?.branchId||purchases.get(String(row.purchaseId))?.branchId||centers.get(String(row.costCenterId))?.branchId||warehouses.get(String(row.warehouseId))?.branchId||'');
 const lineBranch=(line,entry,row)=>String(line.branchId||entry.branchId||sourceBranch(row)||centers.get(String(line.costCenterId))?.branchId||funds.get(String(line.financialAccountId))?.branchId||warehouses.get(String(line.warehouseId))?.branchId||'');
 const ownSchool=row=>!schoolId||!row.schoolId||same(row.schoolId,schoolId);
 const inYear=row=>!yearId||yearId==='*'||Y326().inYear(d,row,yearId);
 const day=row=>String(row.date||row.dueDate||row.acquisitionDate||row.createdAt||'').slice(0,10);
 function authorized(row,branch=sourceBranch(row)){const at=day(row),candidate={...row,branchId:branch,yearId:row.yearId||row.academicYearId||Y326().yearId(d,{...row,date:at})};return (!permittedBranches||permittedBranches.has(branch))&&readAllowed(candidate,{module:'finance',dataType:'financial'});}
 function documentScope(row,asOf=false){const at=day(row);return ownSchool(row)&&authorized(row)&&(!branchId||sourceBranch(row)===branchId)&&(asOf||inYear({...row,date:at}))&&(!at||at<=to)&&(asOf||!from||!at||at>=from);}
 const managedOpenings=new Set(rows(d.v12,'yearClosings').filter(c=>c.status==='posted'&&active(c)).map(c=>String(c.openingJournalId)));
 const accounts=new Map(),activities=new Map(Object.entries({...feeLabels592,unallocated:'مصروفات وإيرادات غير موزعة على نشاط'}).map(([key,label])=>[key,{key,label,revenueCents:0,expenseCents:0,journalIds:new Set()}]));
 const accountRow=id=>{if(!accounts.has(id)){const a=chart.get(id)||{id,code:id,name:'حساب غير معرف',type:'unknown'};accounts.set(id,{id,code:a.code||id,name:a.name||id,type:a.type,openingCents:0,debitCents:0,creditCents:0,balanceCents:0,resultCents:0,journalIds:new Set()});}return accounts.get(id);};
 const cents=v=>Math.round(Number(v||0)*100),parties=new Map(),journals=[],selectedIds=new Set(),seenEntries=new Set(),activityInvoiceShares=new Map(),uniformPurchaseLines=new Map(),assetPostings=new Set(),openingFundPostings=new Set(),uniformDeliveries=new Map(),uniformPurchases=new Map(),invoiceEffects=new Map(),bookCostEffects=new Map(),transportCreditEffects=new Map();
 // A transport memo is classified from its exact saved two-sided posting.
 // A label, return total or arbitrary manual credit is never posting evidence.
 for(const credit of rows(d,'studentInvoiceReturns')){
  if(credit.source!=='transport292'||credit.transportCreditVersion737!==737||!active(credit)||credit.cancelledAt||credit.status!=='posted')continue;
  const entry=entryMap.get(String(credit.journalId)),meta=entry?.transportCredit737,invoice=invoices.get(String(credit.invoiceId)),original=entryMap.get(String(meta?.sourceJournalId)),amount=cents(credit.total),lines=linesByJournal.get(String(entry?.id))||[],originalLines=linesByJournal.get(String(original?.id))||[];
  if(!invoice||!posted(entry)||entry.sourceType!=='manualJournal'||!same(entry.sourceId,entry.id)||!same(entry.id,'TRN-JV-'+credit.id)||meta?.version!==737||!same(meta.creditId,credit.id)||!same(meta.assignmentId,credit.assignmentId)||!same(meta.invoiceId,invoice.id)||!same(credit.studentId,invoice.studentId)||!same(credit.yearId,invoice.yearId)||!same(entry.yearId,invoice.yearId)||!same(meta.currency,credit.currency)||String(credit.currency||'').toUpperCase()!==currency.toUpperCase()||String(invoice.currency||currency).toUpperCase()!==currency.toUpperCase()||!(amount>0)||cents(meta.amount)!==amount||cents(entry.total)!==amount||!validDay(day(credit))||day(entry)!==day(credit))continue;
  if(!posted(original)||original.sourceType!=='invoice'||!same(original.sourceId,invoice.id)||!same(original.yearId,invoice.yearId)||day(original)>day(entry)||(persistedSources.get('invoice|'+invoice.id)||[]).length!==1||chart.get(String(meta.revenueAccountId))?.type!=='revenue')continue;
  const transport=(invoice.items||[]).filter(l=>feeCategory592(l)==='transport');if(transport.length!==1||!same(transport[0].revenueAccountId||'4101-FEES',meta.revenueAccountId))continue;
  const debit=lines.find(l=>same(l.accountId,meta.revenueAccountId)&&cents(l.debit)===amount&&cents(l.credit)===0),receivable=lines.find(l=>l.accountId==='1103-AR'&&same(l.studentId,invoice.studentId)&&cents(l.credit)===amount&&cents(l.debit)===0);
  if(lines.length!==2||!debit||!receivable||debit.studentId||[debit,receivable].some(l=>l.supplierId||l.staffId)||originalLines.reduce((n,l)=>n+cents(l.debit)-cents(l.credit),0)!==0||originalLines.filter(l=>l.accountId==='1103-AR'&&same(l.studentId,invoice.studentId)).reduce((n,l)=>n+cents(l.debit)-cents(l.credit),0)!==cents(invoice.total)||originalLines.filter(l=>same(l.accountId,meta.revenueAccountId)).reduce((n,l)=>n+cents(l.credit)-cents(l.debit),0)<amount)continue;
  transportCreditLinks.set(String(entry.id),{credit,entry,meta,invoice,original,amount});
 }
 for(const movement of rows(d,'inventoryMovements292'))if(['fabricPurchase697','readyUniformPurchase708'].includes(movement.sourceType)){const key=String(movement.sourceId),set=uniformPurchaseLines.get(key)||new Set();set.add(Number(movement.receipt697?.lineIndex));uniformPurchaseLines.set(key,set);}
 for(const delivery of rows(d,'studentItemDeliveries292'))if(delivery.invoiceId&&active(delivery)&&!delivery.returnedAt&&delivery.status==='delivered'){const key=String(delivery.invoiceId),list=uniformDeliveries.get(key)||[];list.push(delivery);uniformDeliveries.set(key,list);}
 for(const purchase of purchases.values())if(purchase.uniformInvoiceId571&&active(purchase)){const key=String(purchase.uniformInvoiceId571),list=uniformPurchases.get(key)||[];list.push(purchase);uniformPurchases.set(key,list);}
 const allocation=(value,weights)=>{const total=weights.reduce((n,x)=>n+x[1],0);if(!(total>0))return [['unallocated',value]];let assigned=0;return weights.map(([key,weight],i)=>{const part=i===weights.length-1?value-assigned:Math.round(value*weight/total);assigned+=part;return [key,part];});};
 function invoiceShares(invoice,accountId,value){
  let result=activityInvoiceShares.get(String(invoice.id));if(!result){result=new Map();const items=Array.isArray(invoice.items)?invoice.items:[],gross=l=>Number(l.quantity||1)*Number(l.unitPrice||0),eligible=l=>(l.type==='fee'||!l.type&&!/بيع كتب|book sale/i.test(invoice.term||''))&&l.allowDiscount!==false,eligibleGross=items.filter(eligible).reduce((n,l)=>n+gross(l),0),discount=invoice.feePolicy250?.tuitionAllocation703?Math.min(eligibleGross,num(invoice.feePolicy250.discountAmount)):0;
   for(const item of items){const weight=gross(item)*(discount>0&&eligible(item)?1-discount/eligibleGross:1);if(!Number.isFinite(weight)||weight<=0)continue;const account=String(item.revenueAccountId||(item.type==='book'?'4102-BOOKS':'4101-FEES')),category=feeCategory592(item),group=result.get(account)||new Map();group.set(category,(group.get(category)||0)+weight);result.set(account,group);}activityInvoiceShares.set(String(invoice.id),result);}
  const weights=[...(result.get(accountId)||[])];if(!weights.length)issue('UNALLOCATED_REVENUE','قيد إيراد لا يطابق تصنيف بنود الفاتورة المحفوظة.','invoices',invoice.id,'medium');return allocation(value,weights);
 }
 function activityParts(entry,line,row,value){
  const old=origin(entry),type=String(old.sourceType||''),a=chart.get(String(line.accountId));
  if(a?.type==='revenue'&&transportCreditLinks.has(String(old.id)))return [['transport',value]];
  if(a?.type==='revenue'&&['invoice','invoice-reversal'].includes(type)&&row.items)return invoiceShares(row,String(line.accountId),value);
  if(line.activity737==='books'||['bookCost','bookCost-reversal','bookGift392','bookGiftReturn392'].includes(type)||line.accountId==='5202-BOOK-COST')return [['books',value]];
  if(line.uniformStage708||type.startsWith('uniformStock708-')||row.uniformInvoiceId571||row.uniformProduction708)return [['uniform',value]];
  if(row.obligationKind==='transportHire'||String(row.expenseKind||'').toLowerCase().startsWith('transport')||['transport','transport292'].includes(String(centers.get(String(line.costCenterId||row.costCenterId))?.sourceType||'')))return [['transport',value]];
  if(a?.type==='expense'&&['purchase','bookPurchase','bookPurchases','purchase-amendment'].includes(type)&&row.lines){const uniform=uniformPurchaseLines.get(String(row.id))||new Set(),weights=new Map();row.lines.forEach((l,i)=>{if(l.bookId)return;const n=num(l.quantity)*num(l.unitCost);if(n>0){const category=uniform.has(i)?'uniform':'unallocated';weights.set(category,(weights.get(category)||0)+n);}});return allocation(value,[...weights]);}
  return [['unallocated',value]];
 }
 for(const entry of allEntries){
  if(!posted(entry)||!ownSchool(entry))continue;
  const at=day(entry);if(at&&at>to)continue;if(entry.sourceType==='yearOpening292'&&managedOpenings.has(String(entry.id)))continue;
  const row=source(entry);if(!ownSchool(row)||sourceBranch(row)&&!authorized({...row,yearId:entry.yearId||row.yearId,date:at}))continue;
  const allLines=linesByJournal.get(String(entry.id))||[],knownBranches=new Set(allLines.map(l=>lineBranch(l,entry,row)).filter(Boolean)),inherited=knownBranches.size===1?[...knownBranches][0]:'';
  const selected=allLines.filter(line=>ownSchool(line)&&authorized({...row,...entry,...line,date:at,yearId:entry.yearId||line.yearId||row.yearId},lineBranch(line,entry,row)||inherited)&&(!branchId||(lineBranch(line,entry,row)||inherited)===branchId)&&(!filter.accountId||same(line.accountId,filter.accountId)));
  if(!allLines.length&&authorized({...row,...entry,date:at})&&(!branchId||String(entry.branchId||sourceBranch(row))===branchId))issue('INCOMPLETE_JOURNAL','قيد مرحل بلا سطور محاسبية.','v12.journalEntries',entry.id);
  if(!selected.length){if((branchId||permittedBranches)&&!knownBranches.size)issue('UNSCOPED_BRANCH_JOURNALS','توجد قيود بلا فرع محفوظ؛ استبعدت من عرض الفرع حتى مراجعة نطاقها.','','','high');continue;}
  const jid=String(entry.id);if(seenEntries.has(jid)){issue('DUPLICATE_JOURNAL_ID','معرف قيد مكرر لم يحتسب مرتين.','v12.journalEntries',jid);continue;}seenEntries.add(jid);selectedIds.add(jid);
  if(!validDay(at)){issue('INVALID_JOURNAL_DATE','قيد مرحل بلا تاريخ صالح؛ استبعد من المجاميع.','v12.journalEntries',jid);continue;}
  if(allLines.length<2)issue('INCOMPLETE_JOURNAL','القيد المرحل لا يحتوي طرفين.','v12.journalEntries',jid);
  if(allLines.some(l=>!Number.isFinite(Number(l.debit||0))||!Number.isFinite(Number(l.credit||0))||Number(l.debit||0)<0||Number(l.credit||0)<0||Number(l.debit||0)>0&&Number(l.credit||0)>0)){issue('INVALID_JOURNAL_AMOUNT','قيد ذو مبلغ غير صالح؛ استبعد من المجاميع.','v12.journalEntries',jid);continue;}
  if(allLines.reduce((n,l)=>n+cents(l.debit)-cents(l.credit),0)!==0)issue('UNBALANCED_JOURNAL','قيد مرحل غير متوازن: '+(entry.number||jid),'v12.journalEntries',jid);
  if((persistedSources.get(entry.sourceType+'|'+entry.sourceId)||[]).length>1)issue('DUPLICATE_SOURCE_POSTING','المصدر مرتبط بأكثر من قيد؛ تظهر جميع القيود الفعلية للمراجعة.','v12.journalEntries',jid);
  const period=(!from||at>=from)&&inYear(entry),closing=['periodClose250','periodReopen250','yearOpening292','openingFund'].includes(String(entry.sourceType)),visible=[];
  for(const line of selected){
   const aid=String(line.accountId||''),a=chart.get(aid),dr=cents(line.debit),cr=cents(line.credit),net=dr-cr,result=accountRow(aid);
   if(!a)issue('MISSING_ACCOUNT','حساب القيد غير موجود في الدليل: '+aid,'v12.journalEntries',jid);else if(a.posting===false||a.level!=null&&Number(a.level)!==5||!['asset','contraAsset','liability','equity','revenue','expense'].includes(a.type))issue('INVALID_POSTING_ACCOUNT','نوع أو مستوى حساب القيد يحتاج مراجعة: '+(a.name||aid),'v12.journalEntries',jid);
   result.balanceCents+=net;result.journalIds.add(jid);if(period){result.debitCents+=dr;result.creditCents+=cr;}else result.openingCents+=net;
   if(line.assetId)assetPostings.add(String(line.assetId));if(/^asset/.test(String(entry.sourceType)))assetPostings.add(String(entry.sourceId));if(entry.sourceType==='yearOpening292'&&line.financialAccountId)openingFundPostings.add(String(line.financialAccountId));
   if(a?.type==='revenue'&&['invoice','invoice-reversal'].includes(String(origin(entry).sourceType))&&row.id)invoiceEffects.set(String(row.id),(invoiceEffects.get(String(row.id))||0)-net);
   if(a?.type==='expense'&&String(origin(entry).sourceType)==='bookCost'&&row.id)bookCostEffects.set(String(row.id),(bookCostEffects.get(String(row.id))||0)+net);
   const transportCredit=transportCreditLinks.get(String(origin(entry).id));if(a?.type==='revenue'&&transportCredit)transportCreditEffects.set(String(transportCredit.entry.id),(transportCreditEffects.get(String(transportCredit.entry.id))||0)+net);
   if(period&&!closing&&['revenue','expense'].includes(a?.type)){result.resultCents+=net;for(const [key,value]of activityParts(entry,line,row,a.type==='revenue'?-net:net)){const target=activities.get(key)||activities.get('unallocated');target[a.type==='revenue'?'revenueCents':'expenseCents']+=value;target.journalIds.add(jid);}}
   const controlled=['1103-AR','1105-ADVANCES',String(d.settings?.receivableAccountId||'')].includes(aid)||a?.type==='liability';
   if(controlled){const detail=line.studentId||line.staffId||line.supplierId?line:row,partyId=String(detail.studentId||detail.staffId||detail.supplierId||row.obligationId||''),partyType=detail.studentId?'student':detail.staffId?'staff':detail.supplierId?'supplier':row.obligationId?'obligation':'unassigned',key=aid+'|'+partyType+'|'+partyId,party=parties.get(key)||{accountId:aid,partyType,partyId,balanceCents:0};party.balanceCents+=net;parties.set(key,party);if(!partyId&&['1103-AR','1105-ADVANCES','2101-AP','2102-SALARY'].includes(aid))issue('MISSING_CONTROL_PARTY','رصيد ذمم بلا طالب أو موظف أو مورد مرتبط.','v12.journalEntries',jid,'medium');}
   visible.push({...line,debit:dr/100,credit:cr/100,accountId:aid,branchId:lineBranch(line,entry,row)||inherited});
  }
  journals.push({id:jid,number:entry.number||jid,date:at,yearId:entry.yearId||Y326().yearId(d,entry),branchId:String(entry.branchId||sourceBranch(row)||inherited),sourceType:entry.sourceType,sourceId:entry.sourceId,description:(branchId||permittedBranches)&&selected.length<allLines.length?'قيد مشترك — أطراف النطاق المسموح فقط':entry.description||'',status:entry.status,inPeriod:period,closing,lines:visible,debit:visible.reduce((n,l)=>n+cents(l.debit),0)/100,credit:visible.reduce((n,l)=>n+cents(l.credit),0)/100});
 }
 function hasSource(types,id){return types.some(type=>(persistedSources.get(type+'|'+id)||[]).some(j=>selectedIds.has(String(j.id))&&day(j)<=to));}
 for(const invoice of invoices.values())if((active(invoice)&&!invoice.cancelledAt&&!['draft','pending','rejected'].includes(invoice.status)&&!['pending','rejected'].includes(invoice.approvalStatus)||invoiceEffects.get(String(invoice.id)))&&documentScope(invoice,true)){
  if(!hasSource(['invoice'],invoice.id)&&num(invoice.total)>0)issue('UNPOSTED_INVOICE','فاتورة الطالب بلا قيد إيراد وذمم مرحل.','invoices',invoice.id);
  const books=(invoice.items||[]).filter(l=>l.type==='book');if(books.length){const unknown=books.some(l=>invoice.accountingVersion737===737?l.bookCost737?.known!==true:l.costKnown!==true);if(unknown)issue('UNKNOWN_BOOK_COST','فاتورة كتب تحتوي تكلفة غير موثقة؛ هامش الكتب غير مكتمل.','invoices',invoice.id,'high','books');const expected=books.some(l=>invoice.accountingVersion737===737?l.bookCost737?.known===true&&num(l.bookCost737.unitCost)>0:l.costKnown===true&&num(l.unitCost)>0);if(expected&&!hasSource(['bookCost'],invoice.id))issue('MISSING_BOOK_COST_POSTING','تكلفة كتب الفاتورة لم ترحل فعلياً إلى اليومية.','invoices',invoice.id,'high','books');}
  if(books.length&&invoice.accountingVersion737===737){const expected=books.filter(l=>l.bookCost737?.known===true).reduce((n,l)=>n+cents(num(l.quantity??1)*num(l.bookCost737.unitCost)),0);if(expected&&(bookCostEffects.get(String(invoice.id))||0)!==expected)issue('BOOK_COST_SCOPE_MISMATCH','تكلفة الكتب المرئية لا تطابق لقطة التكلفة المثبتة للفاتورة؛ راجع الربط ونطاق القيد.','invoices',invoice.id,'high','books');}
  const uniforms=(invoice.items||[]).filter(l=>feeCategory592(l)==='uniform');if(uniforms.length){const deliveries=uniformDeliveries.get(String(invoice.id))||[],costPurchases=uniformPurchases.get(String(invoice.id))||[];
   const pending=uniforms.some(l=>l.uniform571?.directTailor584===true?!costPurchases.some(p=>same(p.uniformFeePlanId571,l.feePlanId)&&hasSource(['purchase','purchase-amendment'],p.accountingRevision?p.id+'-'+p.accountingRevision:p.id)):deliveries.filter(r=>r.itemType==='supply'&&(!l.itemId||same(r.itemId,l.itemId)||same(r.uniformPolicyId734,l.uniform571?.policyId))&&r.uniformAccounting708&&hasSource(['uniformStock708-delivery'],r.id)).reduce((n,r)=>n+num(r.quantity),0)<num(l.quantity||1));
   if(pending)issue('UNIFORM_COST_PENDING','إيراد زي مرحل وتكلفة تسليمه أو فاتورة الخياط لم تكتمل؛ راجع تقرير الزي قبل اعتماد هامشه.','invoices',invoice.id,'high','uniform');
  }
  for(const line of (invoice.items||[]).filter(l=>feeCategory592(l)==='transport')){const range=line.servicePeriod695;if(!range||!validDay(String(range.from||''))||!validDay(String(range.to||''))||range.to<range.from){issue('TRANSPORT_PERIOD_UNCONFIRMED','رسوم نقل مرحلة بلا فترة خدمة محفوظة يمكن مطابقتها مع تقرير النقل.','invoices',invoice.id,'high','transport');continue;}if((!from||range.to>=from)&&range.from<=to&&(from&&range.from<from||range.to>to||from&&day(invoice)<from))issue('TRANSPORT_RECOGNITION_TIMING','قيد رسوم النقل محسوب في تاريخ الفاتورة، وفترة الخدمة تتجاوز الفترة المعروضة؛ راجع ربح النقل بحسب أشهر الخدمة.','invoices',invoice.id,'high','transport');}
 }
 for(const purchase of purchases.values())if(active(purchase)&&!['draft','pending','rejected'].includes(purchase.status)&&num(purchase.total)>0&&documentScope(purchase,true)){const revision=num(purchase.accountingRevision),postedPurchase=revision?hasSource(['purchase-amendment'],purchase.id+'-'+revision):hasSource(['purchase','bookPurchase','bookPurchases'],purchase.id);if(!postedPurchase)issue('UNPOSTED_PURCHASE','فاتورة المورد بلا قيد مخزون أو مصروف وذمم مرحل.','bookPurchases',purchase.id);}
 for(const voucher of rows(d,'financialVouchers'))if(active(voucher)&&!voucher.cancelledAt&&voucher.status!=='reversed'&&!['draft','pending','rejected'].includes(voucher.status)&&documentScope(voucher,true)&&num(voucher.amount)>0){const sourceId=voucher.journalSourceId||(voucher.type==='receipt'&&voucher.studentId?'P-'+voucher.id:voucher.type==='payment'?'E-'+voucher.id:voucher.id),type=voucher.journalSourceType||(voucher.type==='receipt'&&voucher.studentId?'payment':voucher.type==='payment'?'expense':'voucher');if(!hasSource([type],sourceId))issue('UNPOSTED_VOUCHER','سند مالي بلا قيد مرحل؛ لم يحتسب مرة أخرى من جدول السندات.','financialVouchers',voucher.id);}
 const voucherSources=new Set(rows(d,'financialVouchers').filter(v=>v.journalSourceId!=null).map(v=>String(v.journalSourceId)));
 for(const [table,type]of [['payments','payment'],['expenses','expense']])for(const row of rows(d,table))if(active(row)&&!row.cancelledAt&&row.status!=='reversed'&&!['draft','pending','rejected'].includes(row.status)&&num(row.amount)>0&&documentScope(row,true)&&!(row.voucherId&&vouchers.has(String(row.voucherId)))&&!voucherSources.has(String(row.id))&&!hasSource([type],row.id))issue('UNPOSTED_LEGACY_MOVEMENT','حركة مالية قديمة غير مرتبطة بسند أو قيد مرحل؛ لم يضاف لها قيد تقديري.',''+table,row.id,'high',String(row.expenseKind||'').toLowerCase().startsWith('transport')?'transport':'');
 for(const due of rows(d,'recurringDues534')){const o=obligations.get(String(due.obligationId));if(!o||!active(due)||!documentScope({...due,date:due.dueDate,branchId:o.branchId},true))continue;if(!due.journalId||!selectedIds.has(String(due.journalId))||!posted(entryMap.get(String(due.journalId))))issue('UNPOSTED_OBLIGATION','استحقاق دوري لم يرحل إلى المصروف والالتزام.','recurringDues534',due.id,'high',o.kind==='transportHire'?'transport':'');}
 // A configured school hire is not free merely because its monthly due has
 // not been created yet. Reuse the transport service roster without calling
 // init/report mutators; estimates only qualify completeness, never balances.
 const contractedBuses=rows(d,'buses').filter(b=>active(b)&&!b.cancelledAt&&['monthly','perRider'].includes(b.contractMode692));
 if(contractedBuses.length){
  const transport=dep('transport-management292-core','SchoolTransportManagement292Core'),cutoff=[to,new Date().toISOString().slice(0,10)].sort()[0],hirePending=new Map(),dueGroups=new Map(),routeGroups=new Map(),expenseProof=new Map(),payrollGroups=new Map();
  for(const due of rows(d,'recurringDues534')){const key=String(due.obligationId),list=dueGroups.get(key)||[];list.push(due);dueGroups.set(key,list);}
  for(const route of rows(d,'routes'))if(active(route)&&route.status!=='inactive'&&!route.cancelledAt){const key=String(route.busId||route.vehicleId||''),list=routeGroups.get(key)||[];list.push(route);routeGroups.set(key,list);}
  for(const journal of journals){const entry=entryMap.get(String(journal.id)),key=String(origin(entry).id),row=source(entry),value=journal.lines.filter(l=>chart.get(String(l.accountId))?.type==='expense').reduce((n,l)=>n+activityParts(entry,l,row,cents(l.debit)-cents(l.credit)).filter(([activity])=>activity==='transport').reduce((sum,[,amount])=>sum+amount,0),0);expenseProof.set(key,(expenseProof.get(key)||0)+value);}
  for(const voucher of vouchers.values())if(active(voucher)&&!voucher.cancelledAt&&voucher.status!=='reversed'&&voucher.type==='payment'&&voucher.expenseKind==='driverMonthly'){const key=String(voucher.staffId)+'|'+String(voucher.expensePeriod),list=payrollGroups.get(key)||[];list.push(voucher);payrollGroups.set(key,list);}
  const serviceYears=rows(d,'years').filter(y=>(!yearId||yearId==='*'||same(y.id,yearId))&&validDay(String(y.start||''))&&validDay(String(y.end||''))&&y.start<=cutoff&&(!from||y.end>=from));
  for(const serviceYear of serviceYears){
   const first=[serviceYear.start,from||serviceYear.start].sort().at(-1),last=[serviceYear.end,cutoff].sort()[0];if(first>last)continue;
   for(let month=first.slice(0,7);month<=last.slice(0,7);month=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),1)).toISOString().slice(0,7)){
    const monthEnd=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10),start=[first,month+'-01'].sort().at(-1),end=[last,monthEnd].sort()[0];
    const buses=contractedBuses.filter(bus=>(!(bus.yearId||bus.academicYearId)||same(bus.yearId||bus.academicYearId,serviceYear.id))&&(!bus.createdAt||day({createdAt:bus.createdAt})<=end)&&documentScope({...bus,yearId:serviceYear.id,date:end}));if(!buses.length)continue;
    if(!transport?.monthlyRoster695||!transport?.hireKey695||!transport?.contractEstimate){for(const bus of buses)issue('TRANSPORT_HIRE_PROOF_UNAVAILABLE','تعذر التحقق من استحقاقات عقود النقل؛ راجع تقرير النقل قبل اعتماد هامش النشاط.','buses',bus.id,'high','transport');continue;}
    const roster=new Map();for(const passenger of transport.monthlyRoster695(d,serviceYear.id,month))if(passenger.start<=end&&passenger.end>=start){const key=String(passenger.busId),list=roster.get(key)||[];list.push(passenger);roster.set(key,list);}
    for(const bus of buses){
     const key=transport.hireKey695(bus.id,month),declared=obligations.get(key),passengers=roster.get(String(bus.id))||[],routes=(routeGroups.get(String(bus.id))||[]).filter(r=>same(r.yearId||r.academicYearId||d.settings?.academicYearId,serviceYear.id)&&(!r.createdAt||day({createdAt:r.createdAt})<=end));
     if(!passengers.length&&!routes.length&&!(declared&&active(declared)&&!declared.cancelledAt))continue;
     const recognized=(dueGroups.get(key)||[]).some(due=>{
      if(due.period!==month||due.status!=='recognized'||!active(due)||due.cancelledAt||declared?.kind!=='transportHire'||!due.journalId||!selectedIds.has(String(due.journalId)))return false;
      const journal=entryMap.get(String(due.journalId)),rate=!declared.currency||declared.currency===currency?1:Number(due.exchangeRate),expected=Number(due.expenseBaseCents??Math.round(Number(due.amountCents)*rate));
      return posted(journal)&&same(journal.yearId,serviceYear.id)&&Number.isFinite(rate)&&rate>0&&Number.isFinite(expected)&&expected>0&&expenseProof.get(String(due.journalId))===expected;
     });if(recognized)continue;
     let expected;try{expected=transport.contractEstimate(bus,new Set(passengers.map(r=>String(r.studentId))).size);}catch(error){issue('TRANSPORT_CONTRACT_INVALID','عقد النقل يحتاج مراجعة قبل التحقق من التكلفة: '+String(error.message||error),'buses',bus.id,'high','transport');continue;}if(!(expected>0))continue;
     const payroll=(payrollGroups.get(String(bus.driverId)+'|'+month)||[]).filter(v=>(!v.busId||same(v.busId,bus.id))&&documentScope({...v,branchId:sourceBranch(v)||funds.get(String(v.accountId))?.branchId||bus.branchId},true)&&day(v)<=end);
     const pending=hirePending.get(String(bus.id))||{bus,expectedCents:0,periods:new Set(),payroll:new Set()};pending.expectedCents+=cents(expected);pending.periods.add(month);for(const v of payroll)pending.payroll.add(String(v.number||v.id));hirePending.set(String(bus.id),pending);
    }
   }
  }
  for(const pending of hirePending.values()){
   const expectedAmount=pending.expectedCents/100,periods=[...pending.periods],review=pending.payroll.size>0,action=review?'reviewDriverPayroll':'approveHire695';
   const message=review?'أجرة عقد النقل المتوقعة '+expectedAmount+' '+currency+' عن '+periods.join('، ')+' تحتاج ربطًا محاسبيًا. توجد سندات أجرة سائق: '+[...pending.payroll].join('، ')+'؛ راجع ربطها بالنقل قبل اعتماد أجرة أخرى، ولا تكرر السداد.':'أجرة نقل متوقعة غير مثبتة باستحقاق مكتمل: '+expectedAmount+' '+currency+' عن '+periods.join('، ')+'؛ افتح «النقل ← أجرة الحافلة» وراجع استحقاق الشهر وربط قيده، واعتمده إذا لم يُرحّل، ثم سجّل سداده عند الدفع. لم تضف هذه القيمة إلى المصروفات أو الالتزامات المرحلة.';
   issue(review?'UNALLOCATED_TRANSPORT_PAYROLL':'TRANSPORT_HIRE_PENDING',message,'buses',pending.bus.id,'high','transport',{expectedAmount,currency,periods,action});
  }
 }
 const visiblePostings=new Map(journals.map(j=>[String(j.id),j])),creditApplications=new Map(rows(d.v12,'studentCreditApplications326').map(a=>[String(a.id),a]));
 for(const credit of rows(d,'studentInvoiceReturns'))if(active(credit)&&credit.source==='transport292'&&num(credit.total)>0&&documentScope(credit,true)){
  const link=transportCreditLinks.get(String(credit.journalId)),visible=link&&visiblePostings.get(String(link.entry.id)),original=link&&visiblePostings.get(String(link.original.id)),application=creditApplications.get(String(credit.applicationId)),applied=cents(credit.appliedAmount737),retained=cents(credit.retainedAmount737);
  const applicationValid=link&&same(credit.sourceAdjustmentId,Y326().adjustmentId(link.entry.id,'student',credit.studentId))&&applied>=0&&retained>=0&&applied+retained===link.amount&&(applied===0?!credit.applicationId:active(application)&&application.status==='posted'&&same(application.sourceAdjustmentId,credit.sourceAdjustmentId)&&same(application.targetInvoiceId,credit.invoiceId)&&same(application.studentId,credit.studentId)&&same(application.yearId,credit.yearId)&&same(application.currency,credit.currency)&&day(application)===day(credit)&&cents(application.amount)===applied&&cents(application.sourceBaseAmount326)===applied&&cents(application.targetBaseAmount326)===applied&&cents(application.realizedFx326)===0);
  const verified=applicationValid&&visible?.lines.length===(linesByJournal.get(String(link.entry.id))||[]).length&&original?.lines.length===(linesByJournal.get(String(link.original.id))||[]).length&&transportCreditEffects.get(String(link.entry.id))===link.amount&&invoiceEffects.get(String(link.invoice.id))===cents(link.invoice.total);
  if(!verified)issue('UNPOSTED_TRANSPORT_CREDIT','تسوية نقل محفوظة لا ترتبط بقيد تخفيض إيراد وذمم وتطبيق رصيد موثق داخل النطاق؛ راجع أصلها قبل اعتماد رصيد الطالب وهامش النقل.','studentInvoiceReturns',credit.id,'high','transport');
 }
 for(const journal of journals){const entry=origin(entryMap.get(String(journal.id)));if(entry.transportCredit737&&!transportCreditLinks.has(String(entry.id)))issue('UNVERIFIED_TRANSPORT_CREDIT_POSTING','قيد يحمل مرجع تسوية نقل دون مستند ومصدر وسطور متطابقة؛ يعرض أثره الفعلي مع بقاء هامش النقل قيد المراجعة.','v12.journalEntries',entry.id,'high','transport');}
 if(!system&&(userScope.academicYearMode!=='all'||userScope.financialYearMode!=='all')&&allEntries.some(j=>posted(j)&&day(j)<from&&!readAllowed({...j,createdBy:user.id,branchId:branchId||[...(permittedBranches||[])][0]||''},{module:'finance',dataType:'financial'})))issue('POSITION_HISTORY_RESTRICTED','نطاق السنوات المسموح لا يتضمن كل القيود السابقة؛ المركز المالي المعروض محدود بالبيانات المصرح بها.','','','high');
 for(const fund of funds.values())if(active(fund)&&authorized({...fund,date:fund.openingDate||''})&&num(fund.openingBalance)&&(!branchId||String(fund.branchId||'')===branchId)&&(!fund.openingDate||fund.openingDate<=to)&&!hasSource(['openingFund'],fund.id)&&!openingFundPostings.has(String(fund.id)))issue('UNPOSTED_FUND_OPENING','رصيد الصندوق أو البنك الافتتاحي ليس له قيد افتتاحي مرحل.','financialAccounts',fund.id);
 for(const asset of rows(d,'schoolAssets'))if(active(asset)&&documentScope(asset,true)&&num(asset.baseCost??asset.cost)>0&&!selectedIds.has(String(asset.journalId))&&!assetPostings.has(String(asset.id)))issue('UNLINKED_ASSET_POSTING','الأصل المسجل لا يحمل رابط قيد اقتناء يمكن التحقق منه؛ لم يضف تقديره إلى الميزانية.','schoolAssets',asset.id);
 for(const plan of rows(d,'feePlans').concat(rows(d,'feeRangePlans')))if(active(plan)&&authorized(plan)&&(!yearId||yearId==='*'||!plan.yearId||same(plan.yearId,yearId))&&(!branchId||String(plan.branchId||'')===branchId)&&plan.revenueAccountId){const a=chart.get(String(plan.revenueAccountId));if(!a||!active(a)||a.type!=='revenue'||a.posting===false)issue('MISSING_FEE_ACCOUNT','بند رسوم مرتبط بحساب إيراد غير صالح: '+(plan.name||plan.id),'feePlans',plan.id);}
 const accountList=[...accounts.values()].map(a=>({id:a.id,code:a.code,name:a.name,type:a.type,opening:a.openingCents/100,debit:a.debitCents/100,credit:a.creditCents/100,balance:a.balanceCents/100,naturalBalance:(['liability','equity','revenue','contraAsset'].includes(a.type)?-1:1)*a.balanceCents/100,periodResult:a.resultCents/100,journalIds:[...a.journalIds]})).sort((a,b)=>String(a.code).localeCompare(String(b.code)));
 const sum=(types,key='balance')=>round(accountList.filter(a=>types.includes(a.type)).reduce((n,a)=>n+a[key],0)),balance=id=>(accounts.get(id)?.balanceCents||0)/100;
 const revenue=-sum(['revenue'],'periodResult'),expenses=sum(['expense'],'periodResult'),currentResult=-sum(['revenue','expense']),assets=sum(['asset','contraAsset']),liabilities=-sum(['liability']),equity=-sum(['equity'])+currentResult;
 const receivable=[...parties.values()].reduce((n,p)=>n+Math.max(0,p.balanceCents),0)/100,payable=[...parties.values()].reduce((n,p)=>n+Math.max(0,-p.balanceCents),0)/100;
 const cashRows=accountList.filter(a=>['1101-CASH','1102-BANK'].includes(a.id)),totals={revenue,expenses,profit:round(revenue-expenses),assets,liabilities,equity,currentResult,receivable,payable,studentReceivableNet:balance('1103-AR'),supplierPayableNet:-balance('2101-AP'),cash:balance('1101-CASH'),banks:balance('1102-BANK'),inventory:balance('1104-BOOKS'),cashOpening:round(cashRows.reduce((n,a)=>n+a.opening,0)),cashMovement:round(cashRows.reduce((n,a)=>n+a.debit-a.credit,0)),balanceDifference:round(assets-liabilities-equity)};
 for(const key of Object.keys(totals))totals[key]=round(totals[key])||0;
 if(!filter.accountId&&Math.abs(totals.balanceDifference)>=.01)issue('BALANCE_DIFFERENCE','الأصول لا تساوي الالتزامات وحقوق الملكية في النطاق المحدد. راجع القيود وحركات الفروع.');
 const unallocated=activities.get('unallocated');if(unallocated.expenseCents||unallocated.revenueCents)issue('UNALLOCATED_ACTIVITY','توجد إيرادات أو مصروفات عامة غير موزعة؛ هوامش الأنشطة قبل تحميل هذه المبالغ.','','','medium');
 const activityRows=[...activities.values()].map(a=>({key:a.key,label:a.label,revenue:a.revenueCents/100,expenses:a.expenseCents/100,margin:(a.revenueCents-a.expenseCents)/100,basis:'contribution-before-overhead',overheadAllocated:false,complete:!issues.some(i=>i.activity===a.key),journalIds:[...a.journalIds]}));
 return {basis:'posted-ledger',currency,scope:{yearId,branchId,schoolId,from,to,profitFrom:from,positionFrom:journals.reduce((first,j)=>!first||j.date<first?j.date:first,''),positionTo:to,positionBasis:'cumulative-authorized-postings',accountId:String(filter.accountId||'')},totals,accounts:accountList,activities:activityRows,journals,parties:[...parties.values()].map(p=>({...p,balance:p.balanceCents/100,receivable:Math.max(0,p.balanceCents)/100,payable:Math.max(0,-p.balanceCents)/100})),issues,complete:!issues.some(i=>i.severity==='high'),balanced:Math.abs(totals.balanceDifference)<.01&&!issues.some(i=>['UNBALANCED_JOURNAL','MISSING_ACCOUNT','INVALID_POSTING_ACCOUNT','INVALID_JOURNAL_AMOUNT'].includes(i.code))};
}
return {managerSummary737,debitCredit593,invoiceBreakdown592,profitDetail592,init,consolidateAccounts,postJournal,reverseJournal,manualFinancialLines,manualAccountTotals,accountMovements,saveAsset,assetBookValue,businessTotals,statements,cashTotals524,profitComparison524,bookMarginProof547,withdrawalPreview524,postWithdrawal524,baseValue,active,round};
});
