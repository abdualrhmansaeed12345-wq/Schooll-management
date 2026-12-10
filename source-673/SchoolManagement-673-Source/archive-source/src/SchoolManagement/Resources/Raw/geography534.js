(function(w){'use strict';
const C=()=>w.SchoolGeography534,D=()=>w.db||{},U=()=>w.currentUser||{},$=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={countries:'الدول',governorates:'المحافظات والمناطق الإدارية',directorates:'المديريات والمحافظات',uzlas:'العزل والمراكز',localities534:'المدن والقرى والهجر'},rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[];
let tab='countries',query='',busy=false,pending=null,countryScope='';
const opts=(table,value,search='')=>{
 const q=C().norm(search),parent=C().parents[table];
 const entries=rows(D(),table).filter(r=>(r.active!==false||String(r.id)===String(value))&&visibleInScope(table,r));
 const visible=entries.filter(r=>!q||C().norm(String(r.name||'')+' '+(parent?rows(D(),parent[0]).find(p=>String(p.id)===String(r[parent[1]]))?.name||'':'')).includes(q)||String(r.id)===String(value));
 return '<option value="">اختر</option>'+visible.map(r=>{
  const parentName=parent?rows(D(),parent[0]).find(p=>String(p.id)===String(r[parent[1]]))?.name||'':'';
  return '<option value="'+esc(r.id)+'" '+(String(r.id)===String(value)?'selected':'')+'>'+esc(r.name+(parentName?' — '+parentName:''))+'</option>';
 }).join('');
};
function countryCodeOf(table,record){if(!record)return'';const d=D(),by=(kind,id)=>rows(d,kind).find(x=>String(x.id)===String(id));const country=table==='countries'?record:table==='governorates'?by('countries',record.countryId):table==='directorates'?by('countries',by('governorates',record.governorateId)?.countryId):table==='uzlas'?by('countries',by('governorates',by('directorates',record.directorateId)?.governorateId)?.countryId):countryCodeOf(record.parentTable,by(record.parentTable,record.parentId));return String(country?.code||'').toUpperCase();}
const visibleInScope=(table,record)=>!countryScope||countryCodeOf(table,record)===countryScope;
function label(table,r){if(table==='localities534')return rows(D(),r.parentTable).find(p=>String(p.id)===String(r.parentId))?.name||'';const p=C().parents[table];return p?rows(D(),p[0]).find(n=>String(n.id)===String(r[p[1]]))?.name||'':r.code||'';}
function show(kind){try{C().authorize(U());}catch(e){w.toast?.(e.message);return;}tab=names[kind]?kind:tab;const list=rows(D(),tab).filter(r=>visibleInScope(tab,r)).filter(r=>!query||C().norm(r.name+' '+label(tab,r)+' '+(r.code||'')).includes(C().norm(query))).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
 const scopedName=countryScope==='YE'?'اليمن':countryScope==='SA'?'السعودية':'كل الدول';
 const html='<section class="sw-card geo554-page" id="geo534"><header class="geo554-head"><div><small>البيانات الأساسية / المواقع الإدارية</small><h2>إدارة المواقع الإدارية</h2><p>سجلات الدول والمحافظات والمديريات والعزل والمراكز مع الحفاظ على الروابط القديمة.</p></div><span class="geo554-mark">⌖</span></header><section class="geo554-import"><div><h3>استيراد دولة واحدة</h3><p>اختر اليمن أو السعودية. تُضاف سجلات الدولة المحددة فقط على دفعات موثقة، ولن تتغير أسماء أو معرفات السجلات السابقة.</p></div><div class="geo554-country-buttons"><button type="button" class="sw-btn" data-geo534="catalog" data-country="YE">🇾🇪 تحميل بيانات اليمن</button><button type="button" class="sw-btn" data-geo534="catalog" data-country="SA">🇸🇦 تحميل بيانات السعودية</button></div></section><div class="geo554-toolbar"><nav class="geo554-tabs" aria-label="مستويات المواقع">'+Object.entries(names).map(([k,n])=>'<button class="sw-btn" data-geo534="tab" data-kind="'+k+'" aria-pressed="'+(tab===k)+'">'+n+'</button>').join('')+'</nav><div class="geo554-actions"><label>الدولة المعروضة <select id="geo554Country"><option value="">جميع الدول</option><option value="YE" '+(countryScope==='YE'?'selected':'')+'>اليمن</option><option value="SA" '+(countryScope==='SA'?'selected':'')+'>السعودية</option></select></label><button class="sw-btn primary" data-geo534="add">+ إضافة سجل</button><button class="sw-btn" data-geo534="import">استيراد أسماء يدويًا</button></div></div><details class="geo554-sources"><summary>المصادر وحدود التغطية</summary><p>اليمن: 22 محافظة و335 مديرية وفق بيانات كتالوج النظام؛ السعودية: 13 منطقة ومحافظات ومراكز متاحة في الكتالوج. لا يتضمن هذا الكتالوج جميع القرى والعزل. تتحقق عملية الاستيراد من الأصول والتعارضات وتحتفظ بسجل تدقيق.</p></details><label class="geo554-search">بحث سريع في '+esc(scopedName)+'<input id="geo534Search" class="sw-input" value="'+esc(query)+'" placeholder="الاسم أو الرمز أو المنطقة الأم"></label><p class="geo554-count">'+list.length+' سجل</p><div class="sw-table-wrap geo554-table" style="overflow:auto;max-height:65vh"><table class="sw-table"><thead><tr><th>الاسم</th><th>يتبع</th><th>الرمز</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>'+list.slice(0,300).map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(label(tab,r))+'</td><td dir="ltr">'+esc(r.code||'—')+'</td><td><span class="geo554-status '+(r.active===false?'off':'on')+'">'+(r.active===false?'معطل':'فعال')+'</span></td><td><button class="sw-btn" data-geo534="edit" data-id="'+esc(r.id)+'">تعديل</button></td></tr>').join('')+'</tbody></table></div>'+(list.length>300?'<p>تظهر أول 300 نتيجة؛ استخدم البحث لتصفية السجلات.</p>':'')+'</section>';
 if(w.schoolV6SetContent)w.schoolV6SetContent('الدول والعناوين',html);else if($('#content'))$('#content').innerHTML=html;
 $('#geo554Country')?.addEventListener('change',e=>{countryScope=e.target.value;query='';show(tab);});
 $('#geo534Search')?.addEventListener('input',e=>{query=e.target.value;const pos=e.target.selectionStart;show(tab);$('#geo534Search')?.focus();$('#geo534Search')?.setSelectionRange(pos,pos);});
}
function modal(title,html){document.getElementById('geo534Modal')?.remove();const box=document.createElement('dialog');box.id='geo534Modal';box.className='geo554-dialog';box.style.cssText='width:min(95vw,620px);max-height:88vh;overflow:auto;border:1px solid #ddd;border-radius:12px;padding:20px;direction:rtl';box.innerHTML='<h3>'+title+'</h3><p id="geo534Error" role="alert" style="color:#a00"></p>'+html+'<button type="button" class="sw-btn" data-geo534="close">إغلاق</button>';document.body.append(box);box.showModal();}
function definition(table=tab,key=''){C().authorize(U());tab=table;const row=rows(D(),table).find(r=>String(r.id)===String(key))||{},p=C().parents[table];modal(key?'تعديل المنطقة':'إضافة منطقة','<form id="geo534Form" class="geo554-form"><label>الاسم<input name="name" required maxlength="250" value="'+esc(row.name)+'"></label><label>الكود<input name="code" maxlength="80" value="'+esc(row.code)+'"></label>'+(p?'<label>بحث في '+names[p[0]]+'<input type="search" name="parentSearch548" autocomplete="off" placeholder="اكتب جزءًا من اسم المنطقة الأم"></label><label>يتبع '+names[p[0]]+'<select name="'+p[1]+'" required>'+opts(p[0],row[p[1]])+'</select></label>':'')+(table==='localities534'?'<label>مستوى الارتباط<select name="parentTable"><option value="uzlas">عزلة أو مركز</option><option value="directorates" '+(row.parentTable==='directorates'?'selected':'')+'>مديرية أو محافظة</option></select></label><label>بحث عن المركز أو المديرية<input type="search" name="localityParentSearch548" autocomplete="off" placeholder="اسم السجل الأب"></label><label>السجل الأب<select name="parentId" required>'+opts(row.parentTable||'uzlas',row.parentId)+'</select></label><label>نوع الموقع<select name="localityType">'+[['village','قرية'],['city','مدينة'],['settlement','هجرة'],['area','منطقة']].map(([k,v])=>'<option value="'+k+'" '+(row.localityType===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>':'')+'<label>الحالة<select name="active"><option value="1">فعال</option><option value="0" '+(row.active===false?'selected':'')+'>معطل</option></select></label><button class="sw-btn primary" type="submit">حفظ</button></form>');const f=$('#geo534Form');
 const parentSearch=f.elements.parentSearch548,parentField=p&&f.elements[p[1]];
 if(parentSearch&&parentField)parentSearch.addEventListener('input',()=>{
  const selected=parentField.value;parentField.innerHTML=opts(p[0],selected,parentSearch.value);
 });
 const localitySearch=f.elements.localityParentSearch548;
 f.elements.parentTable?.addEventListener('change',()=>{if(localitySearch)localitySearch.value='';f.elements.parentId.innerHTML=opts(f.elements.parentTable.value,'');});
 localitySearch?.addEventListener('input',()=>{
  const selected=f.elements.parentId.value;
  f.elements.parentId.innerHTML=opts(f.elements.parentTable.value,selected,localitySearch.value);
 });
 f.addEventListener('submit',e=>{e.preventDefault();const input=Object.fromEntries(new FormData(f));input.active=input.active==='1';if(key)input.id=row.id;save({action:'upsert',table,input});});}
function importing(table=tab){C().authorize(U());tab=table;const p=C().parents[table];if(table==='localities534')return definition(table);modal('استيراد '+names[table],'<form id="geo534Import" class="geo554-form">'+(p?'<label>السجل الأب<select name="parent" required>'+opts(p[0],'')+'</select></label>':'')+'<label>اسم واحد في كل سطر<textarea name="text" required style="width:100%;min-height:200px"></textarea></label><button class="sw-btn primary" type="submit">استيراد</button></form>');$('#geo534Import').addEventListener('submit',e=>{e.preventDefault();const f=e.target,input=f.elements.text.value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean).map(name=>({name,...(p?{[p[1]]:f.elements.parent.value}:{})}));save({action:'import',table,inputs:input});});}
let importingCatalog=false;
function capture(){return {db:D(),actor:U(),scope:JSON.stringify([D().settings?.schoolId,D().v12?.tenant?.schoolId,D().settings?.localWorkspace435?.schoolId,D().settings?.academicYearId,U().id,U().role])};}
function sameSession(session){return session.db===D()&&session.actor===U()&&session.scope===capture().scope;}
function assertSession(session){if(!sameSession(session))throw Error('تغير الحساب أو المدرسة أثناء الاستيراد. افتح المناطق من الجلسة الحالية.');C().authorize(U());}
async function save(input,session=capture(),batch=false){
 if(busy||importingCatalog&&!batch)return false;
 busy=true;const db=session.db,keys=[...C().TABLES,'v12'];let before,written,job,dispatched=false;
 try{
  assertSession(session);
  const stamp=JSON.stringify(input);
  if(pending&&!sameSession(pending.session))pending=null;
  if(pending&&pending.stamp!==stamp)throw Error('أعد محاولة حفظ الدفعة السابقة لتأكيدها أولًا.');
  if(!pending){const bytes=new Uint32Array(3);w.crypto.getRandomValues(bytes);pending={session,stamp,command:{id:'GEO534-'+[...bytes].map(n=>n.toString(16)).join('-'),at:new Date().toISOString(),...input}};}
  job=pending;
  before=Object.fromEntries(keys.map(k=>[k,{exists:Object.hasOwn(db,k),value:db[k]}]));
  C().apply(db,U(),pending.command);written=Object.fromEntries(keys.map(k=>[k,db[k]]));
  if(await w.saveDb('حفظ بيانات جغرافية موثقة')===false)throw Error('لم يُقبل الحفظ المحلي.');
  dispatched=true;job.awaitingConfirmation=true;
  if(w.__schoolNativeHost&&(!w.SchoolOfflineData?.committed||await w.SchoolOfflineData.committed()===false))throw Error('لم يتأكد حفظ الدفعة على الجهاز. أعد المحاولة من المناطق.');
  assertSession(session);pending=null;
  if(!batch){document.getElementById('geo534Modal')?.remove();show(tab);w.toast?.('تم حفظ التعريفات مع سجل التدقيق.');}
  return true;
 }catch(e){
  if(!dispatched&&!job?.awaitingConfirmation&&written)for(const k of keys)if(db[k]===written[k]){if(before[k].exists)db[k]=before[k].value;else delete db[k];}
  if(job&&pending===job&&!job.awaitingConfirmation)pending=null;
  if(sameSession(session)){const error=$('#geo534Error');if(error)error.textContent=e.message;else w.toast?.(e.message);}
  return false;
 }finally{busy=false;}
}
async function importCatalog537(countryCode){
 if(importingCatalog||busy)return false;
 const session=capture();importingCatalog=true;
 try{
 const catalog=w.SchoolGeographyCatalog534,source=C();if(!catalog||!source)return;
 if(!['YE','SA'].includes(countryCode))throw Error('اختر اليمن أو السعودية أولًا.');
 if(pending&&sameSession(pending.session)){const {id,at,...priorInput}=pending.command;if(!await save(priorInput,session,true))return false;}
 for(const table of source.TABLES.slice(0,4)){
  const records=catalog[table]||[];
  // Keep the original global catalog indices so server replay is byte-identical.
  const matches=records.map((item,i)=>({item,i})).filter(({item})=>String(item.key).startsWith(countryCode));
  for(let idx=0;idx<matches.length;){const start=matches[idx].i;let end=idx+1;while(end<matches.length&&matches[end].i<matches[end-1].i+50&&matches[end].i<start+50)end++;
   assertSession(session);
   const input={action:'catalogStage',catalogId:catalog.id,table,start,limit:Math.min(50,records.length-start),countryCode};
   const sameStage=e=>e.kind==='geography534'&&Object.entries(input).every(([key,value])=>e.command?.[key]===value);
   const prior=rows(session.db.v12,'operationLedger').find(sameStage);
   if(prior&&pending?.stamp!==JSON.stringify(input)){
    // Replay on isolated geography arrays to check the actual rows as well as the saved stage.
    const probe={...session.db,v12:{...session.db.v12,operationLedger:[]}};
    const result=source.apply(probe,U(),{...prior.command,id:prior.id});
    if(Object.values(result.added).every(n=>n===0)){idx=end;continue;}
   }
   const ok=await save(input,session,true);
   if(!ok){if(sameSession(session))w.toast?.('توقف استيراد '+(countryCode==='YE'?'اليمن':'السعودية')+' عند '+names[table]+'؛ يمكن إعادة المحاولة دون تكرار السجلات.');return false;}
   idx=end;
  }
 }
 assertSession(session);document.getElementById('geo534Modal')?.remove();countryScope=countryCode;show(tab);
 w.toast?.('اكتمل استيراد '+(countryCode==='YE'?'اليمن':'السعودية')+' فقط.');return true;
 }catch(error){if(sameSession(session))w.toast?.(error.message);return false;}finally{importingCatalog=false;}
}

document.addEventListener('click',e=>{const b=e.target.closest('[data-geo534]');if(!b)return;try{switch(b.dataset.geo534){case'tab':query='';show(b.dataset.kind);break;case'add':definition();break;case'edit':definition(tab,b.dataset.id);break;case'import':importing();break;case'catalog':{const code=b.dataset.country;if(!['YE','SA'].includes(code))throw Error('اختر الدولة.');modal('استيراد دولة واحدة','<p>سيُستورد فقط '+(code==='YE'?'اليمن':'السعودية')+'، دون حذف أي سجل حالي أو نقل عنوان محفوظ.</p><button class="sw-btn primary" data-geo534="confirmCatalog" data-country="'+code+'">تأكيد الاستيراد</button>');break;}case'confirmCatalog':importCatalog537(b.dataset.country);break;case'close':if(!busy)document.getElementById('geo534Modal')?.remove();break;}}catch(error){w.toast?.(error.message);}});
w.SchoolGeography534UI={show,definition,importing,importCatalog:importCatalog537};
})(window);