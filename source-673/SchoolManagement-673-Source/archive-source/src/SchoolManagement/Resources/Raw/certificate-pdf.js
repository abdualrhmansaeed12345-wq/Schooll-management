(function(w,d){'use strict';
let loading;
function script(name){return new Promise((resolve,reject)=>{const el=d.createElement('script');el.src='certificates/'+name;el.onload=resolve;el.onerror=()=>{el.remove();reject(Error('تعذر تحميل أداة PDF المحلية. أعد فتح النظام.'));};d.head.appendChild(el);});}
function ready(){if(!loading)loading=Promise.all([w.jspdf?null:script('jspdf.umd.min.js')]).catch(e=>{loading=null;throw e;});return loading;}
async function create(pages,title,progress=()=>{}){
 await ready();if(!pages.length||pages.length>150)throw Error('عدد صفحات التصدير غير صالح.');
 const frame=d.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;left:-20000px;top:0;width:1140px;height:820px;border:0;pointer-events:none';frame.setAttribute('sandbox','allow-same-origin');d.body.appendChild(frame);
 try{
 const doc=frame.contentDocument;doc.open();doc.write(w.SchoolCertificateTemplates.document([],title));doc.close();
 const pdf=new w.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true});pdf.setProperties({title,creator:'نظام إدارة المدارس المتكامل'});
 for(let i=0;i<pages.length;i++){
  progress(i+1,pages.length);doc.body.innerHTML=pages[i];await doc.fonts.ready;
  await Promise.all([...doc.images].map(img=>img.complete?Promise.resolve():new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('تعذر تجهيز صورة في الشهادة.'));})));
  const paper=doc.querySelector('.ct-paper'),width=paper.offsetWidth,height=paper.offsetHeight;
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',width);svg.setAttribute('height',height);svg.setAttribute('viewBox','0 0 '+width+' '+height);
  const foreign=doc.createElementNS('http://www.w3.org/2000/svg','foreignObject');foreign.setAttribute('width','100%');foreign.setAttribute('height','100%');svg.appendChild(foreign);
  const container=doc.createElementNS('http://www.w3.org/1999/xhtml','div');container.style.cssText='width:'+width+'px;height:'+height+'px;margin:0;padding:0;direction:rtl';const style=doc.createElement('style');style.textContent=w.SchoolCertificateTemplates.css();container.appendChild(style);container.appendChild(paper.cloneNode(true));foreign.appendChild(container);
  const xml=new XMLSerializer().serializeToString(svg),image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('تعذر تجهيز صورة PDF. استخدم زر الطباعة لحفظ الشهادة.'));image.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(xml)));});
  const canvas=doc.createElement('canvas');canvas.width=Math.round(width*2.2);canvas.height=Math.round(height*2.2);const context=canvas.getContext('2d');context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  if(i)pdf.addPage('a4','landscape');pdf.addImage(canvas.toDataURL('image/jpeg',.95),'JPEG',5,5,287,200,undefined,'FAST');canvas.width=1;canvas.height=1;
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 return pdf.output('arraybuffer');
 }finally{frame.remove();}
}
w.SchoolCertificatePdf={create};
})(window,document);
