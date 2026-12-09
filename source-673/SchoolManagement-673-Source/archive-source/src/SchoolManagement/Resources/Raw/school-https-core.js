/* A failed certificate never selects another host. Only the saved school URL is used. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolHttpsCore=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
function recoveryCandidate(){return '';}
function ready(result){return !!(result&&result.ok===true&&result.multiTenant===true&&String(result.status||'').toUpperCase()==='READY'&&result.storageWritable===true);}
return{recoveryCandidate,ready};});
