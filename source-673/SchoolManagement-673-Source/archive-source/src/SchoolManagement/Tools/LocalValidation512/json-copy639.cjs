'use strict';
// Copy ordinary JSON trees without allocating one enormous serialized string.
// Long Base64 strings are immutable and may be shared; all objects/arrays
// are detached. Exotic values retain exactly the legacy JSON behavior.
function copyJson639(value, media723) {
 if(media723?.enabled())return media723.cloneJson(value);
 const unsupported = {};
 const active = new WeakSet();
 function visit(v) {
  if(v===null || typeof v==='string' || typeof v==='boolean')return v;
  if(typeof v==='number')return Number.isFinite(v)?(Object.is(v,-0)?0:v):null;
  if(typeof v!=='object')throw unsupported;
  if(active.has(v))throw unsupported;
  const proto=Object.getPrototypeOf(v),array=Array.isArray(v);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)throw unsupported;
  // Do not invoke a custom serializer or accessor during the fast path.
  if('toJSON' in v)throw unsupported;
  active.add(v);
  try {
   if(array){
    const result=new Array(v.length);
    for(let i=0;i<v.length;i++){
     const d=Object.getOwnPropertyDescriptor(v,String(i));
     if(!d||!Object.hasOwn(d,'value'))throw unsupported;
     const item=d.value;
     result[i]=item===undefined||typeof item==='function'||typeof item==='symbol'?null:visit(item);
    }
    return result;
   }
   const result={};
   for(const k of Object.keys(v)){
    const d=Object.getOwnPropertyDescriptor(v,k);
    if(!d||!Object.hasOwn(d,'value'))throw unsupported;
    const item=d.value;
    if(item===undefined||typeof item==='function'||typeof item==='symbol')continue;
    const copied=visit(item);
    if(k==='__proto__')Object.defineProperty(result,k,{value:copied,enumerable:true,configurable:true,writable:true});
    else result[k]=copied;
   }
   return result;
  }finally{active.delete(v);}
 }
 try{return visit(value);}catch(error){if(error!==unsupported)throw error;return JSON.parse(JSON.stringify(value));}
}
module.exports={copyJson639};
