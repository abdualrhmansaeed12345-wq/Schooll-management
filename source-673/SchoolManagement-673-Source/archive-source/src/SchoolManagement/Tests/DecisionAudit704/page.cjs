const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {secondGrade}=require('./fixture.cjs');
const dir=process.argv[2],count=Number(process.argv[3]||5),raw=path.resolve(__dirname,'../../Resources/Raw');
execFileSync(process.execPath,[require.resolve('../Update688/page.cjs'),dir]);
const {db,up}=secondGrade(count);
const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const slice=(a,b)=>index.substring(index.indexOf(a),index.indexOf(b,index.indexOf(a)));
const wrappers=slice('function secureRandomChars','function generateSchoolId')+slice('function audit(action,detail=', 'function legacyPermissionPatches');
let page=fs.readFileSync(path.join(dir,'index.html'),'utf8');
page=page.replace(/const seed=.*?;window\.db=/,()=> 'const seed='+JSON.stringify(db)+',targets='+JSON.stringify({up})+';window.db=');
for(const f of ['local-validation512-core','local-business-rules512'])fs.copyFileSync(path.join(raw,f+'.js'),path.join(dir,f+'.js'));
const setup=`
const V12={},ensure=()=>{},reconcileAccounting=()=>{},updateBell=()=>{},roleLabel=r=>r,now=()=>new Date().toISOString();
${wrappers}
const checks=SchoolLocalValidation512Core.create({delta:SchoolDelta250,rules:SchoolLocalBusinessRules512});
let last=structuredClone(db),proof=null;
window.saveDb=function(reason){
 const changes=SchoolDelta250.diff(last,db);
 const paths=changes.map(c=>c.path.map(x=>typeof x==='string'?x:x.id).join('/'));
 window.lastPaths=paths;
 const result=checks.assertTransition(last,db,currentUser,{reason,previousProof:proof});
 proof=result.proof;last=structuredClone(db);
 localStorage.setItem('school688',JSON.stringify(db));return true;
};
wrapSave();`;
page=page.replace('<script src="screen.js">','<script src="local-business-rules512.js"></script><script src="local-validation512-core.js"></script><script>'+setup+'</script><script src="screen.js">');
fs.writeFileSync(path.join(dir,'index.html'),page);
fs.copyFileSync(path.join(__dirname,'screen.js'),path.join(dir,'screen.js'));
