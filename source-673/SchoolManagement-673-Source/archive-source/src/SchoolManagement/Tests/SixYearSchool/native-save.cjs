'use strict';
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process'),{once}=require('node:events');
async function connect(page,executable,store,output) {
 fs.accessSync(executable,fs.constants.X_OK);
 const inFlight=new Map(),writes=[];
 async function commit(seq,generation){
  const get=(start,end)=>page.evaluate(({seq,generation,start,end})=>{
   const payload=window.v139NativeSavePayload406(seq,generation);
   return start===null?payload.length:payload.slice(start,end);
  },{seq,generation,start,end});
  const length=await get(null,null);
  if(!length)throw Error('Native request no longer owns a frozen payload.');
  const child=spawn(executable,['--ui-commit',store,String(seq)],{stdio:['pipe','pipe','pipe']});
  const done=once(child,'close');let stdout='',stderr='';
  child.stdout.setEncoding('utf8').on('data',data=>{stdout+=data;});
  child.stderr.setEncoding('utf8').on('data',data=>{stderr=(stderr+data).slice(-1800);});
  child.stdin.on('error',()=>{});
  try{
   for(let at=0;at<length;at+=131072){
    const part=await get(at,at+131072);
    if(part.length!==Math.min(131072,length-at))throw Error('Native packet changed during transfer.');
    if(!child.stdin.write(part))await Promise.race([once(child.stdin,'drain'),done.then(()=>{throw Error('SQLite writer exited before reading the complete packet.');})]);
   }
   child.stdin.end();
   const [code]=await done;if(code!==0)throw Error('SQLite writer failed. '+stderr.split('\n')[0]);
   const receipt=JSON.parse(stdout);
   if(String(receipt.sequence)!==String(seq)||!/^[0-9a-f]{64}$/.test(receipt.sha))throw Error('Invalid SQLite receipt.');
   writes.push({sequence:seq,generation,characters:length,sha:receipt.sha});
   fs.writeFileSync(path.join(output,'native-writes.json'),JSON.stringify(writes,null,2));
   return receipt;
  }finally{if(child.exitCode===null&&child.signalCode===null)child.kill();}
 }
 await page.exposeFunction('__qaCommitSchool',async(seq,generation)=>{
  if(!Number.isSafeInteger(seq)||seq<1||!Number.isSafeInteger(generation)||generation<1)throw Error('Invalid save generation.');
  const key=seq+'@'+generation;if(inFlight.has(key))return inFlight.get(key);
  const work=commit(seq,generation);inFlight.set(key,work);
  try{return await work;}finally{inFlight.delete(key);}
 });
 return writes;
}
function attach() {
 const original=window.SchoolAppHost.postMessage.bind(window.SchoolAppHost);
 window.SchoolAppHost.postMessage=command=>{
  original(command);
  const match=/^schoolapp:\/\/db-save\?seq=(\d+)&generation=(\d+)$/.exec(String(command));
  if(!match)return;
  const seq=Number(match[1]),generation=Number(match[2]);
  window.__qaCommitSchool(seq,generation).then(receipt=>window.v138NativeDbSaveComplete(seq,true,'',generation,receipt),
   error=>window.v138NativeDbSaveComplete(seq,false,String(error.message),generation));
 };
}
module.exports={connect,attach};
