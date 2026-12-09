'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts/InvoiceSave500'),before=path.join(area,'Before'),out=path.join(area,'ProfileSource');
fs.mkdirSync(before,{recursive:true});fs.mkdirSync(out,{recursive:true});
const names=['SchoolSqliteWorkspaceStore.cs','SchoolSqliteWorkspaceStore.Parts403.cs','SchoolSqliteSyncOutbox.cs'];
const selected=new Set(['EncodePayload','CommitSnapshot403','SaveModernJournalPages408','PruneBlobs','PruneParts311','ConvertHistory','ExternalizeLegacyDocuments','ReclaimSpace311','SaveAckRows408']);
for(const name of names){const file=path.join(root,name),source=fs.readFileSync(file,'utf8');if(!fs.existsSync(path.join(before,name)))fs.copyFileSync(file,path.join(before,name));
 let result=source.replace(/((?:private|internal) static [^;{]+?\b(\w+)\([^;{]*?\)\s*\{)/g,(all,start,method)=>selected.has(method)?start+'\n        using var profile500 = new global::Profile500("'+method+'");':all);
 if(name.endsWith('.Parts403.cs'))result=result.replace('using var content = JsonDocument.Parse(projection(piece));','var projectionClock500=System.Diagnostics.Stopwatch.StartNew(); using var content = JsonDocument.Parse(projection(piece)); global::Profile500.Add("JournalProjection",projectionClock500.Elapsed.TotalMilliseconds);');
 if(name==='SchoolSqliteSyncOutbox.cs')result=result.replace('var id=StringValue(op,"operationId");var payload=', 'using var rowClock500 = new global::Profile500("OutboxRow"); var id=StringValue(op,"operationId");var payload=');
 fs.writeFileSync(path.join(out,name),result);
}
console.log('Synthetic profile uses instrumented copies only.');
