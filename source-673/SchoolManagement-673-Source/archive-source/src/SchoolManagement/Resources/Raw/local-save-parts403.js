/* Local SQLite save planning only. Never a server operation or a durable ACK. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolLocalSaveParts403=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const pageSize=128,containers=new Set(['settings','v12','_localSync302','baseDatabase','database','_localSyncV2','attachmentFiles748']);
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));
function invalid(message,code='LOCAL_PARTS_INVALID'){return Object.assign(Error(message),{code});}
function safePath(path){if(path.length>20||path.some(key=>typeof key!=='string'||!key.length||key.length>256||['__proto__','constructor','prototype'].includes(key)))throw invalid('Invalid local save path.');}
const journalPath648=path=>path.length===2&&(path[0]==='_localSyncAck317'&&['operations','groups'].includes(path[1])||path[0]==='_localSync302'&&path[1]==='changes');
function create({journalMedia648=false,journalPayload650=false,hash,maxEntries=65536,maxChangedBytes=32*1024*1024,maxPartBytes=16*1024*1024,hashConcurrency=1,streamJournal408=false,retainLargeParts409=false}={}){
 if(typeof hash!=='function')throw invalid('A SHA-256 implementation is required.');
 for(const limit of [maxEntries,maxChangedBytes,maxPartBytes])if(!Number.isSafeInteger(limit)||limit<1)throw invalid('Invalid local save limit.');
 if(!Number.isSafeInteger(hashConcurrency)||hashConcurrency<1||hashConcurrency>8)throw invalid('Invalid local hash concurrency.');
 const encoder=new TextEncoder(),lazy723=()=>globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723:null;
 const slice725=(value,start,end)=>globalThis.SchoolLazyRecords725?.isArray(value)?globalThis.SchoolLazyRecords725.readSlice(value,start,end):value.slice(start,end);
 const containers408=streamJournal408?new Set([...containers,'_localSyncAck317']):containers;
 async function prepare(database,previous=null,{onHashedPages725}={}){
  if(!plain(database))throw invalid('The local database must be an object.');
  if(onHashedPages725!==undefined&&typeof onHashedPages725!=='function')throw invalid('Invalid local hash progress callback.');
  const prior=new Map(),entries=[],changes=previous?[]:null,active=new WeakSet();let entryCount=0,changedBytes=0;
  if(previous){if(previous.version!==1||!Array.isArray(previous.entries)||previous.entries.length>maxEntries)throw invalid('Invalid local save manifest.');
   for(const entry of previous.entries){if(!entry||!Array.isArray(entry.path))throw invalid('Invalid local save manifest path.');safePath(entry.path);const key=JSON.stringify(entry.path);if(prior.has(key))throw invalid('Duplicate local save manifest path.');
    if(entry.kind==='object'){if(!Array.isArray(entry.children)||new Set(entry.children).size!==entry.children.length)throw invalid('Invalid local container.');for(const child of entry.children)safePath(entry.path.concat(child));}
    else if(entry.kind==='array'){if(!Number.isSafeInteger(entry.count)||entry.count<0||!Array.isArray(entry.parts)||entry.parts.length!==Math.ceil(entry.count/pageSize)||entry.parts.some(sha=>!/^[a-f0-9]{64}$/.test(sha)))throw invalid('Invalid local array manifest.');
     if(entry.storedParts725!==undefined&&(!Array.isArray(entry.storedParts725)||entry.storedParts725.length!==entry.parts.length||entry.storedParts725.some(sha=>sha!==null&&!/^[a-f0-9]{64}$/.test(sha))))throw invalid('Invalid stored-page provenance.');
     if(entry.media617!==undefined){if(entry.path.length!==1||entry.path[0]!=='studentAttachments292'||!Array.isArray(entry.media617)||entry.media617.length!==entry.parts.length)throw invalid('Invalid attachment manifest.');for(const refs of entry.media617){if(!Array.isArray(refs)||refs.length>pageSize*2)throw invalid('Invalid attachment references.');const seen=new Set();for(const ref of refs){if(!Array.isArray(ref)||ref.length!==3||typeof ref[0]!=='string'||ref[0].length>256||!['data','dataUrl'].includes(ref[1])||!/^[a-f0-9]{64}$/.test(ref[2]))throw invalid('Invalid attachment reference.');const key=JSON.stringify(ref.slice(0,2));if(seen.has(key))throw invalid('Duplicate attachment reference.');seen.add(key);}}}
     if(entry.journalMedia648!==undefined){if(!journalPath648(entry.path)||!Array.isArray(entry.journalMedia648)||entry.journalMedia648.length!==entry.parts.length)throw invalid('Invalid journal media manifest.');for(const refs of entry.journalMedia648){if(!Array.isArray(refs)||refs.length>4096)throw invalid('Invalid journal media references.');const seen=new Set();for(const ref of refs){if(!Array.isArray(ref)||ref.length!==2||!Array.isArray(ref[0])||ref[0].length<1||ref[0].length>48||ref[0].some(k=>typeof k!=='string'||k.length>256||['__proto__','constructor','prototype'].includes(k))||!/^[a-f0-9]{64}$/.test(ref[1]))throw invalid('Invalid journal media reference.');const key=JSON.stringify(ref[0]);if(seen.has(key))throw invalid('Duplicate journal media reference.');seen.add(key);}}}
    }
    else if(entry.kind!=='value'||!/^[a-f0-9]{64}$/.test(entry.hash))throw invalid('Invalid local value manifest.');prior.set(key,entry);
   }
   if(prior.get('[]')?.kind!=='object')throw invalid('Missing local manifest root.');
  }
  function remember(entry){entryCount+=1+(entry.parts?.length||0);if(entryCount>maxEntries)throw invalid('Local save manifest limit exceeded.','LOCAL_PARTS_LIMIT');entries.push(entry);}
  function assertWritablePart(json){if(encoder.encode(json).length>maxPartBytes)throw invalid('Local save part limit exceeded.','LOCAL_PARTS_LIMIT');}
  function serialized(value,retained=false){const json=lazy723()?lazy723().stringify(value):JSON.stringify(value);if(json===undefined)throw invalid('Unsupported local save value.');if(!retained)assertWritablePart(json);return json;}
  async function digest(json){const result=await hash(json);if(!/^[a-f0-9]{64}$/.test(result))throw invalid('Invalid SHA-256 result.');return result;}
  function charge(bytes){changedBytes+=bytes;if(changedBytes>maxChangedBytes)throw invalid('Local save change limit exceeded.','LOCAL_PARTS_LIMIT');}
  function emit(change,reserved=0){if(typeof change.json==='string'){assertWritablePart(change.json);if(lazy723()?.hasMarkers(change.json))change.reuseLazy723=true;}charge(encoder.encode(JSON.stringify(change)).length-reserved);changes.push(change);}
  // Only reuse a verified body at the identical path of a retained journal page.
  async function journalRefs648(rows){const refs=[],hashes=new Map();let overflow=false;async function walk(v,path){if(overflow||path.length>48)return;if(typeof v==='string'&&(v.startsWith('data:')&&v.includes(';base64,')||journalPayload650&&path.at(-1)==='payloadJson'&&v.length>=65536)){if(refs.length>=4096){overflow=true;return;}let sha=hashes.get(v);if(!sha){sha=await digest(v);hashes.set(v,sha);}refs.push([path,sha]);return;}if(v&&typeof v==='object')for(const key of Object.keys(v)){if(key.length>256||['__proto__','constructor','prototype'].includes(key))continue;const ref=lazy723()?.reference(v,key);if(ref){if(refs.length>=4096){overflow=true;return;}refs.push([path.concat(key),ref.marker.$schoolLazyBlob723]);}else await walk(v[key],path.concat(key));}}await walk(rows,[]);return overflow?[]:refs;}
  function compactJournal648(rows,previous,current){const prior=new Map(previous.map(([p,h])=>[JSON.stringify(p),h])),reusable=new Map(current.filter(([p,h])=>prior.get(JSON.stringify(p))===h).map(([p,h])=>[JSON.stringify(p),h]));if(!reusable.size)return null;function walk(v,path){if(typeof v==='string'){const sha=reusable.get(JSON.stringify(path));return sha?{$schoolReuseJournalBlob648:sha}:v;}if(Array.isArray(v))return v.map((x,i)=>walk(x,path.concat(String(i))));if(plain(v))return Object.fromEntries(Object.keys(v).map(k=>[k,walk(v[k],path.concat(k))]));return v;}return JSON.stringify(walk(rows,[]));}
  async function visit(value,path,write){
   safePath(path);const old=prior.get(JSON.stringify(path)),container=plain(value)&&(!path.length||containers408.has(path.at(-1)));
   if(container){
    if(active.has(value))throw invalid('Circular local save input.');active.add(value);
    const children=Object.keys(value).filter(key=>value[key]!==undefined&&typeof value[key]!=='function'&&typeof value[key]!=='symbol');
    for(const child of children)safePath(path.concat(child));remember({path,kind:'object',children});
    const direct=write&&old?.kind==='object';
    if(write&&!direct)emit({path,kind:'replace',json:serialized(value)});
    for(const key of children)await visit(value[key],path.concat(key),direct);
    if(direct)for(const key of old.children)if(!children.includes(key))emit({path:path.concat(key),kind:'delete'});
    active.delete(value);return;
   }
   if(Array.isArray(value)){
    if(entryCount+1+Math.ceil(value.length/pageSize)>maxEntries)throw invalid('Local save manifest limit exceeded.','LOCAL_PARTS_LIMIT');
    const record725=globalThis.SchoolLazyRecords725?.state(value),dirty725=new Set(record725?.dirtyPages||[]),storedParts725=[];
    const canReuse725=at=>!!record725&&old?.kind==='array'&&!dirty725.has(at)&&record725.parts[at]===old.storedParts725?.[at]&&Math.min(pageSize,value.length-at*pageSize)===Math.min(pageSize,old.count-at*pageSize);
    const parts=[],pages=[],media617=[],journalRefsByPage648=[];const journalPage648=journalMedia648&&journalPath648(path);const attachmentMedia617=streamJournal408&&path.length===1&&path[0]==='studentAttachments292';let reserved=0;for(let index=0;index<Math.ceil(value.length/pageSize);){
     // WebCrypto crosses a native boundary. Keep a small bounded batch in
     // flight instead of paying that round trip for every historical page.
     while(index<Math.ceil(value.length/pageSize)&&canReuse725(index)){parts.push(old.parts[index]);storedParts725.push(record725.parts[index]);if(attachmentMedia617)media617.push(old.media617?.[index]||[]);if(journalPage648)journalRefsByPage648.push(old.journalMedia648?.[index]||[]);index++;}if(index>=Math.ceil(value.length/pageSize))break;
     const batch=[];let batchBytes=0;
     // A full native save can already contain a historical page larger than
     // the partial-write limit. Hashing it must not prevent all future partial
     // saves. It may be retained unchanged; sending it still obeys the limit.
     do{const at=index++,json=serialized(slice725(value,at*pageSize,(at+1)*pageSize),retainLargeParts409);batchBytes+=json.length*2;batch.push({index:at,json});}
     while(index<Math.ceil(value.length/pageSize)&&!canReuse725(index)&&batch.length<hashConcurrency&&batchBytes<1024*1024);
     const hashes=await Promise.all(batch.map(page=>digest(page.json)));
     // Report only completed, validated SHA batches. Reads, retained pages and
     // rejected digests must not renew a background save's idle deadline.
     if(onHashedPages725)onHashedPages725(batch.length);
     for(let at=0;at<batch.length;at++){
      const page=batch[at],sha=hashes[at];parts.push(sha);storedParts725.push(record725&&old?.parts?.[page.index]===sha?old.storedParts725?.[page.index]||null:null);
      const changed=old?.parts?.[page.index]!==sha;
      let refs=[],priorRefs=attachmentMedia617&&Array.isArray(old?.media617?.[page.index])?old.media617[page.index]:[];
      if(attachmentMedia617){
       if(!changed&&priorRefs.length)refs=priorRefs;
       else{
        const rows=slice725(value,page.index*pageSize,(page.index+1)*pageSize),bodyHashes=new Map();
        for(const row of rows)if(typeof row?.id==='string')for(const field of ['data','dataUrl']){
         const ref=lazy723()?.reference(row,field);if(ref){refs.push([row.id,field,ref.marker.$schoolLazyBlob723]);continue;}const body=row[field];if(typeof body==='string'&&body.startsWith('data:')&&body.includes(';base64,')){let sha=bodyHashes.get(body);if(!sha){sha=await digest(body);bodyHashes.set(body,sha);}refs.push([row.id,field,sha]);}
        }
       }
       media617.push(refs);
      }
      const priorJournal648=journalPage648?(old?.journalMedia648?.[page.index]||[]):[];let currentJournal648=[];
      if(journalPage648){currentJournal648=!changed?priorJournal648:await journalRefs648(slice725(value,page.index*pageSize,(page.index+1)*pageSize));journalRefsByPage648.push(currentJournal648);}
      if(write&&old?.kind==='array'&&changed){
       const hasLazy723=lazy723()?.hasMarkers(page.json)===true;let outgoing=hasLazy723?{...page,reuseLazy723:true}:page;
       // Keep exact bodies already stored for this attachment and field out
       // of the changed page. New/changed files always retain their raw bytes.
       if(!hasLazy723&&attachmentMedia617&&priorRefs.length){
        const prior=new Map(priorRefs.map(([id,field,sha])=>[JSON.stringify([id,field]),sha]));
        const current=new Map(refs.map(([id,field,sha])=>[JSON.stringify([id,field]),sha]));
        const compact=slice725(value,page.index*pageSize,(page.index+1)*pageSize).map(row=>{
         if(!row||typeof row.id!=='string')return row;
         const result={...row};for(const field of ['data','dataUrl']){const key=JSON.stringify([row.id,field]),sha=current.get(key);
          if(sha&&prior.get(key)===sha)result[field]={$schoolReuseBlob617:sha};
         }return result;
        });
        const compactJson=JSON.stringify(compact);
        // A small reference-only update is useful even below the old 8 MiB
        // threshold. Keep the original wire page for genuinely tiny bodies.
        if(compactJson.length+64<page.json.length)outgoing={index:page.index,json:compactJson,reuseMedia617:true};
       }
       if(!hasLazy723&&journalPage648&&priorJournal648.length){const compact=compactJournal648(slice725(value,page.index*pageSize,(page.index+1)*pageSize),priorJournal648,currentJournal648);if(compact&&compact.length+64<page.json.length)outgoing={index:page.index,json:compact,reuseJournalMedia648:true};}
       assertWritablePart(outgoing.json);const bytes=encoder.encode(JSON.stringify(outgoing)).length;charge(bytes);reserved+=bytes;pages.push(outgoing);
      }
     }
    }
    remember({path,kind:'array',count:value.length,parts,...(record725&&storedParts725.some(Boolean)?{storedParts725}:{}),...(attachmentMedia617?{media617}: {}),...(journalPage648?{journalMedia648:journalRefsByPage648}:{})});
    if(write){if(old?.kind!=='array')emit({path,kind:'replace',json:serialized(value)});else if(pages.length||old.count!==value.length)emit({path,kind:'array',beforeCount:old.count,count:value.length,pages},reserved);}return;
   }
   const json=serialized(value,retainLargeParts409),sha=await digest(json);remember({path,kind:'value',hash:sha});
   if(write&&(old?.kind!=='value'||old.hash!==sha))emit({path,kind:'replace',json});
  }
  await visit(database,[],!!previous);
  return{manifest:{version:1,entries},changes,changedBytes};
 }
 return{prepare};
}
return{create,pageSize};
});
