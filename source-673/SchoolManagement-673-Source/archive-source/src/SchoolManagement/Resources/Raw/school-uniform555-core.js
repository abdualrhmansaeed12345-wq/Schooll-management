/* Official grade uniforms reuse guarded inventory definitions. School production
 * costs use the existing purchase/settlement ledgers with an explicit 708 marker;
 * direct-tailor student snapshots and historical journals remain unchanged.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolUniform555=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const dep=(name,globalName)=>typeof module==='object'&&module.exports?require('./'+name+'.js'):globalThis[globalName];
const Core=()=>dep('inventory-management292-core','SchoolInventoryManagement292Core');
const Hash=()=>dep('audit-log527-core','SchoolAuditLog527');
const rows=(db,key)=>Array.isArray(db?.[key])?db[key]:[];
const same=(a,b)=>String(a??'')===String(b??'');
const copy=v=>v==null?v:JSON.parse(JSON.stringify(v));
const code=(db,grade)=>Hash().sha256('uniform-grade555|'+String(db?.settings?.schoolCode||db?.v12?.tenant?.schoolId||'')+'|'+String(grade.id)).slice(0,20).toUpperCase();
function gradeKey583(db,grade){
 const A=dep('academic-structure292-core','SchoolAcademicStructure292Core'),official=A?.officialGrade489?.(grade);
 return official?.code||String(grade.officialGradeCode489||'').trim()||'id:'+String(grade.id);
}
function gradeRows583(db){
 const saved=new Set(rows(db,'schoolSupplies').filter(p=>p.type==='uniform'&&!p.parentItemId&&p.uniformGradeId571&&!p.deletedAt).map(p=>String(p.uniformGradeId571)));
 const levels=rows(db,'gradeLevels292').filter(x=>!x.deletedAt&&(x.active!==false||saved.has(String(x.id))));
 if(levels.length)return levels.map(x=>({...x,id:String(x.id),name:String(x.name||x.title||x.label||x.id)}));
 const keys=new Set();return rows(db,'classes').filter(x=>x.active!==false&&!x.deletedAt).map(x=>({...x,id:String(x.gradeId||x.gradeOrder||x.gradeLevelId||x.id),name:String(x.gradeName||x.name||x.id)})).filter(x=>{if(keys.has(x.id))return false;keys.add(x.id);return true;});
}
function grades(db){
 const all=gradeRows583(db),year=db.settings?.academicYearId,policies=rows(db,'schoolSupplies').filter(x=>x.type==='uniform'&&!x.parentItemId&&!x.deletedAt&&x.active!==false&&x.uniformGradeId571),groups=new Map();
 for(const g of all){const key=gradeKey583(db,g);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(g);}
 return [...groups.values()].map(group=>{
  const current=group.filter(g=>g.active!==false&&(!g.yearId||same(g.yearId,year)));
  const saved=group.filter(g=>policies.some(p=>same(p.uniformGradeId571,g.id)));
  const chosen=saved.length===1?saved[0]:current.find(g=>policies.some(p=>same(p.uniformGradeId571,g.id)))||current[0]||saved[0]||group.find(g=>g.active!==false);
  return chosen?{id:chosen.id,name:chosen.name}:null;
 }).filter(Boolean);
}
function policyGrades583(db){
 const visible=grades(db),ids=new Set(visible.map(g=>g.id)),saved=new Set(rows(db,'schoolSupplies').filter(p=>p.type==='uniform'&&!p.parentItemId&&p.uniformGradeId571&&!p.deletedAt&&p.active!==false).map(p=>String(p.uniformGradeId571)));
 return visible.concat(gradeRows583(db).filter(g=>saved.has(g.id)&&!ids.has(g.id)).map(g=>({id:g.id,name:g.name+' (سياسة سابقة — '+g.id+')'})));
}
function classMatchesGrade583(db,clazz,gradeId){
 const levels=rows(db,'gradeLevels292'),raw=String(levels.length?clazz.gradeLevelId||clazz.gradeId:clazz.gradeId||clazz.gradeOrder||clazz.gradeLevelId||clazz.id);
 if(same(raw,gradeId))return true;
 const a=gradeRows583(db).find(g=>same(g.id,gradeId)),b=gradeRows583(db).find(g=>same(g.id,raw));
 if(!a||!b)return false;
 const ak=gradeKey583(db,a),bk=gradeKey583(db,b);return !ak.startsWith('id:')&&ak===bk;
}
function plan(db,gradeId){const grade=gradeRows583(db).find(g=>same(g.id,gradeId));if(!grade)throw Error('اختر الصف الرسمي الموجود في المدرسة أولاً.');const slug=code(db,grade);return {grade:{id:grade.id,name:grade.name},parentId:'UNIFORM555-'+slug,sku:'UNF-'+slug};}
function details(db,gradeId){const {grade,parentId}=plan(db,gradeId),parent=rows(db,'schoolSupplies').find(x=>same(x.id,parentId)&&x.type==='uniform'&&!x.deletedAt&&x.active!==false);if(!parent)return {grade,parent:null,components:[]};return {grade,parent:copy(parent),components:Array.isArray(parent.uniformComponents734)?parent.uniformComponents734.map(name=>({name})):Array.isArray(parent.uniformComponents584)?parent.uniformComponents584.map(name=>({name})):copy(rows(db,'schoolSupplies').filter(x=>same(x.parentItemId,parentId)&&x.active!==false&&!x.deletedAt))};}
function validateInput(db,input){
 const ref=plan(db,input?.gradeId),price=Number(input?.price),items=input?.components;
 if(!Number.isFinite(price)||price<=0||price>1e9)throw Error('سعر الزي للصف يجب أن يكون موجبًا وضمن الحدود المعتمدة.');
 if(!Array.isArray(items)||items.length<1||items.length>12)throw Error('أضف من مكون واحد إلى 12 مكونًا للزي.');
 const components=items.map((x,i)=>{const name=String(x?.name||x||'').trim();if(!name||name.length>120||/[\x00-\x1f]/.test(name))throw Error('اسم مكون الزي غير صالح.');return{name,position:i};});
 if(new Set(components.map(x=>x.name.normalize('NFKC').toLowerCase())).size!==components.length)throw Error('لا تكرر المكون نفسه مرتين.');
 const tailorSupplierId=String(input?.tailorSupplierId||'').trim();
 if(tailorSupplierId&&!rows(db,'suppliers').some(x=>same(x.id,tailorSupplierId)&&x.active!==false&&!x.deletedAt))throw Error('اختر الخياط من موردي المدرسة الفعالين أولاً.');
 const measurementAddress=String(input?.measurementAddress||'').trim();
 if(measurementAddress.length>300||(/[\x00-\x1f]/.test(measurementAddress)))throw Error('عنوان محل قياس الزي غير صالح.');
 const measurementInstructions=String(input?.measurementInstructions||'').trim();
 if(measurementInstructions.length>500||(/[\x00-\x1f]/.test(measurementInstructions)))throw Error('تعليمات قياس الزي غير صالحة.');
 const costText=input?.tailorCost571;
 const tailorCost571=costText==null||String(costText).trim()===''?null:Number(costText);
 if(tailorCost571!==null&&(!tailorSupplierId||!Number.isFinite(tailorCost571)||tailorCost571<0||tailorCost571>1e9))throw Error('حدد موردًا فعالًا وتكلفة تفصيل صحيحة.');
 return {...ref,price,components,tailorSupplierId,measurementAddress,measurementInstructions,tailorCost571};
}
function save(db,user,input){
 if(!user||user.active===false||user.deletedAt||!Core().admin(user)||user.branchId&&user.isFullAdmin!==true||db.settings?.branchScoped===true)throw Error('سياسة زي الصفوف متاحة لمدير المدرسة العام فقط.');
 const p=validateInput(db,input),original=details(db,p.grade.id),stage={...db,settings:copy(db.settings||{}),v12:{...(db.v12||{}),operationLedger:[...rows(db.v12,'operationLedger')]},schoolSupplies:copy(rows(db,'schoolSupplies'))};
 // Definitions only append their own ledger rows; movement and attachment history stay read-only.
 Core().requirePermission(stage,user,'add');
 const oldParent=rows(db,'schoolSupplies').find(x=>same(x.id,p.parentId)),direct=Array.isArray(oldParent?.uniformComponents584)||input.directTailor584===true;if(direct&&oldParent&&!Array.isArray(oldParent.uniformComponents584))throw Error('السياسة القديمة مرتبطة بتعريفات مخزنية؛ لا يمكن تحويلها تلقائيًا دون مراجعة السجلات.');if(direct&&(!p.tailorSupplierId||p.tailorCost571==null))throw Error('حدد مورد التفصيل وتكلفته أولًا.');const stockMode=direct?null:(input.uniformSupplyMode671||oldParent?.uniformSupplyMode671||(!p.tailorSupplierId||p.tailorCost571==null?'manufactured':null));const descriptive=!direct&&(input.descriptionOnly734===true||Array.isArray(oldParent?.uniformComponents734)),parent={...(direct?{uniformComponents584:p.components.map(c=>c.name)}:{}),...(descriptive?{uniformComponents734:p.components.map(c=>c.name)}:{}),...(stockMode?{uniformSupplyMode671:stockMode}:{}),id:p.parentId,type:'uniform',name:'الزي المدرسي — '+p.grade.name,sku:p.sku,salePrice:p.price,reorderLevel:0,uniformGradeId571:p.grade.id,tailorCost571:p.tailorCost571,tailorSupplierId:p.tailorSupplierId,measurementAddress:p.measurementAddress,measurementInstructions:p.measurementInstructions,active:true};
 Core().itemSave(stage,user,parent);
 if(!direct&&!descriptive){for(const part of p.components){
  const slug=Hash().sha256(p.parentId+'|'+part.name.normalize('NFKC').toLowerCase()).slice(0,12).toUpperCase();
  Core().itemSave(stage,user,{id:p.parentId+'-PART-'+slug,name:part.name,type:'uniform',sku:p.sku+'-'+slug,parentItemId:p.parentId,salePrice:0,reorderLevel:0,active:true});
 }
 const selected=new Set(p.components.map(part=>p.parentId+'-PART-'+Hash().sha256(p.parentId+'|'+part.name.normalize('NFKC').toLowerCase()).slice(0,12).toUpperCase()));
 for(const row of rows(stage,'schoolSupplies').filter(x=>same(x.parentItemId,p.parentId)&&x.active!==false&&!selected.has(String(x.id))))Core().itemSave(stage,user,{...row,active:false});}
 // Publish the entire guarded definition/audit batch once, only after every
 // component passes native validation. Historical rows remain soft-disabled.
 db.schoolSupplies=stage.schoolSupplies;db.v12.operationLedger=stage.v12.operationLedger;

 if(!db.settings.inventoryManagement292&&stage.settings.inventoryManagement292)db.settings.inventoryManagement292=stage.settings.inventoryManagement292;
 return {...details(db,p.grade.id),changes:p.components.length+(original.parent?1:1)};
}
function archive(db,user,gradeId){
 if(!user||user.active===false||user.deletedAt||!Core().admin(user)||user.branchId&&user.isFullAdmin!==true||db.settings?.branchScoped===true)throw Error('تعطيل سياسة الزي متاح للمدير العام فقط.');
 const x=details(db,gradeId);if(!x.parent)throw Error('لا توجد سياسة فعالة لهذا الصف.');
 // Stop future billing first, preserve all already issued invoices.
 const feeCode='uniform571:'+x.parent.id;
 if([...rows(db,'feePlans'),...rows(db,'feeRangePlans')].some(r=>r.active!==false&&!r.deletedAt&&same(r.serviceCode,feeCode)))throw Error('عطل تعريفات رسوم الزي المرتبطة أولًا؛ الفواتير السابقة تبقى محفوظة.');
 const storedChildren=rows(db,'schoolSupplies').filter(r=>same(r.parentItemId,x.parent.id)&&r.active!==false&&!r.deletedAt);
 const ids=new Set([x.parent.id,...storedChildren.map(r=>r.id)].map(String));
 if(rows(db,'inventoryRequests292').some(r=>ids.has(String(r.itemId))&&r.active!==false&&!r.deletedAt&&!['completed','cancelled','rejected','delivered'].includes(r.status)))throw Error('أنهِ طلبات الزي القائمة أو ألغها بالطريقة المعتمدة قبل تعطيل السياسة.');
 const stage={...db,settings:copy(db.settings||{}),v12:{...(db.v12||{}),operationLedger:[...rows(db.v12,'operationLedger')]},schoolSupplies:copy(rows(db,'schoolSupplies'))};
 // Definitions only append their own ledger rows; movement and attachment history stay read-only.
 // Children must be archived while their parent remains active.
 for(const part of storedChildren)Core().itemSave(stage,user,{...part,active:false});
 Core().itemSave(stage,user,{...x.parent,active:false});
 db.schoolSupplies=stage.schoolSupplies;db.v12.operationLedger=stage.v12.operationLedger;
 return {id:x.parent.id,archived:true};
}
function feeLink(db,user,input){
 const F=dep('fee-settings292-core','SchoolFeeSettings292'),p=details(db,input.gradeId).parent;
 if(!p||!p.uniformGradeId571)throw Error('احفظ سياسة الزي وسعره أولًا.');
 if(Array.isArray(p.uniformComponents584)&&(p.tailorCost571==null||!p.tailorSupplierId))throw Error('احفظ خياط التفصيل المباشر وتكلفته أولًا.');
 if(!Core().admin(user)||user.branchId&&user.isFullAdmin!==true||db.settings?.branchScoped===true)throw Error('ربط الزي بالرسوم للمدير العام فقط.');
 const cls=rows(db,'classes').find(r=>same(r.id,input.classId)&&r.active!==false&&!r.deletedAt);
 if(!cls||cls.yearId&&!same(cls.yearId,db.settings.academicYearId)||!classMatchesGrade583(db,cls,input.gradeId))throw Error('اختر شعبة فعالة من صف السياسة في السنة الحالية.');
 const yearId=String(db.settings.academicYearId),code='uniform571:'+p.id;
 const plans=rows(db,'feePlans').filter(r=>r.active!==false&&!r.deletedAt&&same(r.classId,cls.id)&&same(r.yearId,yearId)&&r.feeType==='uniform');
 if(plans.length>1)throw Error('يوجد أكثر من رسم زي فعال لهذه الشعبة؛ راجع التعريفات المكررة في إعدادات الرسوم.');
 const old=plans[0];
 if(old&&!input.feePlanId)throw Error('يوجد تعريف رسوم زي لهذه الشعبة. اختر التعريف الحالي لتجنب رسم مكرر.');
 if(input.feePlanId&&(!old||!same(old.id,input.feePlanId)))throw Error('تعريف الرسوم المحدد لا يخص زي هذا الصف في السنة الحالية.');
 if(old?.serviceCode?.startsWith('uniform571:')&&old.serviceCode!==code)throw Error('تعريف الرسوم مرتبط بسياسة زي أخرى. راجع السياسة قبل التغيير.');
 return F.saveDefinition(db,user,{...(old||{}),id:old?.id,yearId,classId:cls.id,branchId:cls.branchId||'',feeType:'uniform',serviceCode:code,name:old?.name||'رسوم الزي المدرسي',term:'السنة كاملة',amount:p.salePrice,dueDate:input.dueDate,revenueAccountId:old?.revenueAccountId||'4102-BOOKS',active:true},false);
}
const validDoc571=r=>!!r&&r.active!==false&&!r.deletedAt&&!r.cancelled&&!r.cancelledAt&&!['cancelled','canceled','void','voided','deleted','reversed','ملغاة','ملغى','ملغي','محذوف'].includes(String(r.status||'').trim().toLowerCase());
// Read-only allocation uses the frozen invoice policy and the same account
// rounding as posting. Cash and applied credits are separate from revenue.
function invoiceLineAmounts736(invoice){
 const F=dep('finance-core','SchoolFinanceCore'),items=rows(invoice,'items'),gross=item=>Number(item.quantity||1)*Number(item.unitPrice??item.price??0),eligible=item=>(item.type==='fee'||!item.type&&!/بيع كتب|book sale/i.test(invoice.term||''))&&item.allowDiscount!==false;
 const eligibleGross=items.filter(eligible).reduce((n,item)=>n+gross(item),0),discount=invoice.feePolicy250?.tuitionAllocation703?Math.min(eligibleGross,Number(invoice.feePolicy250.discountAmount)||0):0;
 const weights=items.map(item=>gross(item)*(discount>0&&eligible(item)?1-discount/eligibleGross:1)),account=item=>String(item.revenueAccountId||(item.type==='book'?'4102-BOOKS':'4101-FEES')),groups=new Map(),credits=new Map(F.invoiceRevenueLines(invoice,invoice.total??invoice.grandTotal??invoice.netTotal??invoice.net??invoice.amount??Core().round(items.reduce((n,item)=>n+gross(item),0)-Number(invoice.discount??invoice.discountAmount??0))).map(line=>[line.accountId,Math.round(line.credit*100)]));
 for(const [i,item]of items.entries()){const id=account(item),g=groups.get(id)||{gross:0,running:0,allocated:0};g.gross+=weights[i];groups.set(id,g);}
 const nets=items.map((item,i)=>{const g=groups.get(account(item));g.running+=weights[i];const cumulative=g.gross?Math.round((credits.get(account(item))||0)*g.running/g.gross):0,value=cumulative-g.allocated;g.allocated=cumulative;return value;});
 const total=nets.reduce((n,v)=>n+v,0),cash=Math.round((Number(invoice.paid??invoice.paidAmount??0)-Number(invoice.creditApplied||0))*100),credit=Math.round(Number(invoice.creditApplied||0)*100);let running=0;
 return nets.map((net,lineIndex)=>{const prior=running;running+=net;const cut=value=>total?Math.round(value*running/total)-Math.round(value*prior/total):0,collected=cut(cash),creditApplied=cut(credit);return{lineIndex,billed:net/100,collected:collected/100,creditApplied:creditApplied/100,balance:(net-collected-creditApplied)/100};});
}
function financialRows571(db,yearId=db.settings?.academicYearId){
 const result=[],purchases=new Map(),journals=new Map();
 const entries=rows(db.v12,'journalEntries');
 const reversed=new Set(entries.filter(j=>j.reversesJournalId!=null).map(j=>String(j.reversesJournalId)));
 for(const p of rows(db,'bookPurchases'))if(validDoc571(p)&&!purchases.has(String(p.id)))purchases.set(String(p.id),p);
 for(const j of entries)if(j.sourceType==='purchase'&&j.status==='posted'&&!reversed.has(String(j.id))&&!journals.has(String(j.sourceId)))journals.set(String(j.sourceId),j);
 for(const invoice of rows(db,'invoices')){
  if(!validDoc571(invoice)||invoice.returnId||['draft','pending'].includes(invoice.status)||(yearId!=='*'&&!same(invoice.yearId,yearId)))continue;
  const items=rows(invoice,'items');
  if(!items.some(item=>item.uniform571?.version===571))continue;
  const lineAmounts=items.map(item=>Math.round(Number(item.quantity??1)*Number(item.unitPrice??item.price??0)*100));
  const gross=lineAmounts.reduce((sum,value)=>sum+value,0);
  const discountCents=Math.round(Number(invoice.discount??invoice.discountAmount??0)*100);
  let running=0,allocated=0;
  for(const [i,item] of items.entries()){
   running+=lineAmounts[i];
   // Allocate against the entire saved invoice. Cumulative rounding leaves
   // the original discount intact even when it falls between currency cents.
   const cumulative=gross>0?Math.round(discountCents*(running/gross)):0;
   const discountCentsForLine=cumulative-allocated;
   allocated=cumulative;
   if(item.uniform571?.version!==571||item.uniform571.stockManaged708===true)continue;
   const p=item.uniform571,price=lineAmounts[i]/100,netBilled=(lineAmounts[i]-discountCentsForLine)/100;
   const purchaseId='UNF571-'+Hash().sha256(String(invoice.id)+'|'+String(item.feePlanId)).slice(0,28).toUpperCase();
   const purchase=purchases.get(purchaseId),journal=purchase&&journals.get(purchaseId);
   const paid=journal?Number(purchase.paid||0):0,allocation=invoiceLineAmounts736(invoice)[i],net=allocation?.billed??netBilled;
   result.push({invoiceId:invoice.id,lineIndex:i,feePlanId:item.feePlanId,purchaseId,number:invoice.number,studentId:invoice.studentId,studentName:invoice.studentName,policyId:p.policyId,supplierId:p.supplierId,currency:p.currency||invoice.currency||db.settings?.baseCurrency,directTailor584:p.directTailor584===true,billed:price,netBilled:net,collected:allocation?.collected||0,creditApplied:allocation?.creditApplied||0,balance:allocation?.balance??net,expectedCost:p.unitCost,expectedMargin:net-p.unitCost,recognizedCost:journal?Number(purchase.total):null,paid,remaining:journal?Core().round(Number(purchase.total)-paid):null,margin:journal?Core().round(net-Number(purchase.total)):null,recognized:!!journal});
  }
 }
 return result;
}
function recognizeCost571(db,user,input){
 const E=dep('erp-core','SchoolErpCore'),r=financialRows571(db).find(x=>same(x.invoiceId,input.invoiceId)&&same(x.feePlanId,input.feePlanId));
 if(!r)throw Error('اختر فاتورة زي صادرة في السنة الحالية.');
 if(r.recognized)return rows(db,'bookPurchases').find(p=>same(p.id,r.purchaseId));
 if(rows(db,'bookPurchases').some(p=>same(p.id,r.purchaseId)))throw Error('توجد فاتورة تكلفة سابقة أو ملغاة؛ راجعها قبل إعادة الاعتماد.');
 if(!(r.expectedCost>0))throw Error('لا توجد تكلفة موجبة لاعتمادها.');
 return E.purchase(db,user,{id:r.purchaseId,date:input.date,warehouseId:r.directTailor584?'':input.warehouseId,supplierId:r.supplierId,uniformInvoiceId571:r.invoiceId,uniformFeePlanId571:r.feePlanId,uniformPolicyId571:r.policyId,lines:[{itemType:'other',name:'تفصيل زي — '+r.number,quantity:1,unitCost:r.expectedCost}],paymentPlan:{cash:0,bank:0,credit:r.expectedCost}});
}
function production708(db,reference,yearId=db.settings?.academicYearId){
 const issues=rows(db,'supplyMovements').filter(r=>validDoc571(r)&&r.status==='posted'&&same(r.yearId,yearId)&&same(r.production672?.reference,reference));
 if(!issues.length)throw Error('اختر دفعة تصنيع محفوظة في السنة المحددة.');
 const first=issues[0],p=first.production672,agreement=issues.find(r=>r.production672.agreement)?.production672.agreement;
 if(!p.supplierId||p.staffId)throw Error('فاتورة التفصيل تخص الخياط الخارجي؛ خياط المدرسة تُصرف مستحقاته من الرواتب.');
 if(issues.some(r=>!same(r.warehouseId,first.warehouseId)||!same(r.production672.supplierId,p.supplierId)||!same(r.production672.productId,p.productId)||r.costSnapshot670?.currency!==first.costSnapshot670?.currency||!!r.production672.accounting708!==!!p.accounting708))throw Error('تفاصيل دفعة التصنيع غير متسقة.');
 const lot=rows(db,'inventoryMovements292').find(r=>validDoc571(r)&&r.sourceType==='uniformBatch697'&&same(r.sourceId,reference)&&same(r.yearId,yearId));
 const labor=Number(agreement?.labor??lot?.receipt697?.labor),pieces=Number(agreement?.pieces??lot?.quantity);
 if(!Number.isFinite(labor)||labor<=0||Math.round(labor*100)/100!==labor||!Number.isSafeInteger(pieces)||pieces<1)throw Error('أثبت عدد الأطقم وأجرة الدفعة عند صرف القماش أو استلام الإنتاج أولًا.');
 if(lot&&(Number(lot.quantity)!==pieces||Number(lot.receipt697?.labor)!==labor))throw Error('تكلفة اتفاق الخياط لا تطابق استلام الدفعة.');
 const purchaseId='UNFP708-'+Hash().sha256(String(yearId)+'|'+String(reference)).slice(0,28).toUpperCase();
 return {reference:String(reference),yearId:String(yearId),productId:String(p.productId),supplierId:String(p.supplierId),warehouseId:String(first.warehouseId),currency:String(first.costSnapshot670.currency),pieces,labor,purchaseId,accounting708:p.accounting708===true};
}
function validateProductionPurchase708(db,purchase){
 if(!purchase.uniformProduction708&&!String(purchase.id).startsWith('UNFP708-'))return null;
 const p=purchase.uniformProduction708,r=production708(db,p?.reference,purchase.yearId||db.settings?.academicYearId),line=purchase.lines?.[0];
 if(!p||p.version!==708||!same(p.productId,r.productId)||p.pieces!==r.pieces||p.labor!==r.labor||!!p.accounting708!==r.accounting708||!same(purchase.id,r.purchaseId)||!same(purchase.supplierId,r.supplierId)||!same(purchase.warehouseId,r.warehouseId)||(purchase.currency||db.settings.baseCurrency)!==r.currency||purchase.lines?.length!==1||line.itemType!=='other'||Number(line.quantity)!==1||Number(line.unitCost)!==r.labor||line.name!=='تفصيل دفعة زي — '+r.reference||purchase.uniformInvoiceId571||purchase.uniformFeePlanId571||purchase.uniformPolicyId571)throw Error('فاتورة الخياط لا تطابق اتفاق دفعة تصنيع المدرسة.');
 return r;
}
function recognizeProductionCost708(db,user,input){
 if(!Core().admin(user)||user.branchId&&user.isFullAdmin!==true||db.settings?.branchScoped===true)throw Error('اعتماد فاتورة دفعة التصنيع للمدير العام فقط.');
 const r=production708(db,input.reference),old=rows(db,'bookPurchases').find(p=>same(p.id,r.purchaseId));
 Core().requirePermission(db,user,'viewCost',r.warehouseId);Core().assertOpenYear(db,r.yearId);
 if(old){if(!validDoc571(old))throw Error('فاتورة الدفعة السابقة ملغاة؛ راجعها قبل إنشاء التزام جديد.');validateProductionPurchase708(db,old);return old;}
 const E=dep('erp-core','SchoolErpCore');
 return E.purchase(db,user,{id:r.purchaseId,date:input.date,warehouseId:r.warehouseId,supplierId:r.supplierId,uniformProduction708:{version:708,reference:r.reference,productId:r.productId,pieces:r.pieces,labor:r.labor,...(r.accounting708?{accounting708:true}:{})},lines:[{itemType:'other',name:'تفصيل دفعة زي — '+r.reference,quantity:1,unitCost:r.labor}],paymentPlan:{cash:0,bank:0,credit:r.labor}});
}
function productionFinance708(db,yearId=db.settings?.academicYearId){
 const references=[...new Set(rows(db,'supplyMovements').filter(r=>validDoc571(r)&&r.status==='posted'&&same(r.yearId,yearId)&&r.production672?.supplierId).map(r=>r.production672.reference))],out=[];
 for(const ref of references){
  const issue=rows(db,'supplyMovements').find(r=>same(r.yearId,yearId)&&r.production672?.reference===ref),agreement=rows(db,'supplyMovements').find(r=>same(r.yearId,yearId)&&r.production672?.reference===ref&&r.production672.agreement)?.production672.agreement;
  const purchaseId='UNFP708-'+Hash().sha256(String(yearId)+'|'+String(ref)).slice(0,28).toUpperCase(),purchase=rows(db,'bookPurchases').find(p=>same(p.id,purchaseId)&&validDoc571(p));
  const lot=rows(db,'inventoryMovements292').find(r=>validDoc571(r)&&r.sourceType==='uniformBatch697'&&same(r.sourceId,ref)&&same(r.yearId,yearId));
  const labor=Number(agreement?.labor??lot?.receipt697?.labor??0),paid=purchase?Number(purchase.paid||0):0;
  out.push({reference:ref,yearId:String(yearId),warehouseId:issue.warehouseId,supplierId:issue.production672.supplierId,productId:issue.production672.productId,currency:issue.costSnapshot670?.currency||db.settings.baseCurrency,pieces:Number(agreement?.pieces??lot?.quantity??0),labor,purchaseId:purchase?.id||'',recognized:!!purchase,paid,remaining:purchase?Core().round(Number(purchase.total)-paid):null});
 }
 return out;
}

// Physical delivery margin: billed revenue is shown separately from the share
// attributable to delivered units; returns remove that share and reverse COGS.
function stockFinance708(db,user,scope={}){
 const I=Core(),F=dep('finance-core','SchoolFinanceCore'),R=dep('role-permissions292-core','SchoolRolePermissions292Core'),readDb={...db,settings:{...db.settings,inventoryManagement292:{...db.settings?.inventoryManagement292}},v12:{...db.v12}},yearId=scope.yearId||db.settings?.academicYearId,currency=String(db.settings?.baseCurrency||'YER');
 const warehouses=new Set(rows(db,'schoolWarehouses').filter(w=>I.active(w)&&R.recordAllowed(db,user,w,{module:'inventory',dataType:'financial'})&&(!scope.warehouseId||same(w.id,scope.warehouseId))&&(!scope.branchId||same(w.branchId,scope.branchId))&&(!user?.branchId||user.isFullAdmin===true||same(w.branchId,user.branchId))&&I.permission(readDb,user,'view',w.id)&&I.permission(readDb,user,'viewCost',w.id)).map(w=>String(w.id)));
 const unscoped=I.admin(user)&&!user?.branchId&&!scope.branchId&&!scope.warehouseId&&warehouses.size===rows(db,'schoolWarehouses').filter(I.active).length,matchedDeliveries=new Set();
 const valued=r=>r.uniformAccounting708?.version===708&&r.uniformAccounting708.totalCost!=null&&Number.isFinite(Number(r.uniformAccounting708.totalCost))&&Number(r.uniformAccounting708.totalCost)>=0;
 const result=[],totals={billed:0,collected:0,creditApplied:0,balance:0,deliveredRevenue:0,postedCost:0,margin:0,deliveredQuantity:0},stages={raw:0,wip:0,finished:0,cogs:0},issues=[];
 const inYear=r=>same(r.yearId,yearId),visibleDelivery=r=>warehouses.has(String(r.warehouseId))&&inYear(r)&&R.recordAllowed(db,user,r,{module:'inventory',dataType:'financial'});
 const byId=key=>new Map(rows(db,key).map(r=>[String(r.id),r])),students=byId('students'),classes=byId('classes'),products=byId('schoolSupplies'),byInvoice=new Map();
 const deliveries=rows(db,'studentItemDeliveries292').filter(r=>validDoc571(r)&&r.status==='delivered'&&!r.returnedAt&&r.itemType==='supply'&&products.get(String(r.itemId))?.type==='uniform'&&visibleDelivery(r));
 let missingCostQuantity=0;
 for(const receipt of deliveries){const key=JSON.stringify([String(receipt.invoiceId),String(receipt.uniformPolicyId734||receipt.itemId)]);if(!byInvoice.has(key))byInvoice.set(key,[]);byInvoice.get(key).push(receipt);}
 for(const invoice of rows(db,'invoices')){
  if(!inYear(invoice)||!rows(invoice,'items').some(item=>item.uniform571?.stockManaged708||item.type==='inventory'&&item.itemType==='supply'))continue;
  const student=students.get(String(invoice.studentId)),cls=classes.get(String(invoice.classId||student?.classId)),branch=invoice.branchId||student?.branchId||cls?.branchId||'';
  const invoiceDate=String(invoice.date||invoice.createdAt||'').slice(0,10);
  if(!validDoc571(invoice)||invoice.returnId||['draft','pending'].includes(invoice.status)||!inYear(invoice)||!R.recordAllowed(db,user,invoice,{module:'finance',dataType:'financial'})||scope.branchId&&!same(branch,scope.branchId)||user?.branchId&&user.isFullAdmin!==true&&!same(branch,user.branchId)||scope.classId&&!same(invoice.classId,scope.classId)||scope.studentId&&!same(invoice.studentId,scope.studentId)||scope.from&&invoiceDate<scope.from||scope.to&&invoiceDate>scope.to)continue;
  const items=rows(invoice,'items'),rate=invoice.currency&&invoice.currency!==currency?Number(invoice.exchangeRate):1;
  if(!Number.isFinite(rate)||rate<=0){issues.push('الفاتورة '+(invoice.number||invoice.id)+' بلا سعر صرف محفوظ صالح');continue;}
  const allocations=invoiceLineAmounts736(invoice);
  const eligible=item=>(item.type==='fee'||!item.type&&!/بيع كتب|book sale/i.test(invoice.term||''))&&item.allowDiscount!==false;
  const gross=item=>Number(item.quantity||1)*Number(item.unitPrice||0),eligibleGross=items.filter(eligible).reduce((n,item)=>n+gross(item),0),policyDiscount=invoice.feePolicy250?.tuitionAllocation703?Math.min(eligibleGross,Number(invoice.feePolicy250.discountAmount)||0):0;
  const raw=items.map(item=>gross(item)*(policyDiscount>0&&eligible(item)?1-policyDiscount/eligibleGross:1));
  const account=item=>String(item.revenueAccountId||(item.type==='book'?'4102-BOOKS':'4101-FEES')),shares=new Map(),credits=new Map(F.invoiceRevenueLines(invoice,F.round(F.totalOf(invoice)*rate)).map(l=>[l.accountId,Math.round(l.credit*100)]));
  for(const [i,item] of items.entries()){const id=account(item),r=shares.get(id)||{gross:0,running:0,assigned:0};r.gross+=raw[i];shares.set(id,r);}
  for(const [i,item] of items.entries()){
   const share=shares.get(account(item));share.running+=raw[i];const amount=share.gross?Math.round((credits.get(account(item))||0)*share.running/share.gross):0,net=(amount-share.assigned)/100;share.assigned=amount;
   const itemId=item.uniform571?.stockManaged708===true?item.uniform571.policyId:item.type==='inventory'&&item.itemType==='supply'?item.itemId:null;
   const product=products.get(String(itemId));if(!itemId||product?.type!=='uniform'||Array.isArray(product.uniformComponents584)||!R.recordAllowed(db,user,product,{module:'inventory',dataType:'financial'}))continue;
   const matching=byInvoice.get(JSON.stringify([String(invoice.id),String(itemId)]))||[];
   const itemWarehouse=item.warehouseId||product.warehouseId||'';
   if(itemWarehouse&&!warehouses.has(String(itemWarehouse))||!itemWarehouse&&!unscoped&&!matching.length)continue;
   if(scope.warehouseId&&!same(itemWarehouse,scope.warehouseId)&&!matching.length)continue;
   for(const delivery of matching)matchedDeliveries.add(String(delivery.id));
   const quantity=Number(item.quantity||1),deliveredQuantity=matching.reduce((n,r)=>n+Number(r.quantity),0),unvaluedQuantity=matching.filter(r=>!valued(r)).reduce((n,r)=>n+Number(r.quantity),0),knownCost=I.round(matching.reduce((n,r)=>n+(valued(r)?Number(r.uniformAccounting708.totalCost):0),0)),deliveredRevenue=I.round(net*Math.min(quantity,deliveredQuantity)/quantity);
   const allocation=allocations[i]||{},collected=I.round(Number(allocation.collected||0)*rate),creditApplied=I.round(Number(allocation.creditApplied||0)*rate);
   const row={invoiceId:invoice.id,lineIndex:i,number:invoice.number,studentId:invoice.studentId,studentName:invoice.studentName,policyId:item.uniform571?.policyId||product.uniformPolicyId734||itemId,itemId,quantity,deliveredQuantity,billed:net,collected,creditApplied,balance:I.round(net-collected-creditApplied),deliveredRevenue,postedCost:unvaluedQuantity?null:knownCost,margin:unvaluedQuantity?null:I.round(deliveredRevenue-knownCost),missingCostQuantity:unvaluedQuantity,currency};result.push(row);missingCostQuantity+=unvaluedQuantity;
   for(const key of Object.keys(totals))totals[key]=I.round(totals[key]+(key==='postedCost'?knownCost:row[key]));
  }
 }
 for(const delivery of deliveries)if(!matchedDeliveries.has(String(delivery.id))&&delivery.freeDelivery===true&&(!scope.studentId||same(delivery.studentId,scope.studentId))&&(!scope.classId||same(delivery.classId,scope.classId))&&(!scope.from||String(delivery.date||delivery.deliveredAt||'').slice(0,10)>=scope.from)&&(!scope.to||String(delivery.date||delivery.deliveredAt||'').slice(0,10)<=scope.to)){const known=valued(delivery),cost=known?Number(delivery.uniformAccounting708.totalCost):null,row={invoiceId:'',number:delivery.receiptNumber,studentId:delivery.studentId,studentName:delivery.studentName,itemId:delivery.itemId,policyId:products.get(String(delivery.itemId))?.uniformPolicyId734||delivery.itemId,quantity:delivery.quantity,deliveredQuantity:delivery.quantity,billed:0,collected:0,creditApplied:0,balance:0,deliveredRevenue:0,postedCost:cost,margin:known?-cost:null,missingCostQuantity:known?0:Number(delivery.quantity),currency};result.push(row);missingCostQuantity+=row.missingCostQuantity;for(const key of Object.keys(totals))totals[key]=I.round(totals[key]+row[key]);}
 for(const line of rows(db.v12,'journalLines'))if(Object.hasOwn(stages,line.uniformStage708)&&inYear(line)&&warehouses.has(String(line.warehouseId)))stages[line.uniformStage708]=I.round(stages[line.uniformStage708]+Number(line.debit||0)-Number(line.credit||0));
 if(missingCostQuantity||issues.length)totals.margin=null;
 return {yearId:String(yearId),currency,rows:result,totals,stages,missingCostQuantity,issues,warehouseIds:[...warehouses]};
}

function profitability736(db,user,scope={}){
 const I=Core(),R=dep('role-permissions292-core','SchoolRolePermissions292Core'),readDb={...db,settings:{...db.settings,inventoryManagement292:{...db.settings?.inventoryManagement292}},v12:{...db.v12}};
 if(!I.permission(readDb,user,'view')||!I.permission(readDb,user,'viewCost'))throw Error('عرض أرباح الزي متاح للمخولين بعرض التكلفة.');
 const stock=stockFinance708(db,user,scope),yearId=stock.yearId,invoiceMap=new Map(rows(db,'invoices').map(row=>[String(row.id),row])),result=stock.rows.map(row=>({...row,method:'stock',recognizedRevenue:row.deliveredRevenue,cost:row.postedCost,supplierPaid:null,supplierRemaining:null}));
 for(const row of financialRows571(db,yearId)){
  const invoice=invoiceMap.get(String(row.invoiceId)),line=invoice?.items?.[row.lineIndex],date=String(invoice?.date||invoice?.createdAt||'').slice(0,10),branch=invoice?.branchId||rows(db,'classes').find(c=>same(c.id,invoice?.classId))?.branchId||'';
  if(!invoice||line?.externalUniform||line?.externalAgreement||invoice.returnId||scope.warehouseId||!R.recordAllowed(db,user,invoice,{module:'finance',dataType:'financial'})||scope.branchId&&!same(branch,scope.branchId)||user?.branchId&&user.isFullAdmin!==true&&!same(branch,user.branchId)||scope.classId&&!same(invoice.classId,scope.classId)||scope.studentId&&!same(invoice.studentId,scope.studentId)||scope.from&&date<scope.from||scope.to&&date>scope.to)continue;
  result.push({...row,method:'tailor',itemId:row.policyId,billed:row.netBilled,recognizedRevenue:row.netBilled,cost:row.recognizedCost,supplierPaid:row.paid,supplierRemaining:row.remaining,missingCostQuantity:row.recognized?0:Number(line?.quantity||1)});
 }
 const groups=new Map(),policies=new Map();
 function add(map,key,row){const value=map.get(key)||{currency:row.currency,policyId:row.policyId||row.itemId,billed:0,collected:0,creditApplied:0,balance:0,recognizedRevenue:0,cost:0,knownProfit:0,missingCostQuantity:0,supplierPaid:0,supplierRemaining:0};for(const field of ['billed','collected','creditApplied','balance','recognizedRevenue','cost','supplierPaid','supplierRemaining','missingCostQuantity'])value[field]=I.round(value[field]+Number(row[field]||0));value.knownProfit=I.round(value.knownProfit+Number(row.margin||0));value.profit=value.missingCostQuantity?null:value.knownProfit;value.marginPercent=value.profit!=null&&value.recognizedRevenue?I.round(value.profit*100/value.recognizedRevenue):null;map.set(key,value);}
 for(const row of result){add(groups,row.currency,row);add(policies,JSON.stringify([row.currency,row.policyId||row.itemId]),row);}
 if(stock.issues.length&&groups.has(stock.currency))groups.get(stock.currency).profit=null;
 return {yearId,rows:result,groups:[...groups.values()],policies:[...policies.values()],stock,issues:stock.issues,complete:!stock.issues.length&&result.every(row=>row.cost!=null)};
}

return{invoiceLineAmounts736,profitability736,stockFinance708,production708,validateProductionPurchase708,recognizeProductionCost708,productionFinance708,grades,policyGrades583,classMatchesGrade583,plan,details,validateInput,save,archive,feeLink,financialRows571,recognizeCost571};
});
