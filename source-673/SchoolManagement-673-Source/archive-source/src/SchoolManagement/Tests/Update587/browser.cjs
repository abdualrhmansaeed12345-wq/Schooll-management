'use strict';
const {spawn}=require('node:child_process');
const {mkdtemp,rm}=require('node:fs/promises');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'../..');
const sources=require('../../Tools/LocalValidation512/sources512.json').sources.map(s=>s.path);
const scripts=[...sources,'Resources/Raw/finance-ui.js','Resources/Raw/purchase-payments-v34.js'];
const data=require('../Sync445/year-fixture.cjs').fixture();
data.bookPurchases.push({...structuredClone(data.bookPurchases[0]),id:'P587',number:'SECOND',date:'2026-10-02'});
data.financialAccounts[0].openingBalance=20000;
async function exercise(single){
 const directory=await mkdtemp(path.join(os.tmpdir(),'finance-ui-'));
 const html='<main id="content"></main><pre id="result"></pre>'+scripts.map((file,i)=>'<script src="/script/'+i+'"></script>').join('')+'<script>'+setup.toString()+';setup('+JSON.stringify(data)+','+single+');</script>';
 function setup(db,single){
   const output=document.querySelector('#result');
   window.addEventListener('error',e=>output.textContent=e.message);
   window.db=db;window.currentUser=db.users[0];window.SchoolPortalCore={...window.SchoolPortalCore,today:()=>'2026-10-25'};
   window.SchoolWorkspaceCore={admin:()=>true};window.saveDb=()=>true;
   window.setContent=(title,body)=>document.querySelector('#content').innerHTML=body;
   SchoolFinance.open('payment');
   function select(id,value){const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));}
   select('sfPaymentKind','schoolPurchase');select('sfSupplier583','SUP1');
   if(single)select('sfPurchase','P445');
   document.getElementById('sfAmount').value=single?3500:6500;
   document.getElementById('sfForm').requestSubmit();
   setTimeout(()=>{output.textContent=JSON.stringify({paid:db.bookPurchases.map(p=>p.paid),error:document.getElementById('sfError')?.textContent||''});},100);
 }
 const server=http.createServer((req,res)=>{
   if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);}
   const match=/^\/script\/(\d+)$/.exec(req.url);
   if(!match||!scripts[match[1]]){res.statusCode=404;return res.end();}
   res.setHeader('Content-Type','text/javascript; charset=utf-8');fs.createReadStream(path.join(root,scripts[match[1]])).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
   const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--user-data-dir='+directory,'--virtual-time-budget=2500','--dump-dom','http://127.0.0.1:'+server.address().port]);
   let output='';chrome.stdout.on('data',b=>output+=b);chrome.stderr.resume();
   await new Promise((resolve,reject)=>{chrome.on('error',reject);chrome.on('close',code=>code?reject(Error('Chrome exit '+code)):resolve());});
   const result=/<pre id="result">([^<]*)<\/pre>/.exec(output)?.[1];
   assert.deepEqual(JSON.parse(result),{paid:single?[3500,0]:[5000,1500],error:''});
 }finally{server.close();await rm(directory,{recursive:true,force:true});}
}
(async()=>{await exercise(true);await exercise(false);console.log('Both supplier payment form paths passed');})().catch(err=>{console.error(err);process.exitCode=1;});
