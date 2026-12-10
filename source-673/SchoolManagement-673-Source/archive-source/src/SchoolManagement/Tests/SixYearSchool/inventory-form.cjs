'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
async function createUnit(page,out,code) {
 assert(/^QA[0-9A-Z]{3,18}$/.test(code),'A unique synthetic unit code is required');
 const trace=(step)=>fs.appendFileSync(path.join(out,'inventory-steps.jsonl'),JSON.stringify({step,time:new Date().toISOString()})+'\n');
 const before=await page.evaluate(code=>({generation:window.__schoolNativeSaveGeneration,count:(window.db.inventoryUnits292||[]).filter(r=>r.code===code).length}),code);
 assert.equal(before.count,0,'The synthetic unit already exists in this workspace.');
 await page.evaluate(()=>{
  const route=document.querySelector('#snMenu [data-sn-route="booksInventoryHubV16"]');
  if(!route)throw Error('Inventory route unavailable.');
  route.closest('details')?.setAttribute('open','');route.click();
 });
 trace('opened inventory');
 await page.locator('#content [data-im292-section]').selectOption('settings');
 trace('opened settings');
 await page.locator('#content [data-im292="unit-new"]').click();
 const form=page.locator('#im681Unit');
 await form.locator('[name="name"]').fill('وحدة فحص '+code);
 await form.locator('[name="code"]').fill(code);
 if(process.env.SCHOOL_QA_DIFF_TRACE){
  await page.evaluate(()=>{
   const original=window.SchoolDelta250.diff;window.__qaDefinitionDiff=[];
   window.SchoolDelta250.diff=function(...args){
    const changes=original.apply(this,args);
    if(changes.length>0&&window.__qaDefinitionDiff.length<12){
     const counts={};for(const c of changes){const path=c.path.map(p=>typeof p==='object'?'[]':p).join('.');counts[path]=(counts[path]||0)+1;}
     window.__qaDefinitionDiff.push({size:changes.length,paths:Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,18)});
    }
    return changes;
   };
  });
 }
 trace('filled unit form');
 await form.locator('button[type="submit"]').click();
 trace('submitted unit');
 const state=await page.waitForFunction(({code,generation})=>{
  const rows=(window.db.inventoryUnits292||[]).filter(r=>r.code===code),form=document.querySelector('#im681Unit');
  const ack=window.__schoolNativeSaveAck;
  if(ack?.generation>generation&&ack.ok&&ack.current&&rows.length===1&&!form?.getClientRects().length)return {id:rows[0].id,code,count:rows.length,generation:ack.generation,sequence:ack.seq};
  const error=document.getElementById('im292Error')?.textContent?.trim();
  if(form&&form.getAttribute('aria-busy')!=='true'&&error)return {error};
  if(window.__schoolNativeSaveFailed)return {error:ack?.message||'Native save failed'};
  return false;
 },{code,generation:before.generation},{timeout:300000});
 if(process.env.SCHOOL_QA_DIFF_TRACE)fs.writeFileSync(path.join(out,'definition-diff.json'),JSON.stringify(await page.evaluate(()=>window.__qaDefinitionDiff),null,2));
 const result=await state.jsonValue();fs.writeFileSync(path.join(out,'inventory-write.json'),JSON.stringify(result,null,2));
 assert(!result.error,result.error);
 return result;
}
module.exports={createUnit};
