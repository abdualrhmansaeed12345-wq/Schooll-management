'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/entry-bootstrap.js'),'utf8'),db='school.management.full.v1';
function boot(values,marker=''){
 class Storage{get length(){return values.size;}getItem(k){return values.get(k)||null;}setItem(k,v){values.set(k,String(v));}removeItem(k){values.delete(k);}key(i){return [...values.keys()][i]||null;}clear(){values.clear();}}
 const localStorage=new Storage(),w={__schoolNativeHost:true,__workspaceSchool:'SCH-BBBBBB',__workspaceOfficialLocked:true,__workspaceAccountKey495:marker},doc={documentElement:{classList:{add(){}}},getElementById(){return null;}};
 vm.runInNewContext(script,{window:w,Storage,localStorage,location:{search:''},document:doc,URLSearchParams});return{localStorage,w};
}
test('account storage save and clear never overwrite manager or other account browser fallback',()=>{
 const a='school-account495-SCH-BBBBBB-'+'a'.repeat(64),b='school-account495-SCH-BBBBBB-'+'b'.repeat(64),values=new Map([['school.official234.'+db,'manager-primary'],['school.official289.SCH-BBBBBB.'+db,'manager-school'],[a+'.'+db,'account-a'],[b+'.'+db,'account-b']]);
 const first=boot(values,a);assert.equal(first.localStorage.getItem(db),'account-a');first.localStorage.setItem(db,'account-a-updated');assert.equal(values.get('school.official234.'+db),'manager-primary');assert.equal(values.get('school.official289.SCH-BBBBBB.'+db),'manager-school');
 const second=boot(values,b);assert.equal(second.localStorage.getItem(db),'account-b');second.localStorage.clear();assert.equal(values.get(a+'.'+db),'account-a-updated');assert.equal(values.get('school.official234.'+db),'manager-primary');assert.equal(values.has(b+'.'+db),false);
});
test('legacy school namespace remains intact and malformed account namespace is refused',()=>{
 const values=new Map([['school.official289.SCH-BBBBBB.'+db,'legacy-school']]);assert.equal(boot(values).localStorage.getItem(db),'legacy-school');assert.throws(()=>boot(values,'../invalid'));assert.equal(values.size,1);
});
