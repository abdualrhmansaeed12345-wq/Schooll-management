'use strict';
// Synthetic data, real production forms and native rules. The small DOM adapter
// is a unit-test host; Chromium acceptance lives in profile.browser.test.cjs.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const F=require('../StaffSync509/fixture.cjs');
const copy=value=>structuredClone(value),root=F.root;
const read=name=>fs.readFileSync(path.join(root,'Resources/Raw',name+'.js'),'utf8');
const decode=value=>String(value||'').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
function dom(){
 const elements=new Map(),listeners=new Map();
 class Node{
  set id(value){this._id=String(value);if(this._id)elements.set(this._id,this);}get id(){return this._id||'';}
  constructor(tag='div',attrs={}){this.tagName=tag.toUpperCase();this.attributes={...attrs};this.dataset={};this.events=new Map();this.children=[];this.textContent='';this.style={};this.classList={toggle(){},add(){},remove(){}};this.id=attrs.id||'';this.type=attrs.type||'';this.name=attrs.name||'';this.className=attrs.class||'';this.value=decode(attrs.value);this.checked=Object.hasOwn(attrs,'checked');this.disabled=false;this.isConnected=true;this.validity={badInput:false};for(const [key,value]of Object.entries(attrs))if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=decode(value);if(this.type==='date'&&this.value&&!/^\d{4}-\d{2}-\d{2}$/.test(this.value))this.value='';if(this.id)elements.set(this.id,this);}
  getAttribute(name){return Object.hasOwn(this.attributes,name)?this.attributes[name]:null;}hasAttribute(name){return Object.hasOwn(this.attributes,name);}setAttribute(name,value){this.attributes[name]=String(value);}
  addEventListener(name,callback){const list=this.events.get(name)||[];list.push(callback);this.events.set(name,list);}removeEventListener(name,callback){this.events.set(name,(this.events.get(name)||[]).filter(x=>x!==callback));}
  async dispatch(name){for(const callback of this.events.get(name)||[])await callback({target:this,preventDefault(){}});}
  appendChild(child){this.children.push(child);child.parentElement=this;return child;}append(child){return this.appendChild(child);}insertAdjacentElement(position,node){this.hints=this.hints||[];this.hints.push(node);node.parentElement=this.parentElement;}
  remove(){this.isConnected=false;if(this.id)elements.delete(this.id);for(const child of this.children)child.remove();}
  closest(selector){if(selector==='label')return this.label||null;return null;}
  matches(selector){if(selector.includes('input[type=number]')||selector.includes('input[type=text]'))return this.tagName==='INPUT'&&['number','text',''].includes(this.type);return selector==='input'&&this.tagName==='INPUT';}
  querySelector(){return null;}
  querySelectorAll(selector){if(selector.startsWith('button'))return this.buttons||[];return[];}
  set innerHTML(html){this.html=String(html);const parsed=parse(this.html);for(const node of parsed){this.appendChild(node);}this.buttons=parsed.filter(node=>node.tagName==='BUTTON'&&(!node.type||node.type==='submit'));if(this.tagName==='SELECT'){const opts=[...this.html.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)].map(m=>({a:attrs(m[1]),label:decode(m[2])}));this.options=opts;const selected=opts.find(x=>Object.hasOwn(x.a,'selected'))||opts[0];this.value=selected?decode(selected.a.value??selected.label):'';}}
  get innerHTML(){return this.html||'';}
 }
 function attrs(text){return Object.fromEntries([...text.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)].map(m=>[m[1],decode(m[2]??m[3]??m[4]??'')]));}
 function parse(html){const found=[];for(const match of html.matchAll(/<(input|select|textarea|form|p|button)\b([^>]*)>(?:([\s\S]*?)<\/\1>)?/gi)){const tag=match[1],node=new Node(tag,attrs(match[2]));if(tag==='select'){node.innerHTML=match[3]||'';}else if(tag==='form'){node.innerHTML=match[3]||'';}else if(tag==='textarea'){node.value=decode(match[3]);}found.push(node);}return found;}
 const document={readyState:'loading',getElementById:id=>elements.get(id)||null,createElement:tag=>new Node(tag),addEventListener(name,callback){const list=listeners.get(name)||[];list.push(callback);listeners.set(name,list);},querySelector:()=>null,querySelectorAll(selector){if(selector==='input[type="number"]')return[...elements.values()].filter(x=>x.tagName==='INPUT'&&x.type==='number');if(selector.startsWith('input[type="date"]'))return[...elements.values()].filter(x=>x.tagName==='INPUT'&&x.type==='date'&&x.dataset.dateOptional!=='true');return[];},async dispatch(name,target){for(const callback of listeners.get(name)||[])await callback({target,preventDefault(){},stopImmediatePropagation(){}});}};
 document.body=new Node('body');document.documentElement=new Node('html');
 return{document,elements,Node,parse,render(html){const node=new Node();node.innerHTML=html;return node;}};
}
function fixture(options={}){
 const data=F.fixture({legacyAssignment:options.legacyAssignment!==false});
 for(const student of data.students){student.fullName=student.name;student.gender='أنثى';student.birthDate='2012-01-02';student.studentIdentityVersion292=1;}
 data.users.push({id:'STUDENT-USER512',role:'student',username:'synthetic-student512',studentId:'S1',name:data.students[0].name,fullName:data.students[0].name,active:true});
 return data;
}
function addIssuedBook512(data){
 const E=require('../../Resources/Raw/erp-core.js'),Finance=require('../../Resources/Raw/finance-core.js'),actor=data.users[0];
 const invoice=E.invoice(data,actor,{id:'BOOKINV512',number:'SYNTHETIC-BOOK512',studentId:'S1',classId:'C1',date:'2026-11-12',items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity:1,unitPrice:500}]});
 Finance.postInvoiceJournal(data,actor,invoice);
 return E.distribute(data,actor,{id:'BOOKDIST512',classId:'C1',studentId:'S1',bookId:'B1',warehouseId:'W1',received:true});
}
function addLegacyAttendance512(data){
 data.attendance=[{id:'ATT512',studentId:'S1',classId:'C1',yearId:1,date:'2026-11-12',status:'حاضر',note:'',submitted:false,source:'admin',updatedBy:'ADM',updatedAt:'2026-11-12T00:00:00Z',studentName:data.students[0].name}];
 return data.attendance[0];
}
function harness(options={}){
 const rules=F.nativeRules(),context=rules.context,data=options.data||fixture(),html=dom(),events=[],writes=[];
 Object.assign(context,{document:html.document,db:data,currentUser:data.users[0],console,structuredClone,setTimeout,clearTimeout,queueMicrotask,addEventListener(){},__schoolNativeHost:options.native===true,SchoolRecordIds302:{next:()=> 'SYNTHETIC-STAFF512'},toast:message=>events.push(['toast',message]),setContent:(title,body)=>events.push(['content',title,body]),closeModal:()=>events.push(['close']),showModal:(title,body,callback)=>{events.push(['modal',title]);html.render(body);callback?.();},genericPage:page=>events.push(['refresh',page]),SchoolOfflineData:{committed:()=>options.committed?options.committed():Promise.resolve()}});
 const load=(name,transform)=>vm.runInContext(transform?transform(read(name)):read(name),context,{filename:name+'.js'});
 load('student-management292-core');context.SchoolStudentManagement292Core.ensure(data,context.currentUser);
 load('student-consistency');
 context.saveDb=label=>{events.push(['save',label]);context.SchoolStudentConsistency.reconcile(data);context.SchoolLocalValidation512?.beforeWrite(data);if(options.save)return options.save({data,context,writes});writes.push(copy(data));return true;};
 load('staff-record-form');load('student-management292');
 if(options.originalPersist){
  const extracted=require('./persist-source512.json');
  for(const item of extracted.functions){if(require('node:crypto').createHash('sha256').update(item.source).digest('hex')!==item.sha256)throw Error('Invalid extracted function '+item.name);vm.runInContext(item.source,context,{filename:'index.html#'+item.name});}
  Object.assign(context,{crypto:require('node:crypto').webcrypto,__schoolNativeHost:true,SCHOOL_V8_PRODUCT_NAME:'Synthetic school512',SCHOOL_V8_VERSION:'512',schoolV9LastOperationSignature:'',schoolV9LastOperationAt:0,SchoolAutoSync:{},v139NativeSaveDatabase403:database=>{events.push(['before-disk']);context.SchoolLocalValidation512.beforeWrite(database);writes.push(copy(database));return true;}});
  load('record-ids302');load('local-checkpoint403');load('operation-usage413-core');
  context.schoolV8Persist.scopedCheckpoint403=true;context.schoolV9BasePersist=context.schoolV8Persist;
  context.SchoolOperationUsage413.seed(data);context.saveDb=context.schoolV9Persist;
 }
 if(options.preflight!==false){load('local-business-rules512');load('local-validation512-core');load('local-validation512');}
 return{...html,rules,context,data,events,writes,load,openStudent(id='S1'){context.SchoolStudentManagement292.studentForm(data.students.find(row=>String(row.id)===String(id)));return html.document.getElementById('sm292StudentForm');},submitStudent(){return html.document.dispatch('submit',html.document.getElementById('sm292StudentForm'));},openStaff(id=data.staff[0].id){context.SchoolStaffRecord.open(id);return html.document.getElementById('staffName');},saveStaff(id=data.staff[0].id){return context.SchoolStaffRecord.save(id);}};
}
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
module.exports={root,read,copy,fixture,harness,dom,deferred,F,addIssuedBook512,addLegacyAttendance512};
