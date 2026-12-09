'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),freezeSha=process.argv[2],runId=process.argv[3];
assert.equal(root.toLowerCase(),'d:\\schoolmanagement_475_full_source_20261102');
assert(/^[a-f0-9]{64}$/.test(freezeSha||''));assert(/^[a-z0-9-]{1,50}$/.test(runId||''));
const area=path.join(root,'artifacts/Update491/SyncRegression'),reportFile=path.join(area,'NODE_REGRESSION491-'+runId+'.json');
fs.mkdirSync(area,{recursive:true});assert(!fs.existsSync(reportFile),'Preserve existing regression evidence');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function frozen(){const r=cp.spawnSync(process.execPath,[path.join(root,'artifacts/Update491/product-source491.cjs'),'verify',freezeSha],{cwd:root,encoding:'utf8',windowsHide:true});assert.equal(r.status,0,r.stderr||r.stdout);}
const tests=['Tests/ShortSchoolLogin490/short-login.test.cjs','Tests/ShortSchoolLogin490/setup.test.cjs','Tests/ShortSchoolLogin490/legacy-context.test.cjs','Tests/FinanceAdmin490/calendar.test.cjs','Tests/FinanceAdmin490/mixed-queue.test.cjs','Tests/FinanceAdmin490/revalidate-ui.test.cjs','Tests/Finance489/installments.test.cjs'];
const evidence=path.join(area,'PREFLIGHT491-'+runId+'.json');
const jobs=[{name:'node-tests',args:['--test','--test-concurrency=1','--test-reporter=tap',...tests]},{name:'financial-rules',args:['Tests/SyncRegression491/financial-rules491.cjs','after',runId]},{name:'preflight',args:['Tests/FinanceAdmin490/preflight.cjs',evidence]}];
const referenced=[...tests,'Tests/FinanceCorrection490/cases.cjs','Tests/FinanceCorrection490/independent490.cjs','Tests/FinanceAdmin490/matrix.cjs','Tests/FinanceAdmin490/fixtures.cjs','Tests/FinanceAdmin490/preflight.cjs','Tests/SyncRegression491/financial-rules491.cjs'];
const before=Object.fromEntries(referenced.map(f=>[f,hash(path.join(root,f))]));frozen();
const report={version:491,runId,sourceFreezeSha256:freezeSha,syntheticOnly:true,productionTouched:false,startedUtc:new Date().toISOString(),testHashes:before,commands:[],complete:false};
for(const job of jobs){
 const log=path.join(area,runId+'-'+job.name+'491.log');assert(!fs.existsSync(log),'Preserve previous log');
 const r=cp.spawnSync(process.execPath,job.args,{cwd:root,encoding:'utf8',windowsHide:true,maxBuffer:32*1024*1024});
 fs.writeFileSync(log,(r.stdout||'')+(r.stderr||''),{flag:'wx'});
 const summary={name:job.name,args:job.args,exit:r.status,signal:r.signal,log,logSha256:hash(log)};
 if(job.name==='node-tests'){for(const k of ['tests','pass','fail','cancelled','skipped','todo']){const m=(r.stdout||'').match(new RegExp('^# '+k+' ([0-9]+)$','m'));if(m)summary[k]=Number(m[1]);}}
 else{const lines=(r.stdout||'').trim().split(/\r?\n/),last=lines[lines.length-1];try{summary.summary=JSON.parse(last);}catch{summary.summaryUnavailable=true;}}
 const detailFiles=job.name==='financial-rules'?['rules-after-'+runId+'490.json','cases-after-'+runId+'490.json'].map(f=>path.join(area,f)):job.name==='preflight'?[evidence]:[];
 summary.evidence=detailFiles.flatMap(file=>{if(!fs.existsSync(file)){assert.notEqual(r.status,0,'Successful child omitted its detailed evidence');return [];}return [{file,sha256:hash(file)}];});
 report.commands.push(summary);console.log(JSON.stringify(summary));fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');
}
frozen();assert.deepEqual(Object.fromEntries(referenced.map(f=>[f,hash(path.join(root,f))])),before,'Existing test source changed');
report.complete=report.commands.every(c=>c.exit===0);report.finishedUtc=new Date().toISOString();fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({complete:report.complete,evidence:reportFile,sourceFreezeSha256:freezeSha}));if(!report.complete)process.exitCode=1;
