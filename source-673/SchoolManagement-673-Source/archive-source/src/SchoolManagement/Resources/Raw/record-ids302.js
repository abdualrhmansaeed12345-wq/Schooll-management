/* Numeric record IDs remain compatible with legacy forms and are independent across devices. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolRecordIds302=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
function next(rows=[]){let value;do{const words=new Uint32Array(2);if(!root.crypto?.getRandomValues)throw Error('تعذر إنشاء معرف آمن للسجل؛ أعد تشغيل التطبيق.');root.crypto.getRandomValues(words);value=1099511627776+(words[0]&0xfffff)*4294967296+words[1];}while(root.SchoolLazyRecords725?.isArray(rows)?root.SchoolLazyRecords725.hasId(rows,value):rows.some(row=>String(row?.id)===String(value)));return value;}
return{next};
});
