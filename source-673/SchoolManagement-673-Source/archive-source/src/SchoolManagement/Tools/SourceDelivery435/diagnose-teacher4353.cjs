'use strict';
// Read-only account parity check. Never print credential fields or send login requests.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),cp=require('node:child_process'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const root=path.resolve(__dirname,'../..');
function inside(p){const target=path.resolve(root,p);if(!target.startsWith(root+path.sep))throw Error('Outside project');return target;}
const code=JSON.parse(fs.readFileSync(inside('school-connection.public.json'),'utf8').replace(/^\uFEFF/,'' )).schoolId;
if(!/^SCH-[A-Z2-9]{6,24}$/.test(code))throw Error('School identity invalid');
let db;
try{
 db=new DatabaseSync(inside('bin/Release/net10.0-windows10.0.19041.0/win-x64/publish/SchoolData/school-management-v1393.db3'),{readOnly:true});db.exec('PRAGMA query_only=ON;BEGIN');
 const row=db.prepare('SELECT school_id,payload_json FROM workspace_snapshot WHERE is_demo=0 ORDER BY sequence DESC LIMIT 1').get();if(!row)throw Error('No official snapshot');
 const parse=b=>JSON.parse(typeof b==='string'?b:Buffer.from(b).toString('utf8')),env=parse(row.payload_json),raw=env.database||env;let bytes=0;
 function expand(v){if(!v||typeof v!=='object')return v;if(v.$schoolPart311){const p=db.prepare('SELECT bytes,data_gzip FROM workspace_parts311 WHERE sha256=?').get(v.$schoolPart311);if(!p||p.bytes>8*1024*1024||(bytes+=Number(p.bytes))>32*1024*1024)throw Error('Part limit');return expand(parse(zlib.gunzipSync(Buffer.from(p.data_gzip),{maxOutputLength:8*1024*1024})));}if(v.$schoolArray311)return v.$schoolArray311.flatMap(k=>expand({$schoolPart311:k}));if(Array.isArray(v))return v.map(expand);return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,expand(x)]));}
 const users=expand(raw.users)||[],pending=expand(raw._localSyncAck317)||{},tenant=expand(raw.v12?.tenant)||{};db.exec('ROLLBACK');db.close();db=null;
 const connection=fs.readFileSync(inside('artifacts/LocalHost435/'+code+'/database.private'),'utf8').trim();
 const properties=Object.fromEntries(connection.split(';').filter(Boolean).map(p=>{const i=p.indexOf('=');return[p.slice(0,i).trim().toLowerCase(),p.slice(i+1).trim()];}));
 const psql=inside('Dependencies/PostgreSQL/bin/psql.exe');
 const sql="BEGIN READ ONLY; SELECT COALESCE(json_agg(json_build_object('username',username_normalized,'active',active,'salt',password_salt,'hash',password_hash,'user',payload)),'[]'::json) FROM school_accounts WHERE school_id='"+code+"'; ROLLBACK;";
 const out=cp.spawnSync(psql,['-X','-w','-q','-t','-A','-h',properties.host,'-p',properties.port,'-U',properties.username||properties['user id'],'-d',properties.database,'-c',sql],{encoding:'utf8',windowsHide:true,timeout:20000,maxBuffer:8*1024*1024,env:{...process.env,PGPASSWORD:properties.password,PGCLIENTENCODING:'UTF8'}});
 if(out.status!==0)throw Error('Read-only server comparison unavailable');
 const server=JSON.parse(out.stdout.trim()),index=new Map(server.map(u=>[String(u.username).trim().toLowerCase(),u]));
 const counts=rows=>rows.reduce((a,u)=>{const k=String(u.role||'unknown');a[k]=(a[k]||0)+1;return a;},{});
 const mismatches=[];let matched=0;for(const u of users){const key=String(u.username||'').trim().toLowerCase(),r=index.get(key),f={id:String(u.id),role:u.role,activeLocal:u.active!==false&&!u.deletedAt,serverFound:!!r};if(r){f.activeServer=r.active;f.sameSalt=String(u.passwordSalt||'')===r.salt;f.sameHash=String(u.passwordHash||'')===r.hash;f.serverKdf=r.hash.startsWith('PBKDF2-')?'PBKDF2':'legacy';f.localKdf=String(u.passwordHash||'').startsWith('PBKDF2-')?'PBKDF2':u.passwordAlgorithm||'legacy';f.staffLink=!!(u.staffId||u.teacherId);if(f.sameHash&&f.sameSalt&&f.activeLocal===r.active){matched++;continue;}}mismatches.push(f);}
 const ops=pending.operations||[];const report={checkedUtc:new Date().toISOString(),schoolId:code,readOnly:true,localSchoolMatches:row.school_id===code,localRevision:tenant.revision,localAccountCount:users.length,serverAccountCount:server.length,localRoles:counts(users),serverRoles:counts(server.map(x=>x.user)),exactCredentialMatches:matched,mismatches,operationStates:ops.reduce((a,o)=>(a[o.status]=(a[o.status]||0)+1,a),{}),failedOperationCodes:ops.filter(o=>o.status==='Failed').map(o=>({code:o.errorCode||o.code||'',type:o.type||o.operationType||''})).slice(0,20),loginRequestsSent:false,passwordsLogged:false};
 fs.mkdirSync(inside('artifacts/TeacherSync4353'),{recursive:true});fs.writeFileSync(inside('artifacts/TeacherSync4353/ACCOUNT_PARITY.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(e){console.error(JSON.stringify({ok:false,code:e.code||e.name,message:e.message?.startsWith('Read-only')?e.message:'Account diagnosis failed without changes'}));process.exitCode=1;}finally{db?.close();}
