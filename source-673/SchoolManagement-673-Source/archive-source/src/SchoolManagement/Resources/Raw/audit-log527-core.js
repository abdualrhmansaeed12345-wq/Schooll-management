(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolAuditLog527=api;})(typeof window==='undefined'?globalThis:window,function(root){'use strict';
const D=typeof module==='object'&&module.exports?require('./operation-delta250.js'):root.SchoolDelta250;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??'');
function sha256(text){
  function rr(x,n){return(x>>>n)|(x<<(32-n));}
  const K=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298];
  let s=unescape(encodeURIComponent(String(text))),l=s.length,words=[],i,j;
  for(i=0;i<l;i++)words[i>>2]|=s.charCodeAt(i)<<(24-(i%4)*8);
  words[l>>2]|=0x80<<(24-(l%4)*8);words[((l+8>>6)<<4)+15]=l*8;
  let H=[1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225],w=new Array(64);
  for(i=0;i<words.length;i+=16){let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h0=H[7];
    for(j=0;j<64;j++){if(j<16)w[j]=words[i+j]|0;else{let x=w[j-15],y=w[j-2],s0=rr(x,7)^rr(x,18)^(x>>>3),s1=rr(y,17)^rr(y,19)^(y>>>10);w[j]=(w[j-16]+s0+w[j-7]+s1)|0;}
      let S1=rr(e,6)^rr(e,11)^rr(e,25),ch=(e&f)^(~e&g),t1=(h0+S1+ch+K[j]+w[j])|0,S0=rr(a,2)^rr(a,13)^rr(a,22),maj=(a&b)^(a&c)^(b&c),t2=(S0+maj)|0;
      h0=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;
    }
    H[0]=(H[0]+a)|0;H[1]=(H[1]+b)|0;H[2]=(H[2]+c)|0;H[3]=(H[3]+d)|0;H[4]=(H[4]+e)|0;H[5]=(H[5]+f)|0;H[6]=(H[6]+g)|0;H[7]=(H[7]+h0)|0;
  }
  return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}

function secret(value){if(!value||typeof value!=='object')return false;return Object.entries(value).some(([key,v])=>/^(password|temporaryPassword|passwordHash|passwordSalt|syncToken|fixedSecurityCode|otpSecret|resetToken|activationToken)$/i.test(key)&&v!=null&&!['***','••••','محجوب','[REDACTED]'].includes(v)||secret(v));}
function payloads(row){if(typeof row.dataJson527==='string'){if(row.dataJson527.length>65536)throw Error('حجم بيانات التدقيق أكبر من الحد المسموح.');let value;try{value=JSON.parse(row.dataJson527);}catch{throw Error('نص بيانات التدقيق غير صالح.');}if(!D.equal(value,row.data))throw Error('بيانات التدقيق لا تطابق نصها الأصلي.');return[row.dataJson527];}
 const values=[JSON.stringify(row.data)],account=['إنشاء حساب مستخدم','تعديل دورة حياة حساب'].includes(row.action);
 if(account){const keys=['userId','username','role','branchId','status','securityChanged'];if(Object.keys(row.data||{}).every(k=>keys.includes(k)))values.push(JSON.stringify(Object.fromEntries(keys.filter(k=>Object.hasOwn(row.data,k)).map(k=>[k,row.data[k]]))));}
 return values;}
function validate(input){const {before,after,actor,changes}=input;
 for(const extension of [false,true]){const path=extension?['v12','auditLog']:['auditLog'],selected=changes.filter(c=>path.every((p,i)=>c.path?.[i]===p));if(!selected.length)continue;
 const prior=rows(extension?before.v12:before,'auditLog'),next=rows(extension?after.v12:after,'auditLog'),old=new Map(prior.map(r=>[String(r.id),r])),byId=new Map(next.map(r=>[String(r.id),r]));if(old.size!==prior.length||byId.size!==next.length)throw Error('معرف سجل التدقيق مكرر.');
 for(const [id,row]of old)if(!byId.has(id)||!D.equal(byId.get(id),row))throw Error('سجل التدقيق السابق ثابت ولا يمكن حذفه أو تعديله.');
 const fresh=next.filter(r=>!old.has(String(r.id)));if(fresh.length>1000)throw Error('قسّم إدخالات التدقيق الجديدة إلى دفعات أصغر.');
 for(const c of selected){if(c.ensureCollection===true||c.path.length===path.length&&!c.beforeExists&&c.afterExists&&Array.isArray(c.after)&&!c.after.length)continue;const key=c.path[path.length];if(c.path.length!==path.length+1||!key||typeof key!=='object'||c.beforeExists||c.afterExists!==true||!fresh.some(r=>same(r.id,key.id)&&D.equal(r,c.after)))throw Error('التدقيق يقبل إضافة سجل مستقل فقط.');}
 const known=new Set(prior.map(r=>r.integrityHash).filter(Boolean)),hashes=new Set(known),fields=new Set(['id','time','action','userId','userName','username','role','data','previousHash','integrityHash','dataJson527']);if(!prior.length)known.add('GENESIS');
 for(const row of fresh){if(!row||!['string','number'].includes(typeof row.id)||!String(row.id).length||String(row.id).length>200||Object.keys(row).some(k=>!fields.has(k))||!Number.isFinite(Date.parse(row.time))||typeof row.action!=='string'||!row.action.trim()||row.action.length>500||!row.data||typeof row.data!=='object'||Array.isArray(row.data)||secret(row.data)||!actor||!same(row.userId,actor.id)||row.username!==String(actor.username||'system')||row.role!==String(actor.role||'system')||row.userName!==String(actor.name||actor.username||'system'))throw Error('سجل التدقيق لا يطابق المنفذ أو بنيته أو يحتوي بيانات دخول.');
 if(!/^[a-f0-9]{64}$/.test(row.integrityHash||'')||hashes.has(row.integrityHash)||!payloads(row).some(data=>sha256(row.previousHash+'|'+row.time+'|'+row.username+'|'+row.action+'|'+data)===row.integrityHash))throw Error('بصمة سجل التدقيق غير صحيحة أو مكررة.');hashes.add(row.integrityHash);}
 for(const row of fresh)if(['إنشاء حساب مستخدم','تعديل دورة حياة حساب'].includes(row.action)){
  const id=row.data.userId,target=rows(after,'users').find(u=>same(u.id,id)),audits=rows(after.v12,'accountAudit292').filter(r=>same(r.targetUserId,id)&&same(r.actorId,actor.id)&&same(r.after?.username,row.data.username)&&same(r.after?.role,row.data.role)&&Math.abs(Date.parse(r.at)-Date.parse(row.time))<=30000);
  if(!target||!same(target.username,row.data.username)||!same(target.role,row.data.role)||!audits.length||row.action==='إنشاء حساب مستخدم'&&!audits.some(r=>r.action==='create'))throw Error('تدقيق حساب الدخول يحتاج أصله وتدقيقه المعتمد في المعاملة نفسها.');
 }
 const waiting=fresh.slice();while(waiting.length){const i=waiting.findIndex(r=>known.has(r.previousHash));if(i<0)throw Error('سلسلة التدقيق لا ترتبط بسجل سابق موثق.');known.add(waiting.splice(i,1)[0].integrityHash);}
 }
}
return{sha256,validate};});
