(function(w,d){
  'use strict';
  const state={active:false,classId:'',studentId:''};
  const db=()=>w.db||{}, rows=k=>Array.isArray(db()[k])?db()[k]:[], same=(a,b)=>a!=null&&b!=null&&String(a)===String(b), active=x=>!!x&&!x.deletedAt&&x.active!==false&&x.cancelled!==true;
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const name=(key,id)=>{const x=rows(key).find(r=>same(r.id,id));return x?.name||x?.fullName||x?.title||String(id||'—');};
  const gender=x=>{const v=String(x?.gender??x?.sex??'').toLowerCase();return /female|woman|أنثى|انثى|بنت|f/.test(v)?'أنثى':/male|man|ذكر|ولد|m/.test(v)?'ذكر':'';};
  const yearId=()=>db().settings?.academicYearId||rows('years').find(active)?.id||'';
  const studentClass=s=>s?.classId||s?.classroomId||s?.gradeId||rows('enrollments').find(e=>active(e)&&same(e.studentId,s?.id)&&same(e.yearId,yearId()))?.classId||'';
  const students=()=>rows('students').filter(active).filter(s=>!state.classId||same(studentClass(s),state.classId));
  const number=v=>Number.isFinite(Number(v))?Number(v):0;
  const totalInvoice=i=>number(i?.total??i?.amount??(i?.items||[]).reduce((n,x)=>n+number(x.quantity||1)*number(x.unitPrice||x.amount),0));
  const transport=x=>!!(x?.isTransport||/نقل|مواصل|باص|حافل/.test(String(x?.name||'')));
  const phone=x=>String(x?.phone||x?.mobile||x?.mobileNumber||x?.whatsapp||'').replace(/[^\d]/g,'').replace(/^00/,'');
  const yearName=()=>name('years',yearId())||db().settings?.academicYearName||'السنة الدراسية';
  function chosen(){return rows('students').find(s=>active(s)&&same(s.id,state.studentId)&&(!state.classId||same(studentClass(s),state.classId)));}
  function model(s){
    if(!s)return null;
    const cid=studentClass(s), cls=rows('classes').find(c=>same(c.id,cid)), grades=rows('grades').filter(g=>same(g.studentId,s.id)&&(!g.yearId||same(g.yearId,yearId()))), attendance=rows('attendance').filter(a=>same(a.studentId,s.id)&&(!a.yearId||same(a.yearId,yearId()))), invoices=rows('invoices').filter(i=>active(i)&&same(i.studentId,s.id)&&(!i.yearId||same(i.yearId,yearId()))), assignment=rows('transportAssignments').find(a=>active(a)&&same(a.studentId,s.id)), line=invoices.flatMap(i=>i.items||[]).find(transport), routeId=line?.routeId||assignment?.routeId,busId=line?.busId||assignment?.busId, guardian=rows('guardians').find(g=>same(g.id,s.guardianId||s.parentId));
    const scores=grades.map(g=>number(g.total??g.score??g.mark)).filter(v=>v>0), avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length*100)/100:null, present=attendance.filter(a=>['حاضر','متأخر'].includes(a.status)).length, absent=attendance.filter(a=>['غائب','بعذر','غائب بعذر'].includes(a.status)).length, billed=invoices.reduce((n,i)=>n+totalInvoice(i),0), paid=invoices.reduce((n,i)=>n+number(i.paid),0);
    return {s,cls,guardian,bus:name('buses',busId),route:name('routes',routeId),avg,present,absent,billed,paid,remaining:Math.max(0,billed-paid)};
  }
  function paper(m){
    const s=m?.s||{};
    return '<article class="v31-certificate-paper" dir="rtl"><header><small>'+esc(db().settings?.schoolName||db().settings?.schoolProfile?.name||'المدرسة')+'</small><h2>شهادة تقرير طالب</h2><p>'+esc(yearName())+' · تاريخ الإصدار: '+esc(new Date().toISOString().slice(0,10))+'</p></header><section class="v31-cert-identity"><div><b>الطالب</b><span>'+esc(s.name||s.fullName||'—')+'</span></div><div><b>الفصل</b><span>'+esc(m.cls?.name||'—')+'</span></div><div><b>الجنس</b><span>'+esc(gender(s)||'—')+'</span></div><div><b>ولي الأمر</b><span>'+esc(m.guardian?.name||m.guardian?.fullName||s.guardianName||'—')+'</span></div></section><section class="v31-cert-summary"><div><small>متوسط الدرجات</small><strong>'+esc(m.avg==null?'—':m.avg)+'</strong></div><div><small>حضور</small><strong>'+m.present+'</strong></div><div><small>غياب</small><strong>'+m.absent+'</strong></div><div><small>إجمالي الرسوم</small><strong>'+m.billed+'</strong></div><div><small>المتبقي</small><strong>'+m.remaining+'</strong></div></section><section class="v31-cert-transport"><h3>المواصلات</h3><p>الحافلة: <b>'+esc(m.bus)+'</b> · المسار: <b>'+esc(m.route)+'</b></p></section><footer><span>إدارة المدرسة</span><span>توقيع ولي الأمر</span></footer></article>';
  }
  function options(){
    const cls=rows('classes').filter(active), ss=students();
    return '<label>الفصل<select data-v31-cert-field="classId"><option value="">اختر الفصل أولاً</option>'+cls.map(c=>'<option value="'+esc(c.id)+'" '+(same(c.id,state.classId)?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label><label>الطالب<select data-v31-cert-field="studentId" '+(!state.classId?'disabled':'')+'><option value="">'+(state.classId?'اختر الطالب':'اختر الفصل أولاً')+'</option>'+ss.map(s=>'<option value="'+esc(s.id)+'" '+(same(s.id,state.studentId)?'selected':'')+'>'+esc(s.name||s.fullName)+'</option>').join('')+'</select></label>';
  }
  function panel(){
    const m=model(chosen());
    return '<section class="v31-cert-panel"><div class="v31-cert-filters">'+options()+'</div><div class="v31-cert-actions"><button type="button" data-v31-cert-action="view">عرض الشهادة</button><button type="button" data-v31-cert-action="print">طباعة / PDF</button><button type="button" data-v31-cert-action="student">إرسال للطالب</button><button type="button" data-v31-cert-action="guardian">إرسال لولي الأمر</button></div><p class="v31-cert-hint">اختر الفصل أولاً ثم الطالب. يمكنك عرض الشهادة وطباعتها أو إرسالها للطالب وولي أمره.</p><div data-v31-cert-paper>'+ (m?paper(m):'<p class="v31-cert-empty">اختر الفصل والطالب لعرض الشهادة.</p>')+'</div></section>';
  }
  function patch(){
    const root=d.querySelector('.v1393t-reports-v28'), nav=root?.querySelector('.v1393t-report-tabs');if(!root||!nav)return;
    let tab=nav.querySelector('[data-v31-report-cert]');
    if(!tab){tab=d.createElement('button');tab.type='button';tab.dataset.v31ReportCert='1';tab.textContent='الشهادات';nav.appendChild(tab);}
    tab.classList.toggle('active',state.active);
    if(!state.active){root.querySelector('.v31-cert-panel')?.remove();root.querySelector('.v1393t-report-filters')?.removeAttribute('hidden');root.querySelectorAll('.v1393t-report-card').forEach(x=>x.removeAttribute('hidden'));return;}
    root.querySelector('.v1393t-report-filters')?.setAttribute('hidden','');root.querySelectorAll('.v1393t-report-card').forEach(x=>x.setAttribute('hidden',''));
    let box=root.querySelector('.v31-cert-panel');if(!box){box=d.createElement('div');box.innerHTML=panel();root.appendChild(box.firstElementChild);}
  }
  function print(){const m=model(chosen());if(!m)return w.toast?.('اختر الفصل والطالب أولاً.');const html='<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>شهادة '+esc(m.s.name||m.s.fullName)+'</title><style>body{font-family:Arial;padding:24px;color:#132f49}.v31-certificate-paper{max-width:760px;margin:auto;border:2px solid #1f6388;border-radius:18px;padding:28px}.v31-cert-identity,.v31-cert-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:20px 0}.v31-cert-identity div,.v31-cert-summary div{padding:12px;border:1px solid #c8d8e3;border-radius:10px}.v31-cert-identity b,.v31-cert-identity span{display:block}.v31-cert-summary strong{display:block;font-size:20px;margin-top:6px}.v31-cert-transport{border-top:1px solid #c8d8e3;padding-top:10px}footer{display:flex;justify-content:space-between;margin-top:50px}</style></head><body>'+paper(m)+'</body></html>';if(w.SchoolPrint?.html)return w.SchoolPrint.html(html,'شهادة-'+(m.s.name||m.s.fullName));const popup=w.open?.('','_blank');if(popup){popup.document.write(html);popup.document.close();popup.focus();popup.print();}else w.print?.();}
  function send(kind){const m=model(chosen());if(!m)return w.toast?.('اختر الفصل والطالب أولاً.');const recipient=kind==='guardian'?m.guardian:m.s, p=phone(recipient);if(!p)return w.toast?.(kind==='guardian'?'لا يوجد رقم جوال لولي الأمر.':'لا يوجد رقم جوال للطالب.');const text='شهادة تقرير الطالب '+(m.s.name||m.s.fullName||'')+'\nالفصل: '+(m.cls?.name||'—')+'\nمتوسط الدرجات: '+(m.avg??'—')+'\nالحافلة: '+m.bus+' · المسار: '+m.route+'\nالمتبقي من الرسوم: '+m.remaining;const url='https://wa.me/'+p+'?text='+encodeURIComponent(text);w.open?.(url,'_blank');}
  d.addEventListener('click',e=>{const tab=e.target.closest('[data-v31-report-cert]');if(tab){e.preventDefault();state.active=true;patch();return;}if(e.target.closest('[data-v28-report-type]')){state.active=false;setTimeout(patch,0);return;}const b=e.target.closest('[data-v31-cert-action]');if(!b)return;try{if(b.dataset.v31CertAction==='print')print();else if(b.dataset.v31CertAction==='student')send('student');else if(b.dataset.v31CertAction==='guardian')send('guardian');else patch();}catch(x){w.toast?.(x.message||String(x));}});
  d.addEventListener('change',e=>{const f=e.target.closest('[data-v31-cert-field]');if(!f)return;state[f.dataset.v31CertField]=f.value;if(f.dataset.v31CertField==='classId')state.studentId='';const box=d.querySelector('.v31-cert-panel');if(box)box.outerHTML=panel();else patch();});
  const observer=new MutationObserver(()=>{if(!w.__v31ReportPatching){w.__v31ReportPatching=true;try{patch();}finally{w.__v31ReportPatching=false;}}});observer.observe(d.getElementById('content')||d.body,{childList:true});
  w.SchoolReportsCertificatesV31={patch,print};
})(window,document);
