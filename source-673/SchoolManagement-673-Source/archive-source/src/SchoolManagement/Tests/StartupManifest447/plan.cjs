'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
const planner=require('../../Resources/Raw/local-save-parts403.js').create({
 hash:text=>crypto.createHash('sha256').update(text).digest('hex'),streamJournal408:true,retainLargeParts409:true
});
(async()=>{
 const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 const database=input.database;
 if(input.edit)database.settings.counter=Number(database.settings.counter||0)+1;
 if(input.editStudent)database.students[0].name='Changed synthetic student';
 if(input.editAttachment)database.studentAttachments292[0].status='approved';
 const prepared=await planner.prepare(database,input.seed.manifest);
 const request={version:1,requestId:'STARTUP447-'+crypto.randomUUID(),baseSha:input.seed.receipt.sha,changes:prepared.changes};
 fs.writeFileSync(process.argv[3],JSON.stringify({request,changedBytes:prepared.changedBytes,manifest:prepared.manifest,database}));
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
