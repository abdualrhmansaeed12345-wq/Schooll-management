/* A fresh, verified Android workspace crosses the WebView boundary in UTF-8 blocks. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolWorkspaceTransfer721=api;
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const blockBytes=192*1024,encoder=new TextEncoder();
 // Server records were individually size- and hash-checked before parsing. The
 // remaining manifest metadata is also bounded. Never stringify the whole school.
 function* tokens(value){
  if(value===null||typeof value!=='object'){yield JSON.stringify(value);return;}
  if(Array.isArray(value)){
   yield '[';
   for(let i=0;i<value.length;i++){
    if(i)yield ',';
    const item=value[i];
    if(item&&typeof item==='object'&&Object.hasOwn(item,'id'))yield JSON.stringify(item);
    else yield* tokens(item===undefined?null:item);
   }
   yield ']';return;
  }
  yield '{';let first=true;
  for(const key of Object.keys(value)){
   const item=value[key];if(item===undefined)continue;
   if(!first)yield ',';first=false;
   yield JSON.stringify(key)+':';yield* tokens(item);
  }
  yield '}';
 }
 function create(database){
  const input=tokens(database);let remaining='',done=false;
  return {next(){
   if(done)return null;
   const bytes=new Uint8Array(blockBytes);let used=0;
   while(used<bytes.length){
    if(!remaining){const token=input.next();if(token.done){done=true;break;}remaining=token.value;}
    const part=encoder.encodeInto(remaining,bytes.subarray(used));used+=part.written;
    if(part.read<remaining.length){remaining=remaining.slice(part.read);break;}
    remaining='';
   }
   return used?bytes.subarray(0,used):null;
  }};
 }
 let active=null;
 function begin(id,database){
  if(active||!id||!database)throw Error('تعذر بدء نقل المدرسة إلى ذاكرة الجهاز.');
  active={id,input:create(database),offset:0,progress:Date.now(),packet:null,eof:false,failed:false};
  prepare(active);
 }
 function prepare(state){
  const bytes=state.input.next();
  if(!bytes){state.eof=true;return;}
  crypto.subtle.digest('SHA-256',bytes).then(hash=>{
   if(state!==active)return;
   const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
   const parts=[];
   for(let i=0;i<bytes.length;i+=8192)parts.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
   state.packet={value:hex+':'+btoa(parts.join('')),size:bytes.length};
  }).catch(()=>{state.failed=true;});
 }
 function take(id,offset){
  const state=active;
  if(!state||state.id!==id||offset!==state.offset||state.failed)return 'invalid';
  if(state.eof)return 'end:'+state.offset;
  if(!state.packet)return 'wait';
  const packet=state.packet;state.packet=null;state.offset+=packet.size;state.progress=Date.now();
  prepare(state);return packet.value;
 }
 function close(id){if(active?.id===id)active=null;}
 return {create,begin,take,close,lastProgress:id=>active?.id===id?active.progress:0};
});
