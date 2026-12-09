(function(w,d){
  'use strict';
  const C=()=>w.SchoolErpCore, db=()=>w.db||{}, same=(a,b)=>a!=null&&b!=null&&String(a)===String(b), list=k=>Array.isArray(db()[k])?db()[k]:[], active=x=>!!x&&!x.deletedAt&&x.active!==false&&x.cancelled!==true;
  const today=()=>{const x=new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
  const transportLine=x=>C()?.transportLike?C().transportLike(x):!!(x?.isTransport||/نقل|مواصل|باص|حافل/.test(String(x?.name||'')));
  function invoiceFor(a){
    if(a.externalTransport===true)return null;
    const year=a.yearId||db().settings?.academicYearId;
    const linked=list('invoices').find(i=>active(i)&&same(i.id,a.invoiceId)&&same(i.studentId,a.studentId)&&(!i.yearId||same(i.yearId,year))&&(i.items||[]).some(transportLine));if(linked)return linked;
    return list('invoices').filter(i=>active(i)&&same(i.studentId,a.studentId)&&(!i.yearId||same(i.yearId,year))).find(i=>(i.items||[]).some(x=>transportLine(x)&&same(x.busId,a.busId)&&same(x.routeId,a.routeId)))||null;
  }
  function invoicePaymentState330(i){if(!i)return {status:'notInvoiced',label:'لم تصدر فاتورة النقل',remaining:null};const remaining=w.SchoolFinanceCore?.remaining?.(i)??Math.max(0,Number(i.total||0)-Number(i.paid||0));return {invoiceId:i.id,remaining,status:remaining<=.001?'paid':Number(i.paid||0)>0?'partial':'due',label:remaining<=.001?'مدفوع بالكامل':Number(i.paid||0)>0?'مسدد جزئيًا · رصيد الفاتورة '+remaining:'رصيد الفاتورة '+remaining};}
  const externalPaymentState=()=>({status:'external',label:'اتفاق مباشر مع الناقل',remaining:null});
  function paymentState(a){return a.externalTransport===true?externalPaymentState():invoicePaymentState330(invoiceFor(a));}
  function paymentStates(assignments){const byId=new Map(),byScope=new Map(),result=new Map(),key=(student,bus,route)=>JSON.stringify([String(student),String(bus),String(route)]);for(const i of list('invoices').filter(active)){if(!(i.items||[]).some(transportLine))continue;byId.set(String(i.id),i);for(const line of i.items||[])if(transportLine(line)){const k=key(i.studentId,line.busId,line.routeId);if(!byScope.has(k))byScope.set(k,[]);byScope.get(k).push(i);}}for(const a of assignments){const year=a.yearId||db().settings?.academicYearId,allowed=i=>i&&same(i.studentId,a.studentId)&&(!i.yearId||same(i.yearId,year)),linked=byId.get(String(a.invoiceId)),invoice=allowed(linked)?linked:(byScope.get(key(a.studentId,a.busId,a.routeId))||[]).find(allowed);result.set(String(a.id),a.externalTransport===true?externalPaymentState():invoicePaymentState330(invoice));}return result;}
  function ensureTransportInvoice(a){
    if(a.externalTransport===true)return null;
    const core=C(), route=list('routes').find(x=>active(x)&&same(x.id,a.routeId)), fee=Number(a.fee??route?.fee??route?.amount??route?.monthlyFee??route?.price??0);
    if(!core||fee<=0||!a.studentId||!a.busId||!a.routeId)return null;
    const existing=invoiceFor(a);
    if(existing){
      if(!same(a.invoiceId,existing.id)){a.invoiceId=existing.id;a.updatedAt=new Date().toISOString();}
      return existing;
    }
    const d0=db(),student=core.find(d0,'students',a.studentId),classId=core.studentClass(d0,a.studentId),year=d0.settings?.academicYearId;
    if(!student||!classId)return null;
    const id='TRN-'+String(year||'Y')+'-'+String(a.studentId)+'-'+Date.now(), request={id,number:id,date:today(),dueDate:today(),classId,studentId:a.studentId,term:a.term||'الفصل الأول',discount:0,items:[{type:'fee',name:'رسوم النقل',definitionName:'رسوم النقل',isTransport:true,busId:a.busId,routeId:a.routeId,quantity:1,unitPrice:fee,term:a.term||'الفصل الأول'}]};
    try{
      const invoice=core.invoice(d0,w.currentUser||{id:'system',role:'admin'},request);a.invoiceId=invoice.id;a.fee=fee;a.updatedAt=new Date().toISOString();
      return invoice;
    }catch(error){w.toast?.('تم حفظ التخصيص، وتعذر إنشاء فاتورة النقل: '+(error.message||error));return null;}
  }
  function patch(){
    if(typeof w.saveTransportAssign!=='function'||w.saveTransportAssign.__transportBilling)return;
    const wrapped=function(id){
      try{
        const sid=d.getElementById('taStudent')?.value?.trim(),busId=d.getElementById('taBus')?.value?.trim(),routeId=d.getElementById('taRoute')?.value?.trim(),fee=Number(d.getElementById('taFee')?.value||0),old=list('transportAssignments').find(x=>same(x.id,id)),bus=list('buses').find(x=>active(x)&&same(x.id,busId)),route=list('routes').find(x=>active(x)&&same(x.id,routeId));
        if(!sid||!busId||!routeId){w.toast?.('حدد الطالب والحافلة والمسار');return false;}
        const capacity=w.SchoolTransportManagement292Core?.capacity?.(db(),{routeId,busId,yearId:db().settings?.academicYearId,excludeStudentId:sid});if(capacity?.full&&d.getElementById('taActive')?.checked!==false)throw Error('الحافلة أو المسار مكتمل السعة. اختر حافلة أخرى.');
        if(w.SchoolErpCore?.requireRight)w.SchoolErpCore.requireRight(db(),w.currentUser||{},'transport',id?'edit':'add');
        const record=old||{id:typeof w.nextId==='function'?w.nextId(list('transportAssignments')):Date.now()};Object.assign(record,{studentId:sid,busId,routeId,fee:fee||Number(route?.fee??route?.amount??route?.monthlyFee??route?.price??0),paid:!!d.getElementById('taPaid')?.checked,active:d.getElementById('taActive')?.checked!==false,status:d.getElementById('taActive')?.checked===false?'inactive':'active',yearId:db().settings?.academicYearId,driverId:bus?.driverId||'',updatedAt:new Date().toISOString()});if(!old)list('transportAssignments').push(record);ensureTransportInvoice(record);w.saveDb?.('تخصيص مواصلات وربط رسوم الطالب');w.closeModal?.();w.showTransport?.();return record;
      }catch(error){w.toast?.(error.message||String(error));return false;}
    };
    wrapped.__transportBilling=true;w.saveTransportAssign=wrapped;
  }
  w.SchoolTransportBilling={ensureTransportInvoice,invoiceFor,paymentState,paymentStates};
  if(w.saveTransportAssign)patch();else setTimeout(patch,80);
  [300,1200,3000].forEach(ms=>setTimeout(patch,ms));
})(window,document);
