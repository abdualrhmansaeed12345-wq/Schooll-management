(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSyncEndpoint=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const message='الاستضافة تعرض فحص متصفح (JavaScript/Cookies) بدلاً من بيانات المزامنة، وتمنع اتصال التطبيقات. استخدم رابط PHP على استضافة تسمح بـ API؛ تغيير HTTP إلى HTTPS لا يزيل هذا الحظر. بياناتك محفوظة محلياً.';
function normalize(value){const raw=String(value||'').trim().replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'');let u;try{u=new URL(raw);}catch(_){throw Error('أدخل رابط ملف المزامنة كاملاً، يبدأ بـ http:// أو https://');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password||/\s/.test(raw))throw Error('رابط المزامنة يجب أن يبدأ بـ http:// أو https:// دون مسافات أو بيانات دخول داخله.');let path;try{path=decodeURIComponent(u.pathname);}catch(_){throw Error('ترميز رابط المزامنة غير صحيح.');}if(/\.php[^/]+$/i.test(path))throw Error('يوجد نص زائد بعد .php في الرابط. انسخ رابط ملف PHP فقط دون الكلمات التالية له.');if(u.hash)throw Error('احذف الجزء الذي يبدأ بعلامة # من رابط المزامنة.');return raw;}
function blocked(text){const s=String(text||'').slice(0,20000);return /<\s*(?:html|script|body|!doctype)/i.test(s)&&(/(?:\/aes\.js|slowAES|__test=)/i.test(s)||/requires javascript to work|enable javascript and cookies|checking your browser/i.test(s));}
function assertResponse(text){if(blocked(text)){const e=Error(message);e.code='HOST_BROWSER_ONLY';throw e;}}
function parseResponse(text){
 assertResponse(text);const value=String(text||'').replace(/^\uFEFF/,'').trim();
 try{return JSON.parse(value);}catch(error){if(!(error instanceof SyntaxError))throw error;}
 const start=value.indexOf('{'),end=value.lastIndexOf('}');
 if(start>=0&&end>start){try{return JSON.parse(value.slice(start,end+1));}catch(error){if(!(error instanceof SyntaxError))throw error;}}
 throw Object.assign(Error('الخادم لم يرجع JSON صحيحاً.'),{code:'INVALID_SERVER_JSON'});
}
function decodeResponse434(input){
 if(!Array.isArray(input?.parts)||input.parts.some(part=>typeof part!=='string')||!Number.isSafeInteger(input.expectedLength)||input.expectedLength<0)throw Object.assign(Error('لم تكتمل استجابة المزامنة؛ أعد المحاولة.'),{code:'NATIVE_RESPONSE_INCOMPLETE'});
 const encoded=input.parts.join('');if(encoded.length!==input.expectedLength)throw Object.assign(Error('لم تكتمل استجابة المزامنة؛ أعد المحاولة.'),{code:'NATIVE_RESPONSE_INCOMPLETE'});
 let text;
 try{const binary=atob(encoded),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch(error){throw Object.assign(Error('ترميز استجابة المزامنة غير صالح.'),{code:'INVALID_SERVER_JSON'});}
 return parseResponse(text);
}
return {normalize,blocked,assertResponse,parseResponse,decodeResponse434,message};
});
