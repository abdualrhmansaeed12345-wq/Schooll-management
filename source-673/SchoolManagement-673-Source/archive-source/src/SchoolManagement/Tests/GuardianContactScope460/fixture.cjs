'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const D=require('../../Resources/Raw/operation-delta250.js');
const R=require('../../Resources/Raw/request-decision406-core.js');
const Data=require('../../Resources/Raw/data-requests.js');
const stamp='2026-10-27T17:27:00.000Z';
function hash(text){let h=0x811c9dc5;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);}return ('00000000'+(h>>>0).toString(16)).slice(-8);}
function make(count=6,modules=4,secondary=false){
 const tree=()=>Object.fromEntries(Array.from({length:modules},(_,i)=>['syntheticModule'+i,{view:true,add:false,edit:false,delete:false,approve:false,print:true,export:false}]));
 const users=Array.from({length:count},(_,i)=>({id:'U'+i,username:'synthetic'+i,name:'Synthetic user '+i,role:i===0?'admin':'parent',isFullAdmin:i===0,active:true,guardianId:i===2&&secondary?'G1':'G'+i,phone:'+10000000001',permissions:tree(),v12Permissions:tree(),permissionsV1393T:tree()}));
 const children=Array.from({length:4},(_,i)=>({id:'CHILD'+(i+1),name:'Synthetic child '+(i+1),guardianId:'G1',guardianPhone:'+10000000001',active:true,yearId:'YEAR1'}));
 const before={settings:{academicYearId:'YEAR1',financialYearId:'FY1'},users,years:[{id:'YEAR1',name:'Synthetic academic year',active:true,status:'active',start:'2026-09-01',end:'2027-08-31'}],financialYears:[],classes:[],subjects:[],classSubjects:[],students:children,guardians:[{id:'G1',name:'Synthetic guardian',phone:'+10000000001',updatedBy:'',updatedAt:'2026-10-20T00:00:00.000Z',active:true}],staff:[],v6AuditLog:[],v12:{dataChangeRequests:[{id:'REQ-SYNTH460',kind:'data',userId:'U1',userName:'Synthetic user 1',guardianId:'G1',yearId:'YEAR1',status:'قيد المراجعة',createdAt:'2026-10-26T00:00:00.000Z',targetType:'guardian',targetId:'G1',studentId:'',fieldCode:'phone',field:'رقم الهاتف',requestedValue:'+10000000002',previousValue:'+10000000001',reason:'Synthetic contact update',description:'Synthetic fixture only'}],readReceipts:[],auditChain:[],notifications:[]}};
 const RealDate=global.Date;class FixedDate extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}}
 let plan;try{global.Date=FixedDate;plan=R.prepare(before,before.users[0],'data','REQ-SYNTH460',true,{admin:u=>u.isFullAdmin===true,data:Data});}finally{global.Date=RealDate;}
 const after=structuredClone(before);R.apply(after,plan);
 for(let n=1;n<=2;n++)after.v6AuditLog.push({id:'V6-SYNTH460-'+n,createdAt:stamp,userId:'U0',username:'synthetic0',action:'approve-data',detail:'Synthetic audit '+n});
 let prev='';for(let n=1;n<=2;n++){const row={id:'CHAIN-SYNTH460-'+n,at:stamp,user:'synthetic0',userId:'U0',action:'approve-data',detail:'Synthetic chain '+n,prev};row.hash=hash([row.at,row.user,row.action,row.detail,row.prev].join('|'));after.v12.auditChain.push(row);prev=row.hash;}
 after.v12.readReceipts.push({id:'READ-SYNTH460',noticeKey:'request:REQ-SYNTH460',readAt:stamp,userId:'U0',yearId:'YEAR1'});
 // The server reconstructs its full after image from the received delta; ignored save clocks stay unchanged.
 const changes=D.diff(before,after),serverAfter=D.apply(before,changes),input={before,after:serverAfter,actor:structuredClone(before.users[0]),changes,operationId:'OP-20261027-synthetic-guardian460',compactValidation350:true};
 return {format:'synthetic-guardian-contact460',parameters:{count,modules,secondary},input};
}
module.exports={make};
if(require.main===module){
 const output=path.resolve(process.argv[2]||'');if(!output.startsWith(path.join(root,'artifacts','SyncRepair-20261027')+path.sep))throw Error('Explicit isolated fixture output required');
 if(fs.existsSync(output))throw Error('Fixture output exists; reuse saved synthetic originals instead of overwriting');
 fs.mkdirSync(output,{recursive:true});
 for(const [name,count,modules,secondary]of [['small',6,4,false],['secondary',6,4,true],['load',346,30,false]]){
  const value=make(count,modules,secondary);fs.writeFileSync(path.join(output,name+'.json'),JSON.stringify(value));
  console.log(JSON.stringify({fixture:name,accounts:count,changes:value.input.changes.length,userBytes:Buffer.byteLength(JSON.stringify(value.input.before.users)),inputBytes:Buffer.byteLength(JSON.stringify(value.input)),paths:value.input.changes.map(c=>c.path.map(k=>typeof k==='object'?'{id}':k).join('/'))}));
 }
}
