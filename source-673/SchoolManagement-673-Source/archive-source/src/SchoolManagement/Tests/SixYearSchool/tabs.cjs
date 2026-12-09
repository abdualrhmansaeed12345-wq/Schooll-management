'use strict';
async function surveyTabs(page) {
 // Choose only explicit tab controls. Links to records, submit buttons and
 // ordinary toolbar commands have no place in a read-only navigation survey.
 const selector='[role="tab"],button[type="button"],button:not([type])';
 function operate({selector,select}) {
  const visible=node=>!!node?.getClientRects().length&&getComputedStyle(node).visibility!=='hidden';
  const base=document.getElementById('content');
  const layers=[...document.querySelectorAll('dialog[open],[role="dialog"],.sw-dialog,.modal')].filter(visible);
  const scope=layers.at(-1)||base;
  const attributes=el=>[...el.attributes].find(a=>/^data-(?:[\w]+-)*tab$/.test(a.name)&&a.value);
  const active=el=>el.getAttribute('aria-selected')==='true'||el.getAttribute('aria-current')==='page'||[...el.classList].some(s=>['active','selected','is-active','is-selected','current'].includes(s));
  const list=[...(scope?.querySelectorAll(selector)||[])].filter(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&(e.getAttribute('role')==='tab'||attributes(e)));
  const tabs=list.map(el=>{const attr=attributes(el);return {key:attr?attr.name+'='+attr.value:el.getAttribute('aria-controls')||el.id||el.textContent.trim(),label:(el.getAttribute('aria-label')||el.textContent).trim().slice(0,100),selected:active(el)};});
  if(select!==null){const pos=tabs.findIndex(v=>v.key===select);if(pos>=0)list[pos].click();return pos>=0;}
  const panel=scope?.querySelector('[role="tabpanel"]:not([hidden]),h2,h3,table');
  return {tabs,signature:[panel?.id,panel?.textContent?.trim().slice(0,100),scope?.querySelector('table')?.id].join('|')};
 }
 const read=()=>page.evaluate(operate,{selector,select:null}),click=key=>page.evaluate(operate,{selector,select:key});
 const initial=await read(),queue=[...initial.tabs],visited=new Set(),audit=[];
 for(const item of queue){
  if(visited.has(item.key))continue;visited.add(item.key);
  const before=await read();
  if(!before.tabs.some(t=>t.key===item.key))continue;
  if(!await click(item.key))continue;
  await page.waitForTimeout(110);
  const after=await read(),selected=after.tabs.some(t=>t.key===item.key&&t.selected);
  audit.push({key:item.key,label:item.label,verified:selected||before.signature!==after.signature});
  for(const next of after.tabs)if(!visited.has(next.key)&&!queue.some(t=>t.key===next.key))queue.push(next);
 }
 const first=initial.tabs.find(t=>t.selected);
 if(first&&visited.size>1)await click(first.key);
 return audit;
}
module.exports={surveyTabs};
