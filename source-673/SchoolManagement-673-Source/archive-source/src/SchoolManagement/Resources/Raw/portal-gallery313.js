/* Use the native gallery without replacing the form or retaining files in SQLite. */
(function(w,d){'use strict';let pending=null,selection313=0;
 const kinds=['birthCertificate','guardianId','studentId','studentPhoto','other'];
 const context=()=>[w.db?.settings?.schoolCode,w.currentUser?.id,d.getElementById('spRequestTarget')?.value,w.__workspaceEpoch].join('|');
 function decorate(){if(w.__schoolNativeHost!==true||typeof w.DataTransfer!=='function')return;
  for(const input of d.querySelectorAll('#spRequestForm [data-request-file]')){
   if(input.dataset.gallery313==='true')continue;input.dataset.gallery313='true';input.hidden=true;
   const controls=d.createElement('span');controls.className='sp-gallery313';
   for(const[source,label]of[['gallery','صورة من المعرض'],['file','ملف PDF أو صورة']]){const b=d.createElement('button');b.type='button';b.className='sp-secondary';b.dataset.portalGallery313=input.dataset.requestFile;b.dataset.source=source;b.textContent=label;controls.appendChild(b);}
   const status=d.createElement('small');status.dataset.gallery313Status=input.dataset.requestFile;status.textContent='لم يتم اختيار مرفق';controls.appendChild(status);input.after(controls);
  }
 }
 d.addEventListener('click',e=>{const b=e.target.closest('[data-portal-gallery313]');if(!b)return;e.preventDefault();const form=b.closest('form'),kind=b.dataset.portalGallery313;if(!form||!kinds.includes(kind))return;pending={form,kind,context:context(),sequence:++selection313};const url='schoolapp://pick-file?kind='+encodeURIComponent('portal-data-'+kind)+'&source='+encodeURIComponent(b.dataset.source);if(typeof w.schoolAppNavigate==='function')w.schoolAppNavigate(url);},true);
 const previous=w.v11OnNativeFile;
 w.v11OnNativeFile=async function(kind,payload){if(!String(kind).startsWith('portal-data-'))return typeof previous==='function'?previous.call(w,kind,payload):false;
  const p=pending;pending=null;if(!p||kind!=='portal-data-'+p.kind||p.context!==context()||p.form!==d.getElementById('spRequestForm'))return true;
  const status=p.form.querySelector('[data-gallery313-status="'+p.kind+'"]');
  const current=()=>p.context===context()&&p.form===d.getElementById('spRequestForm')&&p.sequence===selection313;
  try{const obj=typeof payload==='string'?JSON.parse(payload):payload||{},name=String(obj.fileName||''),mime=/\.jpe?g$/i.test(name)?'image/jpeg':/\.png$/i.test(name)?'image/png':/\.webp$/i.test(name)?'image/webp':/\.pdf$/i.test(name)?'application/pdf':'';
   if(!mime)throw Error('اختر JPG أو PNG أو WebP أو PDF فقط.');const encoded=String(obj.base64||''),limit=mime==='application/pdf'?1500000:32*1024*1024;if(encoded.length>Math.ceil(limit/3)*4)throw Error('الصورة المصدر حتى 32 ميجابايت، وPDF حتى 1.5 ميجابايت.');
   const raw=w.atob(encoded);if(raw.length<16||raw.length>limit)throw Error('الصورة المصدر حتى 32 ميجابايت، وPDF حتى 1.5 ميجابايت.');
   let file=new w.File([Uint8Array.from(raw,c=>c.charCodeAt(0))],name,{type:mime});
   if(file.size>1500000||mime==='image/webp'){const engine=w.SchoolAttachmentCompression326;if(!engine?.prepareFile)throw Error('خدمة تصغير الصور غير متاحة؛ حدّث التطبيق.');if(status)status.textContent='جارٍ تجهيز الصورة…';
    const out=await engine.prepareFile(file,{maxFileBytes:1500000,compressImages:true,allowedMimes:['image/jpeg','image/png','image/webp'],preferredMime:'image/jpeg'});if(!current())return true;
    const prepared=w.atob(out.data.split(',')[1]);file=new w.File([Uint8Array.from(prepared,c=>c.charCodeAt(0))],out.name,{type:out.mime});
   }
   if(!current())return true;if(file.size>1500000||!['image/jpeg','image/png','application/pdf'].includes(file.type))throw Error('تعذر تجهيز المرفق ضمن الحد المسموح.');
   const transfer=new w.DataTransfer();transfer.items.add(file);const input=p.form.querySelector('[data-request-file="'+p.kind+'"]');if(!input)return true;input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));if(status)status.textContent='تم اختيار: '+file.name;
  }catch(error){if(current()&&status)status.textContent=error.message||String(error);}
  return true;
 };
 const observe=()=>{decorate();new MutationObserver(decorate).observe(d.body,{childList:true,subtree:true});};
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',observe,{once:true});else observe();
})(window,document);
