'use strict';
// Download only the official EDB binary archive; all output stays in this project.
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),crypto=require('node:crypto');
const {pipeline}=require('node:stream/promises'),{Transform}=require('node:stream');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'artifacts/Downloads435');
const url='https://get.enterprisedb.com/postgresql/postgresql-18.6-5-windows-x64-binaries.zip';
const expectedBytes=384620317,file=path.join(dir,'postgresql-18.6-5-windows-x64-binaries.zip');
function safeDirectory(p){let q=root;for(const s of path.relative(root,p).split(path.sep)){q=path.join(q,s);if(fs.existsSync(q)&&fs.lstatSync(q).isSymbolicLink())throw Error('Linked path rejected');}fs.mkdirSync(p,{recursive:true});}
(async()=>{safeDirectory(dir);if(fs.existsSync(file))throw Error('Archive already exists; verify it instead of overwriting.');
 const part=file+'.partial';if(fs.existsSync(part))throw Error('Partial archive exists; inspect before retry.');
 const response=await new Promise((resolve,reject)=>{const q=https.get(url,{timeout:25000},r=>resolve(r));q.on('timeout',()=>q.destroy(Error('Download connection timed out')));q.on('error',reject);});
 if(response.statusCode!==200||Number(response.headers['content-length'])!==expectedBytes){response.destroy();throw Error('Unexpected official archive response or length');}
 const hash=crypto.createHash('sha256');let bytes=0,last=0;const start=Date.now();
 const meter=new Transform({transform(chunk,encoding,done){bytes+=chunk.length;if(bytes>expectedBytes)return done(Error('Archive exceeded stated length'));hash.update(chunk);if(Date.now()-last>15000){console.log(JSON.stringify({phase:'official-download',receivedMiB:Math.floor(bytes/1048576),totalMiB:Math.ceil(expectedBytes/1048576)}));last=Date.now();}done(null,chunk);}});
 await pipeline(response,meter,fs.createWriteStream(part,{flags:'wx'}));if(bytes!==expectedBytes)throw Error('Incomplete archive');fs.renameSync(part,file);
 const report={sourcePage:'https://www.postgresql.org/download/windows/',publisherPage:'https://www.enterprisedb.com/download-postgresql-binaries',url,version:'18.6-5',bytes,sha256:hash.digest('hex'),seconds:Math.round((Date.now()-start)/1000),downloadedUtc:new Date().toISOString(),checksumKind:'computed locally, not a publisher signature'};
 fs.writeFileSync(file+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify({downloaded:true,...report}));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
