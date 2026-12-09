'use strict';
const assert=require('node:assert/strict');
// This function runs in Chromium and in Node against a freshly reopened native
// snapshot. Keep the digest sensitive to row order, nested values and media.
async function history(database) {
 const keys=['enrollments','studentAttachments292','grades','monthlyAssessments','attendanceLocks','staffAttendance','invoices','financialVouchers','openingBalances','payments','yearTransitions','v12.gradeSubmissions','v12.operationLedger','v12.journalEntries','v12.journalLines'];
 const hex=buffer=>Array.from(new Uint8Array(buffer),byte=>byte.toString(16).padStart(2,'0')).join('');
 const encoder=new TextEncoder(),digest=async text=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(text)));
 const result={};
 for(const key of keys){
  const rows=key.split('.').reduce((value,field)=>value?.[field],database);
  if(!Array.isArray(rows))throw Error('Historical collection missing: '+key);
  const pages=[];
  for(let i=0;i<rows.length;i+=128)pages.push(await digest(JSON.stringify(rows.slice(i,i+128))));
  result[key]={rows:rows.length,sha256:await digest(pages.join(''))};
 }
 return result;
}
function equal(before,after){
 for(const key of Object.keys(before))assert.deepEqual(after[key],before[key],'Historical data changed: '+key);
}
module.exports={history,equal};
if(require.main===module){
 const fs=require('node:fs');
 const [input,out]=process.argv.slice(2);
 history(JSON.parse(fs.readFileSync(input,'utf8'))).then(r=>fs.writeFileSync(out,JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
