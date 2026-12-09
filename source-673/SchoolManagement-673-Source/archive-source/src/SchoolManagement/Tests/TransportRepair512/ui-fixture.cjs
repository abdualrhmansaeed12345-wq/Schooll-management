'use strict';
// Execute the loaded production UI handlers. This small DOM adapter is only
// for deterministic Node payload tests; the companion Playwright tests use a
// real browser and the same forms. No production function is substituted.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {native}=require('../Regression451/notification-fixtures451.cjs');
const {fixture:transportFixture,clone,D}=require('../Transport509/fixture.cjs');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const decode=s=>String(s??'').replace(/&(?:amp|lt|gt|quot|#39);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[x]));
function fixture(){
 const d=transportFixture();
 d.settings.transportDate509='2026-10-29';
 d.financialAccounts=[{id:'CASH512',name:'Synthetic transport cash',type:'cash',currency:'YER',openingBalance:200000,active:true}];
 const ctx=native();ctx.SchoolErpCore.init(d);ctx.SchoolAccountingV56Core.init(d);ctx.SchoolFinancialManagement292Core.init(d);
 return d;
}
function ui(data=fixture(),options={}){
 const ctx=native(),nodes=new Map(),listeners=new Map(),saved=[],toasts=[],prompts=[],events=[];
 let modal=null,saveFails=false;
 class Element{
  constructor(id='',tag='div'){this.id=id;this.tagName=tag.toUpperCase();this.value='';this.textContent='';this.dataset={};this.disabled=false;this.checked=false;this.childIds=[];this.listeners=new Map();this.className='';}
  set innerHTML(value){
   this.html=String(value);for(const id of this.childIds)nodes.delete(id);this.childIds=[];
   for(const match of this.html.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){
    const [whole,tag,attrs,id]=match,node=new Element(id,tag);node.value=decode(attrs.match(/\bvalue="([^"]*)"/)?.[1]||'');node.checked=/\bchecked\b/.test(attrs);node.disabled=/\bdisabled\b/.test(attrs);node.type=attrs.match(/\btype="([^"]*)"/)?.[1]||'';
    if(tag==='select'){
     const close=this.html.indexOf('</select>',match.index),body=this.html.slice(match.index+whole.length,close),choices=Array.from(body.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g));
     const chosen=choices.find(x=>/\bselected\b/.test(x[1]))||choices[0];node.value=decode(chosen?.[1].match(/\bvalue="([^"]*)"/)?.[1]||'');node.options=choices.map(x=>({value:decode(x[1].match(/\bvalue="([^"]*)"/)?.[1]||''),textContent:decode(x[2])}));
    }
    nodes.set(id,node);this.childIds.push(id);
   }
  }
  get innerHTML(){return this.html||'';}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  async dispatch(type){const event={target:this,preventDefault(){},stopPropagation(){}};for(const fn of this.listeners.get(type)||[])await fn(event);}
  remove(){for(const id of this.childIds)nodes.delete(id);if(modal===this)modal=null;}
  querySelector(selector){if(selector==='[type="submit"]'||selector==='button[type="submit"]')return new Element('', 'button');return selector.startsWith('#')?nodes.get(selector.slice(1))||null:null;}
  querySelectorAll(){return this.childIds.map(id=>nodes.get(id)).filter(Boolean);}
  closest(){return this;}
  setAttribute(k,v){this[k]=String(v);}
  removeAttribute(k){delete this[k];}
 }
 nodes.set('content',new Element('content'));
 const document={readyState:'complete',getElementById:id=>nodes.get(id)||null,createElement:tag=>new Element('',tag),body:{append(node){if(node.className==='tm292-modal')modal=node;}},querySelector:selector=>selector==='.tm292-modal'?modal:selector.startsWith('#')?nodes.get(selector.slice(1))||null:null,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn);}};
 ctx.document=document;ctx.navigator={onLine:true};ctx.db=clone(data);ctx.currentUser=ctx.db.users.find(u=>u.id===(options.actorId||'ADMIN'));ctx.__workspaceEpoch=512;ctx.addEventListener=()=>{};ctx.toast=message=>toasts.push(String(message));ctx.prompt=()=>prompts.shift()||'';ctx.SchoolOfficeSync={saved:()=>events.push('sync-notified')};
 ctx.saveDb=reason=>{ctx.SchoolLocalValidation512?.beforeWrite(ctx.db);if(saveFails)return false;saved.push({reason:String(reason),data:clone(ctx.db)});return true;};
 if(options.coreSource)vm.runInContext(fs.readFileSync(options.coreSource,'utf8'),ctx,{filename:options.coreSource});
 const uiSource=options.uiSource||path.join(raw,'transport-management292.js');vm.runInContext(fs.readFileSync(uiSource,'utf8'),ctx,{filename:uiSource});
 if(options.preflight!==false)for(const name of ['local-business-rules512.js','local-validation512-core.js','local-validation512.js'])vm.runInContext(fs.readFileSync(path.join(raw,name),'utf8'),ctx,{filename:name});
 async function click(action,id='',source=''){
  const button={dataset:{tm292:action,id,source}},event={target:{closest:selector=>selector==='[data-tm292]'?button:null},preventDefault(){}};
  for(const fn of listeners.get('pointerdown')||[])await fn(event);
  for(const fn of listeners.get('click')||[])await fn(event);
 }
 async function submit(id,values={}){
  for(const [name,value]of Object.entries(values)){const node=nodes.get(name);if(!node)throw Error('Actual form control missing: '+name);node.value=String(value);if(node.tagName==='SELECT')await node.dispatch('change');}
  const form=nodes.get(id);if(typeof form?.onsubmit!=='function')throw Error('Actual form submit handler missing: '+id);
  for(const fn of listeners.get('submit')||[])await fn({target:form,preventDefault(){}});
  await form.onsubmit({preventDefault(){},target:form});
 }
 return {ctx,nodes,saved,toasts,prompts,events,click,submit,get database(){return ctx.db;},get error(){return nodes.get('tm292Error')?.textContent||toasts.at(-1)||'';},get modalOpen(){return !!modal;},failSave(value=true){saveFails=value;},setActor(id){ctx.currentUser=ctx.db.users.find(u=>u.id===id);}};
}
function validate(before,after,actorId='ADMIN'){
 const ctx=native();return ctx.SchoolNativeApi337.validate({before:clone(before),after:clone(after),actor:clone(before.users.find(u=>u.id===actorId)),changes:D.diff(before,after),operationId:'SYNTHETIC-TRANSPORT512',serverTime451:'2026-10-29T01:00:00.000Z'});
}
module.exports={ui,fixture,validate,clone,D,root,raw};
