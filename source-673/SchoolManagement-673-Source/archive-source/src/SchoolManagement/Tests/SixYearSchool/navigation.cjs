'use strict';
const fs=require('node:fs'),path=require('node:path');
async function survey(page,out,{tabs=false}={}){
 await page.waitForFunction(()=>document.querySelectorAll('#snMenu [data-sn-route]').length>5,null,{timeout:30000});
 const routes=await page.locator('#snMenu [data-sn-route]').evaluateAll(nodes=>nodes.map(b=>({route:b.dataset.snRoute,name:b.getAttribute('aria-label')||b.textContent.trim(),group:b.closest('details')?.dataset.snGroup||'الرئيسية'})));
 const records=[],errs=[];
 page.on('pageerror',e=>errs.push(e.message.slice(0,100)));
 page.on('dialog',dialog=>dialog.dismiss());
 const inspect=()=>page.evaluate(()=>{
   const body=document.getElementById('content'),title=document.getElementById('headerTitle')?.textContent?.trim()||'';
   const layers=[...document.querySelectorAll('dialog[open],[role="dialog"],.sw-dialog,.modal')].filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
   const dialog=layers.at(-1),dialogName=dialog&&(dialog.getAttribute('aria-label')||dialog.querySelector('h1,h2,h3')?.textContent?.trim()||dialog.id||dialog.parentElement?.id)||'';
   const selection=body?[...body.querySelectorAll('[role="tab"][aria-selected="true"],[aria-current="page"],button.active,button.selected')].map(el=>el.textContent.trim()).join('|'):'';
   const frame=dialog||body;
   const labels=frame?[...frame.querySelectorAll('button,[role=tab],select,details>summary,input[type=submit]')].map(el=>({kind:el.getAttribute('role')||el.tagName.toLowerCase(),label:(el.getAttribute('aria-label')||el.getAttribute('title')||el.labels?.[0]?.textContent||el.textContent||el.id).trim().replace(/\s+/g,' ').slice(0,100)})).filter(x=>x.label):[];
   const distinct=[...new Map(labels.map(x=>[x.kind+'|'+x.label,x])).values()];
   const routeControls=body?.querySelector('[data-tm292-section]')?.value==='vehicles'&&!!body?.querySelector('[data-tm292="route-new"]');
   return {title,dialog:dialogName,selection,routeControls,heading:body?.querySelector('h1,h2,h3')?.textContent.trim()||'',firstId:body?.querySelector('[id]')?.id||'',controlCount:labels.length,controls:distinct};
 });
 for(const route of routes){
   const before=await inspect(),previous=errs.length;
   if(/logout|relogin|resetdevice|clearall|syncnow/i.test(route.route)){records.push({...route,status:'requires-separate-action'});continue;}
   const opened=await page.evaluate(route=>{
     const button=[...document.querySelectorAll('#snMenu [data-sn-route]')].find(e=>e.dataset.snRoute===route);
     if(!button)return false;
     const group=button.closest('details');if(group&&!group.open)group.querySelector('summary')?.click();
     button.click();return true;
   },route.route);
   await page.waitForTimeout(320);
   const after=await inspect(),changed=after.title!==before.title||after.heading!==before.heading||after.firstId!==before.firstId||after.selection!==before.selection||after.dialog!==before.dialog;
   const blocked=/تفعيل المدرسة|صلاحية|التحقق من التفعيل/.test(after.title);
   records.push({...route,status:!opened?'not-found':blocked?'activation-or-permission':changed?'opened':route.route==='routes'&&after.routeControls?'shared-route-view':'unconfirmed',title:after.dialog||after.title,heading:after.heading,activeTab:after.selection,controls:after.controls,controlCount:after.controlCount,errors:errs.slice(previous)});
   if(tabs&&opened&&!blocked)records.at(-1).tabs=await require('./tabs.cjs').surveyTabs(page);
   if(after.dialog&&after.dialog!==before.dialog){
     await page.evaluate(()=>{
       const layers=[...document.querySelectorAll('dialog[open],[role="dialog"],.sw-dialog,.modal')].filter(el=>el.getClientRects().length);
       const dialog=layers.at(-1);
       const dismiss=/^(إغلاق(?: النافذة)?|اغلاق(?: النافذة)?|إلغاء|رجوع|×|✕|Close|Cancel)$/i;
       const safe=[...(dialog?.querySelectorAll('button,[role="button"]')||[])].find(b=>[b.getAttribute('aria-label'),b.title,b.textContent].some(label=>dismiss.test((label||'').trim())));
       safe?.click();
     });
   }
   fs.writeFileSync(path.join(out,'routes.json'),JSON.stringify(records,null,2));
 }
}
module.exports={survey};
