'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const path=require('node:path'),raw=path.resolve(__dirname,'../../Resources/Raw');
const jpeg=Buffer.from([255,216,255,...new Array(40).fill(0)]);
function env(){
 const w={crypto:crypto.webcrypto,File,Blob,atob,btoa,SchoolAttachmentCompression326:{prepareFile:async()=>({name:'proof.jpg',mime:'image/jpeg',data:'data:image/jpeg;base64,'+jpeg.toString('base64')})}};
 class Reader{readAsDataURL(f){f.arrayBuffer().then(a=>{this.result='data:'+f.type+';base64,'+Buffer.from(a).toString('base64');this.onload();});}}
 return{w,context:vm.createContext({w,FileReader:Reader,Uint8Array,Buffer,console})};
}
function proof(){const e=env(),src=fs.readFileSync(path.join(raw,'online-registration-ui275.js'),'utf8');vm.runInContext(src.slice(src.indexOf('function proofMime('),src.indexOf('function cacheProof('))+';w.fileProof=fileProof;',e.context);return e;}
test('a large PNG converted to JPEG is verified and hashed as the prepared JPEG',async()=>{const e=proof(),p=new File([new Uint8Array(1600000)],'large.png',{type:'image/png'}),out=await e.w.fileProof(p);assert.equal(out.proofData,'data:image/jpeg;base64,'+jpeg.toString('base64'));assert.equal(out.proofId,'PROOF-'+crypto.createHash('sha256').update(jpeg).digest('hex'));});
test('PDF bytes remain unchanged and an oversized PDF is refused',async()=>{const e=proof(),bytes=Buffer.from('%PDF-1.4\nsynthetic test only\n%%EOF');const out=await e.w.fileProof(new File([bytes],'doc.pdf',{type:'application/pdf'}));assert.equal(out.proofId,'PROOF-'+crypto.createHash('sha256').update(bytes).digest('hex'));await assert.rejects(e.w.fileProof(new File([new Uint8Array(1600000)],'doc.pdf',{type:'application/pdf'})),/1.5/);});
test('malformed image content is refused',async()=>{const e=proof();await assert.rejects(e.w.fileProof(new File([new Uint8Array(100)],'photo.png',{type:'image/png'})),/محتوى/);});
function gallery(wait=false){
 const e=env(),listeners={},input={files:[],dispatchEvent(){this.changed=true;}},status={textContent:''},form={querySelector:s=>s.includes('status')?status:input};
 let release;const held=new Promise(r=>release=r);if(wait)e.w.SchoolAttachmentCompression326.prepareFile=async()=>{await held;return{name:'proof.jpg',mime:'image/jpeg',data:'data:image/jpeg;base64,'+jpeg.toString('base64')};};
 const document={readyState:'loading',addEventListener:(event,fn)=>listeners[event]=fn,getElementById:id=>id==='spRequestForm'?form:id==='spRequestTarget'?{value:'S1'}:null};
 e.w.db={settings:{schoolCode:'A'}};e.w.currentUser={id:'P'};e.w.__workspaceEpoch=1;e.w.schoolAppNavigate=()=>{};e.w.DataTransfer=class{constructor(){this.files=[];this.items={add:f=>this.files.push(f)};}};
 vm.runInContext(fs.readFileSync(path.join(raw,'portal-gallery313.js'),'utf8'),vm.createContext({window:e.w,document,Uint8Array,Event,MutationObserver:class{observe(){}}}));
 const button={dataset:{portalGallery313:'studentPhoto',source:'gallery'},closest:()=>form};
 listeners.click({target:{closest:()=>button},preventDefault(){}});
 return{...e,input,status,release};
}
test('native gallery passes a large image through compression before the persisted limit',async()=>{const e=gallery(),bytes=Buffer.alloc(1600000);Buffer.from([137,80,78,71,13,10,26,10]).copy(bytes);await e.w.v11OnNativeFile('portal-data-studentPhoto',{fileName:'large.png',base64:bytes.toString('base64')});assert.equal(e.input.files.length,1,e.status.textContent);assert.equal(e.input.files[0].type,'image/jpeg');assert.equal(e.input.files[0].size,jpeg.length);});
test('a school switch during gallery compression cannot attach to the new school',async()=>{const e=gallery(true),bytes=Buffer.alloc(1600000);Buffer.from([137,80,78,71,13,10,26,10]).copy(bytes);const pending=e.w.v11OnNativeFile('portal-data-studentPhoto',{fileName:'large.png',base64:bytes.toString('base64')});await Promise.resolve();e.w.__workspaceEpoch=2;e.release();await pending;assert.equal(e.input.files.length,0);});
test('native gallery keeps the PDF limit unchanged',async()=>{const e=gallery();await e.w.v11OnNativeFile('portal-data-studentPhoto',{fileName:'oversize.pdf',base64:Buffer.alloc(1600000).toString('base64')});assert.equal(e.input.files.length,0);assert.match(e.status.textContent,/1.5/);});
