'use strict';
const D=require('../../Resources/Raw/operation-delta250.js');
// Independent operations may insert identified top-level records in a different
// physical array order. Preserve exact row content, including ordered child arrays.
function compare(left,right){
 const collections=[],differences=[];
 function walk(a,b,p){
  if(D.equal(a,b))return;
  const isCollection=p.length===1||p.length===2&&p[0]==='v12';
  if(isCollection&&Array.isArray(a)&&Array.isArray(b)){
   const ids=v=>v.map(x=>x&&typeof x==='object'&&x.id!=null?String(x.id):null),ai=ids(a),bi=ids(b);
   const unique=ai.every(x=>x!==null)&&bi.every(x=>x!==null)&&new Set(ai).size===a.length&&new Set(bi).size===b.length;
   if(unique){
    const bm=new Map(b.map(x=>[String(x.id),x])),sameIds=a.length===b.length&&ai.every(id=>bm.has(id));
    const mismatchedIds=a.filter(x=>!D.equal(x,bm.get(String(x.id)))).map(x=>String(x.id));
    collections.push({path:p.join('.'),actualCount:a.length,expectedCount:b.length,uniqueIds:true,sameIds,exactRows:mismatchedIds.length===0,actualIds:ai,expectedIds:bi,mismatchedIds});
    if(!sameIds||mismatchedIds.length)differences.push(p.join('.'));return;
   }
  }
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
   for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
    if(Object.hasOwn(a,k)!==Object.hasOwn(b,k))differences.push([...p,k].join('.'));
    else walk(a[k],b[k],[...p,k]);
   }return;
  }
  differences.push(p.join('.'));
 }
 walk(left,right,[]);
 const businessDifferences=D.diff(right,left);
 return {equal:differences.length===0&&businessDifferences.length===0,differences,businessDifferences,collections};
}
module.exports=compare;
