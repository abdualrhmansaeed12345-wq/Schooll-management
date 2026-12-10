'use strict';
const assert=require('node:assert/strict');

async function checkCatalog(page){
 const catalog=await page.evaluate(()=>{
  const c=SchoolReportsCenter292;c.center();
  return c.visibleReports().map(({id,title,kind,category})=>({id,title,kind,category}));
 });
 assert(catalog.length>0);
 for(const row of catalog){
  try{
   const result=await page.evaluate(({id,kind})=>{
    const c=SchoolReportsCenter292,s=c.centerState;
    if(id==='academicRecord709'){
     const ref=c.academicReferences709()[0];
     if(ref)Object.assign(s,{recordYear709:String(ref.year.id),classId:String(ref.klass.id),recordMode709:'year'});
    }
    const before=document.querySelector('#content').firstElementChild;
    c.open(id);
    const content=document.querySelector('#content');
    return {changed:before!==content.firstElementChild,selected:s.selectedReportId,
     result:!!content.querySelector(kind==='base'?'.v55-reports':'#r292Result')};
   },row);
   assert.equal(result.selected,row.id);assert(result.changed&&result.result,JSON.stringify(result));
   if(row.id==='academicIncomplete')await page.waitForFunction(()=>document.querySelector('#r292Result table'));
   row.passed=true;
  }catch(error){row.passed=false;row.reason=String(error.message).slice(0,450);}
 }
 return catalog;
}
module.exports={checkCatalog};
