/* Employee photo badge; no changes to existing student or staff records. */
(function(w){'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function card(staff,schoolName){
 if(!staff||!String(staff.id??'').trim())throw Error('الموظف غير موجود.');
 const photo=String(staff.idCardPhoto||staff.photo||'');
 const safePhoto=/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)&&photo.length<=1800000;
 const image=safePhoto?'<img src="'+esc(photo)+'" alt="صورة الموظف">':'<div class="placeholder">لا توجد صورة</div>';
 const name=staff.fullName||staff.name||'موظف',number=staff.employeeNo||staff.code||staff.id;
 if(typeof w.SchoolWalletCard?.documentHtml==='function'&&w.SchoolCardDesigner554){
  const settings=w.db?.settings||{},p={...settings.schoolProfile,...w.db?.v12?.schoolProfile};
  const m={id:staff.id,title:'بطاقة '+(staff.type==='معلم'?'معلم':'موظف'),name,number:String(number),numberLabel:'الرقم الوظيفي',classLabel:'المسمى / القسم',className:staff.jobTitle||staff.position||staff.type||staff.role||'موظف',section:'',year:new Date().toISOString().slice(0,10),yearLabel:'تاريخ الإصدار',school:schoolName||'المدرسة',phone:settings.schoolPhone||p.phone||'',logo:/^data:image\/(png|jpeg|webp);base64,/.test(String(settings.schoolLogo||p.logo||''))?settings.schoolLogo||p.logo:'',photo:safePhoto?photo:''};
  return w.SchoolWalletCard.documentHtml(m,'navy');
 }
 return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بطاقة موظف</title><style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#16324a}.staff-card{width:86mm;height:54mm;box-sizing:border-box;border:1.5px solid #1b5071;border-radius:4mm;padding:4mm;display:flex;gap:3mm;align-items:center}.staff-card img,.placeholder{width:26mm;height:32mm;object-fit:cover;border-radius:2mm;border:1px solid #c6d6df}.placeholder{display:flex;align-items:center;justify-content:center;background:#e8f0f5;font-size:9pt}.staff-card h1{font-size:12pt;margin:0 0 2mm}.staff-card strong{font-size:11pt}.staff-card p{font-size:9pt;margin:2mm 0;overflow-wrap:anywhere}@media print{body{margin:0}}</style></head><body><article class="staff-card">'+image+'<section><h1>'+esc(schoolName||'المدرسة')+'</h1><strong>'+esc(name)+'</strong><p>الرقم الوظيفي: '+esc(number)+'</p><p>المسمى: '+esc(staff.jobTitle||staff.position||staff.type||staff.role||'موظف')+'</p></section></article></body></html>';
}
function print(id){
 const granted=(typeof w.schoolV6IsAdmin==='function'&&w.schoolV6IsAdmin())||(typeof w.schoolV6HasPermission==='function'&&w.schoolV6HasPermission('staffManage'));
 if(!granted)throw Error('ليست لديك صلاحية طباعة بطاقات الموظفين.');
 const records=Array.isArray(w.db?.staff)?w.db.staff:Array.isArray(w.db?.employees)?w.db.employees:[];
 const staff=records.find(x=>String(x.id)===String(id)&&x.active!==false&&!x.deletedAt);
 if(!staff)throw Error('الموظف غير موجود أو غير نشط.');
 if(typeof w.SchoolPrint?.html!=='function')throw Error('خدمة الطباعة غير متاحة.');
 return w.SchoolPrint.html(card(staff,w.db?.settings?.schoolName),'بطاقة الموظف '+String(staff.employeeNo||staff.id));
}
w.SchoolStaffCard536={card,print};w.schoolV6PrintStaffCard536=print;
if(typeof module==='object'&&module.exports)module.exports={card};
})(typeof window!=='undefined'?window:globalThis);