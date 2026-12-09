'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=path.resolve(__dirname,'../../Resources/Raw');
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2p0AAAAASUVORK5CYII=';

function nativeHarness(){
  const handlers={};const observations=[];let notify=()=>{};
  const input={dataset:{},isConnected:true,files:[],accept:'image/*',onchange:()=>{},value:'',
    addEventListener(type,fn){(handlers[type]??=[]).push(fn);},
    after(...args){this.adjacent=args;}};
  const preview={textContent:'',replaceChildren(child){this.child=child;},closest(){return {querySelector(){return input;}};}};
  const modal={};let visible=false;
  const document={body:{},readyState:'complete',
    getElementById(id){return id==='modalRoot'?modal:id==='sv6StaffPhotoPreview'&&visible?preview:null;},
    createElement(tag){return {tagName:tag.toUpperCase(),hidden:false,style:{},addEventListener(type,fn){this['on'+type]=fn;},setAttribute(){}};},
    querySelectorAll(){return [];}};
  const owner={photo:'',documents:{}};const school={staff:[]};const actor={id:'ADMIN'};
  const nav=[];
  const window={db:school,currentUser:actor,__workspaceEpoch:1,__schoolNativeHost:true,
    schoolAppNavigate(url){nav.push(url);},
    SchoolAttachmentCompression326:{headerMime(){return 'image/png';},async prepareData(row){return {data:row.data};}}};
  window.window=window;
  class MutationObserver {constructor(callback){this.callback=callback;notify=callback;}observe(el,opts){observations.push({el,opts});}}
  const ctx={window,document,owner,MutationObserver,AbortController,Uint8Array,
    atob:s=>Buffer.from(s,'base64').toString('binary'),console};
  vm.runInNewContext('let schoolV6PendingStaffFiles = owner;\n'+fs.readFileSync(path.join(src,'student-photo-editor.js'),'utf8'),ctx);
  return {window,document,owner,preview,input,handlers,observations,nav,show(){visible=true; // Observer delivery, as in the real modal
    for(const o of observations)if(o.opts.subtree&&o.el===modal){ /* checked below */ }
    notify();
  },refresh(){ /* MutationObserver callback saved below */},
  };
}
test('Android employee form binds the native image picker, saves selected picture, and previews it',async()=>{
 const h=nativeHarness();
 assert(h.observations.some(x=>x.opts.subtree===true),'Modal subtree must be watched');
 // Fire the same observer callback after the employee modal is displayed.
 // The native binding will be attached when the modal is present.
 const root=h.observations.find(x=>x.opts.subtree)?.el;
 // Trigger the observer callback through the harness's saved constructor instance.
 h.show();
 assert.equal(typeof h.input.onchange,'object');
 assert(h.handlers.click?.length);
 let prevented=false;
 h.handlers.click[0]({preventDefault(){prevented=true;}});
 assert(prevented);
 assert.match(h.nav[0],/^schoolapp:\/\/pick-file\?kind=profile-image522-/);
 await h.window.v11OnNativeFile(h.nav[0].split('kind=')[1],{fileName:'employee.png',base64:png});
 assert.equal(h.owner.photo,'data:image/png;base64,'+png);
 assert.equal(h.preview.child?.src,h.owner.photo);
});
test('staff badge print HTML embeds safe portrait and blocks unescaped markup',()=>{
 const badge=require(path.join(src,'staff-card536.js'));
 const html=badge.card({id:'E1',fullName:'محمد <مدرس>',photo:'data:image/png;base64,'+png,employeeNo:'10',jobTitle:'معلم'},'مدرسة');
 assert.match(html,/بطاقة موظف/);
 assert.match(html,/<img src="data:image\/png;base64,/);
 assert.match(html,/محمد &lt;مدرس&gt;/);
 assert.match(html,/86mm/);
});
