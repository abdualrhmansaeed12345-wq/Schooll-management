(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolStudentRegistrationSearchCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const normalize=value=>String(value??'').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/\u0640/g,'').replace(/[أإآٱ]/g,'ا').replace(/[ىۍې]/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+/g,' ').trim().toLowerCase();
function create(items=[]){
 const rows=items.map((item,index)=>{const fields=[item.name,item.studentNo,item.code,item.phone,item.className,item.label].map(normalize).filter(Boolean),text=fields.join(' '),tokens=[...new Set(fields.flatMap(value=>[value,...value.split(' ')]).filter(Boolean))];return{...item,__index:index,__text:text,__tokens:tokens};});
 const selectedById643=new Map(),byClass643=new Map();
 for(const row of rows){const id=String(row.student?.id??row.studentId??row.id),classId=String(row.classId);if(!selectedById643.has(id))selectedById643.set(id,row);let list=byClass643.get(classId);if(!list)byClass643.set(classId,list=[]);list.push(row);}
 const prefixes=new Map();function add(prefix,index){let list=prefixes.get(prefix);if(!list){list=[];prefixes.set(prefix,list);}if(list[list.length-1]!==index)list.push(index);}
 rows.forEach((row,index)=>row.__tokens.forEach(token=>{for(let length=1;length<=Math.min(4,token.length);length++)add(token.slice(0,length),index);}));
 function find(value,options={}){const query=normalize(value),limit=Math.max(1,Math.min(200,Number(options.limit)||50)),classId=String(options.classId??''),selectedId=String(options.studentId??'');if(selectedId){const one=selectedById643.get(selectedId);return one?[one]:[];}if(!query)return classId?(byClass643.get(classId)||[]).slice(0,limit):[];
  const terms=query.split(' ').filter(Boolean),lists=terms.map(term=>prefixes.get(term.slice(0,Math.min(4,term.length)))||[]).sort((a,b)=>a.length-b.length),seed=lists[0]||[];const out=[];
  for(const index of seed){const row=rows[index];if(classId&&String(row.classId)!==classId)continue;if(!terms.every(term=>row.__tokens.some(token=>token.startsWith(term))||row.__text.includes(term)))continue;out.push(row);if(out.length>=limit)break;}return out;
 }
 return{size:rows.length,find,suggest:value=>find(value,{limit:12})};
}
return{normalize,create};
});
