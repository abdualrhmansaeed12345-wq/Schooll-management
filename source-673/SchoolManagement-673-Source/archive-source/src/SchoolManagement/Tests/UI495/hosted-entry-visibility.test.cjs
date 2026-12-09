'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function harness(){
 const nodes=new Map(),listeners={},form={appendChild(node){nodes.set(node.id,node);}};nodes.set('spLoginForm',form);
 const doc={readyState:'complete',getElementById:id=>nodes.get(id)||null,addEventListener:(name,fn)=>{listeners[name]=fn;},createElement:()=>{const node={addEventListener(){},remove(){nodes.delete(node.id);}};return node;}};
 const c={document:doc,__schoolNativeHosted489:true,__schoolNativeMultiSchool489:true,SchoolEntryIsolation:{demo:false,locked:()=>false,officialData:db=>db?.settings?.workspaceOfficialAuthenticated===true},db:{settings:{}},setTimeout,clearTimeout,console};c.window=c;vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/hosted-school489.js'),'utf8'),c);return{c,nodes,listeners};
}
test('new unbound installation retains its hosted creation entry',()=>{const f=harness();assert.ok(f.nodes.has('hostedOpen489'));});
test('a configured school or authenticated workspace hides creation and blocks a second creation',async()=>{
 for(const bind of [c=>c.SchoolEntryIsolation.locked=()=>true,c=>c.SchoolEntryIsolation.school='SCH-ABCDEF22',c=>c.__workspaceSchool='SCH-ABCDEF22',c=>c.db.settings.workspaceOfficialAuthenticated=true,c=>Object.assign(c.db.settings,{schoolCode:'SCH-ABCDEF22',schoolProfile:{configured:true}})]){
  const f=harness();bind(f.c);f.c.SchoolHosted489.install();assert.equal(f.nodes.has('hostedOpen489'),false);await assert.rejects(f.c.SchoolHosted489.create({}),/مرتبط بمدرسة/);
 }
});
test('session event removes a formerly visible entry after account binding',()=>{const f=harness();f.c.currentUser={id:'ACCOUNT495'};f.listeners['school:session']();assert.equal(f.nodes.has('hostedOpen489'),false);});
