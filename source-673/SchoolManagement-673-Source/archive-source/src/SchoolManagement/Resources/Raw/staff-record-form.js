(function(w,d){
'use strict';
const $=id=>d.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const text=row=>String(row?.name||row?.title||row?.label||'').trim();
const rows=(data,key)=>Array.isArray(data?.[key])?data[key]:[];
const byId=(items,id)=>items.find(x=>same(x.id,id));
const byName=(items,value)=>items.find(x=>text(x)===String(value||'').trim());
const option=(items,selected='',empty='اختر')=>'<option value="">'+esc(empty)+'</option>'+items.map(x=>'<option value="'+esc(x.id)+'" '+(same(x.id,selected)?'selected':'')+'>'+esc(text(x))+'</option>').join('');
const field=(id,label,value='',type='text')=>'<div class="field"><label>'+esc(label)+'</label><input id="'+id+'" class="input '+(['number','date'].includes(type)?'ltr':'')+'" type="'+type+'" '+(type==='date'?'data-date-optional="true" ':'')+'value="'+esc(value)+'"></div>';
const select=(id,label,items,selected='',empty='اختر')=>'<div class="field"><label>'+esc(label)+'</label><select id="'+id+'" class="select">'+option(items,selected,empty)+'</select></div>';

function locationLists(data,record={}){
 const countries=rows(data,'countries').filter(x=>x.active!==false);
 const governors=rows(data,'governorates').filter(x=>x.active!==false);
 const seen=new Set(),directorates=[];
 for(const item of [...rows(data,'directorates'),...rows(data,'districts')]){if(item?.active===false)continue;const key=String(item.id);if(seen.has(key))continue;seen.add(key);directorates.push(item);}
 const retain=(list,id,label,parents={})=>{if(id!=null&&String(id)!==''&&!list.some(x=>same(x.id,id)))list.push({id,name:label||'الموقع المحفوظ',retained512:true,...parents});};
 const countryId=record.countryId,governorateId=record.governorateId||record.provinceId,directorateId=record.directorateId||record.districtId;
 retain(countries,countryId,record.country);
 retain(governors,governorateId,record.governorate,{countryId});
 retain(directorates,directorateId,record.directorate||record.district,{countryId,governorateId});
 return {countries,governors,directorates};
}
function qualifications(data,record){
 const source=Array.isArray(data?.v12?.qualifications)?data.v12.qualifications:rows(data,'qualifications');
 const result=source.filter(x=>typeof x==='string'||x?.active!==false||same(x?.id,record?.qualificationId)).map((x,index)=>typeof x==='string'?{id:'qualification-'+index,name:x}:x).filter(x=>text(x));
 const legacy=String(record?.qualification||'').trim(),linked=record?.qualificationId;
 // A profile edit must retain an inactive or temporarily missing definition.
 // Only the current selection is retained; new choices still use active rows.
 if(linked&&!result.some(x=>same(x.id,linked)))result.push({id:linked,name:legacy||'المؤهل المحفوظ',retained509:true,originalName509:legacy});
 else if(legacy&&!result.some(x=>same(x.id,linked)||text(x)===legacy))result.push({id:'__legacy__',name:legacy,legacy:true});
 return result;
}
function locationState(data,record){
 const lists=locationLists(data,record);
 let countryId=record?.countryId||byName(lists.countries,record?.country)?.id||'';
 let governorateId=record?.governorateId||record?.provinceId||byName(lists.governors,record?.governorate)?.id||'';
 let directorateId=record?.directorateId||record?.districtId||byName(lists.directorates,record?.directorate||record?.district)?.id||'';
 const governor=byId(lists.governors,governorateId),directorate=byId(lists.directorates,directorateId);
 if(!countryId&&governor?.countryId)countryId=governor.countryId;
 if(!governorateId&&(directorate?.governorateId||directorate?.provinceId))governorateId=directorate.governorateId||directorate.provinceId;
 if(!countryId&&directorate?.countryId)countryId=directorate.countryId;
 return {...lists,countryId,governorateId,directorateId};
}
function activeLocationOptions(){
 const data=w.db||{},lists=locationLists(data),countryId=$('staffCountry')?.value||'',governorateId=$('staffGovernorate')?.value||'',governors=lists.governors.filter(x=>!countryId||same(x.countryId||x.parentCountryId,countryId)),directorates=lists.directorates.filter(x=>!governorateId||same(x.governorateId||x.provinceId||x.parentId,governorateId));
 return {...lists,governors,directorates};
}
function refreshLocations(changed=''){
 const country=$('staffCountry'),governorate=$('staffGovernorate'),directorate=$('staffDirectorate');if(!country||!governorate||!directorate)return;
 const data=w.db||{},lists=locationLists(data,editRecords512.get($('staffName'))||{}),countryId=country.value,governors=lists.governors.filter(x=>!countryId||same(x.countryId||x.parentCountryId,countryId));
 const beforeGovernorate=governorate.value;governorate.innerHTML=option(governors,'','اختر المحافظة');if(governors.some(x=>same(x.id,beforeGovernorate))&&changed!=='country')governorate.value=beforeGovernorate;
 const governorateId=governorate.value,directorates=lists.directorates.filter(x=>!governorateId||same(x.governorateId||x.provinceId||x.parentId,governorateId));
 const beforeDirectorate=directorate.value;directorate.innerHTML=option(directorates,'','اختر المديرية');if(directorates.some(x=>same(x.id,beforeDirectorate))&&changed!=='country'&&changed!=='governorate')directorate.value=beforeDirectorate;
}
function nextId(list){return w.SchoolRecordIds302.next(list);}
function assertStaffRight319(data,id){
 const actor=w.currentUser,record=rows(data,'staff').find(row=>same(row.id,id)),action=record?'edit':'add';
 if(!actor||actor.active===false||actor.deletedAt||!w.SchoolErpCore?.can?.(data,actor,'staff',action,{record}))throw Error('ليست لديك صلاحية إضافة أو تعديل هذا الموظف، أو أن السجل خارج نطاق حسابك.');
 return true;
}
function validateEmployeeNumber319(data,number,id){
 const key=String(number||'').normalize('NFKC').trim().toLocaleLowerCase('en');
 if(key&&rows(data,'staff').some(row=>!same(row.id,id)&&String(row.employeeNo||row.code||'').normalize('NFKC').trim().toLocaleLowerCase('en')===key))throw Error('رقم الموظف مستخدم مسبقًا، بما في ذلك السجلات المؤرشفة. اختر رقمًا فريدًا.');
 return true;
}
const editRecords512=new WeakMap(),editValues512=new WeakMap(),photoEditors548=new WeakMap();
function photoField548(key,label){
 return '<div class="field"><label>'+esc(label)+'</label><div class="sp-photo-editor" data-staff-photo548="'+key+'"><div class="sp-photo-preview" style="min-height:70px"></div><div class="sp-photo-actions"><label class="sp-photo-button">اختيار صورة<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button type="button" class="sp-photo-remove" hidden>إزالة الصورة</button><p class="sp-photo-error" role="alert"></p></div></div></div>';
}
function bindPhotos548(nameInput,record,db,actor){
 const items={};
 for(const [key,label] of [['photo','صورة الموظف'],['idCardPhoto','صورة بطاقة المعلم']]){
  const host=d.querySelector('[data-staff-photo548="'+key+'"]');
  if(!host)continue;
  if(typeof w.SchoolStudentPhotoEditor?.bind!=='function'){
   host.querySelector('.sp-photo-error').textContent='خدمة تجهيز الصور غير متاحة؛ أعد فتح التطبيق.';
   continue;
  }
  const epoch=w.__workspaceEpoch;
  items[key]=w.SchoolStudentPhotoEditor.bind({
   input:host.querySelector('input[type="file"]'),preview:host.querySelector('.sp-photo-preview'),
   remove:host.querySelector('.sp-photo-remove'),error:host.querySelector('.sp-photo-error'),
   initial:String(record[key]||''),alt:label,maxFileBytes:256*1024,maxDimension:720,
   current:()=>host.isConnected&&$('staffName')===nameInput&&w.db===db&&w.currentUser===actor&&w.__workspaceEpoch===epoch
  });
 }
 photoEditors548.set(nameInput,items);
}
function open(id){
 try{assertStaffRight319(w.db||{},id);}catch(error){w.toast?.(error.message);return false;}
 const data=w.db||{},staff=rows(data,'staff');if(!Array.isArray(data.staff))data.staff=staff;
 const record=staff.find(x=>same(x.id,id))||{},locations=locationState(data,record),quals=qualifications(data,record),selectedQualification=record.qualificationId||quals.find(x=>text(x)===String(record.qualification||''))?.id||'',types=['معلم','إداري','محاسب','سائق','عامل'];
 const governors=locations.governors.filter(x=>!locations.countryId||same(x.countryId||x.parentCountryId,locations.countryId));
 const directorates=locations.directorates.filter(x=>!locations.governorateId||same(x.governorateId||x.provinceId||x.parentId,locations.governorateId));
 if(record.type&&!types.includes(record.type))types.unshift(record.type);
 const storedGender=String(record.gender||record.sex||''),genderOptions=storedGender&&!['ذكر','أنثى'].includes(storedGender)?[storedGender,'ذكر','أنثى']:['ذكر','أنثى'];
 const normalizedGender=storedGender||'ذكر';
 const html='<div class="form-grid" id="staffRecordForm">'+field('staffName','الاسم الكامل *',record.fullName||record.name||'')+field('staffNumber','رقم الموظف',record.employeeNo||record.code||'')+'<div class="field"><label>النوع</label><select id="staffType" class="select">'+types.map(value=>'<option value="'+esc(value)+'" '+(value===(record.type||'معلم')?'selected':'')+'>'+esc(value)+'</option>').join('')+'</select></div>'+'<div class="field"><label>الجنس *</label><select id="staffGender" class="select">'+genderOptions.map(value=>'<option value="'+esc(value)+'" '+(value===normalizedGender?'selected':'')+'>'+esc(value)+'</option>').join('')+'</select></div>'+field('staffSpecialty','الوظيفة / التخصص',record.specialty||record.specialization||record.jobTitle||'')+select('staffQualification','المؤهل الدراسي',quals,selectedQualification,'اختر المؤهل المعرّف')+select('staffCountry','الدولة',locations.countries,locations.countryId,'اختر الدولة')+select('staffGovernorate','المحافظة',governors,locations.governorateId,'اختر المحافظة')+select('staffDirectorate','المديرية',directorates,locations.directorateId,'اختر المديرية')+field('staffPhone','الهاتف',record.phone||record.mobile||'')+field('staffSalary','الراتب',record.salary||'','number')+field('staffHireDate','تاريخ التعيين',record.hireDate||record.joinDate||'','date')+'<label class="field"><span>السجل نشط</span><input id="staffActive" type="checkbox" '+(record.active!==false?'checked':'')+' style="width:22px;height:22px"></label>'+photoField548('photo','الصورة الشخصية للموظف')+photoField548('idCardPhoto','صورة بطاقة المعلم (اختياري)')+'</div><p class="sw-muted">الدولة والمحافظة والمديرية مرتبطة بقوائم المواقع الإدارية. أضف المؤهلات أو المواقع من الإعدادات عند الحاجة.</p><p id="staffRecordError" class="sw-error" role="alert"></p><div class="toolbar"><button id="staffRecordSave" class="btn primary" type="button">حفظ</button><button id="staffCustomize554" class="btn outline" type="button">تصميم بطاقة الموظف</button><button id="staffPrintCard548" class="btn outline" type="button" '+(record.id?'':'disabled')+'>طباعة بطاقة الموظف / المعلم</button><button class="btn outline" type="button" onclick="closeModal()">إلغاء</button></div>';
 w.showModal?.(id?'تعديل بيانات الموظف':'إضافة موظف',html,()=>{const nameInput=$('staffName');if(nameInput){editRecords512.set(nameInput,record);editValues512.set(nameInput,Object.fromEntries(['Type','Gender','Salary','HireDate','Country','Governorate','Directorate'].map(key=>[key,$('staff'+key)?.value||''])));bindPhotos548(nameInput,record,data,w.currentUser);}const country=$('staffCountry'),governorate=$('staffGovernorate');country?.addEventListener('change',()=>refreshLocations('country'));governorate?.addEventListener('change',()=>refreshLocations('governorate'));$('staffRecordSave')?.addEventListener('click',()=>save(id));
 $('staffCustomize554')?.addEventListener('click',()=>w.SchoolCardDesigner554?.open('staff'));
 $('staffPrintCard548')?.addEventListener('click',()=>{
  try{
   if(!same(w.db?.staff?.find(x=>same(x.id,id))?.id,id))throw Error('احفظ ملف الموظف قبل طباعة البطاقة.');
   if(typeof w.SchoolStaffCard536?.print!=='function')throw Error('خدمة طباعة البطاقات غير متاحة.');
   w.SchoolStaffCard536.print(id);
  }catch(error){const target=$('staffRecordError');if(target)target.textContent=error.message;else w.toast?.(error.message);}
 });});
}
let saving509=false;
const draftRecords509=new WeakMap();
async function save(id){
 if(saving509)return false;
 const error=$('staffRecordError'),button=$('staffRecordSave'),nameInput=$('staffName'),data=w.db||{},actor=w.currentUser;
 let undo=null,accepted=false;saving509=true;if(button)button.disabled=true;if(error)error.textContent='';
 const sameForm=()=>w.db===data&&w.currentUser===actor&&$('staffName')===nameInput;
 try{
  assertStaffRight319(data,id);
  if(typeof w.saveDb!=='function'||w.__schoolNativeHost===true&&typeof w.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير متاحة؛ أعد فتح التطبيق دون مسح البيانات.');
  const list=rows(data,'staff');if(!Array.isArray(data.staff))data.staff=list;const draft=draftRecords509.get(nameInput),ownedDraft=!id&&draft?.data===data&&draft.actor===actor&&list.includes(draft.record)?draft.record:null,existing=list.find(x=>same(x.id,id))||ownedDraft,name=nameInput.value.trim();if(!name)throw Error('اكتب الاسم الكامل للموظف.');validateEmployeeNumber319(data,$('staffNumber').value,existing?.id??id);
  const locations=locationLists(data,existing||{}),country=byId(locations.countries,$('staffCountry').value),governorate=byId(locations.governors,$('staffGovernorate').value),directorate=byId(locations.directorates,$('staffDirectorate').value),allQualifications=qualifications(data,existing||{}),qualification=byId(allQualifications,$('staffQualification').value),specialty=$('staffSpecialty').value.trim(),salaryValue=$('staffSalary').value.trim(),salary=salaryValue===''?0:Number(salaryValue),hireDate=$('staffHireDate').value,type=$('staffType').value,gender=$('staffGender').value;
  const opened=editValues512.get(nameInput),untouched=key=>!!existing&&!!opened&&opened[key]===($('staff'+key)?.value||'');
  if($('staffSalary').validity?.badInput||!untouched('Salary')&&(!Number.isFinite(salary)||salary<0))throw Error('الراتب يجب أن يكون رقمًا صالحًا يساوي صفرًا أو أكبر.');
  if(!['معلم','إداري','محاسب','سائق','عامل'].includes(type)&&type!==existing?.type)throw Error('اختر نوع الموظف الصحيح.');
  if(gender!==String(existing?.gender||existing?.sex||'')&&!/female|girl|أنث|انث|بنت|بنات|male|boy|ذكر|ولد|بنين|بنون|^f$|^m$/i.test(gender))throw Error('اختر جنس الموظف الصحيح.');
  if($('staffHireDate').validity?.badInput)throw Error('تاريخ التعيين غير صالح.');
  if(!untouched('HireDate')&&hireDate&&hireDate!==String(existing?.hireDate||existing?.joinDate||'')){const stamp=/^\d{4}-\d{2}-\d{2}$/.test(hireDate)?new Date(hireDate+'T00:00:00Z'):null;if(!stamp||!Number.isFinite(stamp.getTime())||stamp.toISOString().slice(0,10)!==hireDate)throw Error('تاريخ التعيين غير صالح.');}
  for(const [id,row,label]of [[$('staffCountry').value,country,'الدولة'],[$('staffGovernorate').value,governorate,'المحافظة'],[$('staffDirectorate').value,directorate,'المديرية'],[$('staffQualification').value,qualification,'المؤهل']])if(id&&!row)throw Error('اختر '+label+' من القائمة المعرّفة.');
  if(country&&governorate?.countryId&&!same(governorate.countryId,country.id)&&(!same(existing?.countryId,country.id)||!same(existing?.governorateId||existing?.provinceId,governorate.id)))throw Error('المحافظة لا تتبع الدولة المختارة.');
  if(governorate&&(directorate?.governorateId||directorate?.provinceId)&&!same(directorate.governorateId||directorate.provinceId,governorate.id)&&(!same(existing?.governorateId||existing?.provinceId,governorate.id)||!same(existing?.directorateId||existing?.districtId,directorate.id)))throw Error('المديرية لا تتبع المحافظة المختارة.');
  const record=existing||{id:nextId(list),createdAt:new Date().toISOString()};
  const patch={name,fullName:name,employeeNo:$('staffNumber').value.trim(),code:$('staffNumber').value.trim()||record.code||'',type,gender,sex:gender,specialty,specialization:specialty,phone:$('staffPhone').value.trim(),salary,hireDate,active:$('staffActive').checked,countryId:country?.id||'',country:country?text(country):'',governorateId:governorate?.id||'',governorate:governorate?text(governorate):'',directorateId:directorate?.id||'',directorate:directorate?text(directorate):'',districtId:directorate?.id||'',district:directorate?text(directorate):'',qualificationId:qualification?.legacy?'':qualification?.id||'',qualification:qualification?.retained509?qualification.originalName509:qualification?text(qualification):String(record.qualification||''),updatedAt:new Date().toISOString()};
  // Retained references remain byte-for-byte unchanged on an unrelated edit.
  if(existing){
   for(const [control,original,keys]of [['Country',existing.countryId,['countryId','country']],['Governorate',existing.governorateId||existing.provinceId,['governorateId','provinceId','governorate']],['Directorate',existing.directorateId||existing.districtId,['directorateId','districtId','directorate','district']]])if(untouched(control)||String($('staff'+control).value||'')===String(original||''))for(const key of keys)delete patch[key];
   if(untouched('Gender')||gender===String(existing.gender||existing.sex||'')){delete patch.gender;delete patch.sex;}
   if(untouched('Type'))delete patch.type;
   if(untouched('Salary'))delete patch.salary;
   if(untouched('HireDate')||hireDate===String(existing.hireDate||existing.joinDate||''))delete patch.hireDate;
  }
  // Keep older distinct job titles on an unrelated edit, while an intentional
  // change to the combined job/specialty field updates every supported alias.
  if(!existing||!existing.jobTitle||specialty!==String(existing.specialty||existing.specialization||existing.jobTitle||'').trim())patch.jobTitle=specialty;
  const editors=photoEditors548.get(nameInput);
 for(const key of ['photo','idCardPhoto']){
  if(!editors?.[key])continue; // Existing staff edits still work if the optional image editor has not loaded.
  const selected=editors[key].read();
  if(selected!==undefined)patch[key]=selected;
 }
 const prior=Object.fromEntries(Object.keys(patch).map(key=>[key,{present:Object.hasOwn(record,key),value:record[key]}]));
  Object.assign(record,patch);if(!existing){list.push(record);draftRecords509.set(nameInput,{data,actor,record});}
  undo=()=>{
   if(data.staff!==list||!list.includes(record))return;
   // Save wrappers may already have made a roster/account link to a new row.
   // Retain that draft and reuse its ID on retry instead of creating an orphan.
   if(!existing)return;
   for(const [key,value]of Object.entries(patch))if(Object.is(record[key],value)){if(prior[key].present)record[key]=prior[key].value;else delete record[key];}
  };
  if(await w.saveDb((existing?'تعديل':'إضافة')+' بيانات الموظف '+name)===false)throw Error('تعذر بدء حفظ بيانات الموظف على الجهاز.');
  accepted=true;if(w.__schoolNativeHost===true)await w.SchoolOfflineData.committed();
  draftRecords509.delete(nameInput);
  if(sameForm()){w.closeModal?.();w.toast?.('بيانات الموظف محفوظة على هذا الجهاز؛ تُرسل التعديلات عند المزامنة.');if($('swRoster')&&w.SchoolWorkspace?.open)w.SchoolWorkspace.open('staff');else w.genericPage?.('staff');}
  return true;
 }catch(cause){
  // An accepted native write may already be on disk even if its ACK is late.
  // Retain that edit for retry; roll back only a rejected, still-owned change.
  if(!accepted)undo?.();
  if(sameForm()){const message=(accepted?'لم يتأكد حفظ بيانات الموظف على الجهاز. أعد الحفظ: ':'تعذر الحفظ: ')+(cause?.message||'سبب غير معروف.');if(error)error.textContent=message;else w.toast?.(message);}
  return false;
 }finally{saving509=false;if(button&&$('staffRecordSave')===button)button.disabled=false;}
}
const legacyOpen=w.openEntity;
w.openEntity=function(key,id){if(key==='staff')return open(id);return typeof legacyOpen==='function'?legacyOpen.apply(this,arguments):undefined;};
w.SchoolStaffRecord={open,save,refreshLocations,validateEmployeeNumber319,assertStaffRight319};
})(window,document);