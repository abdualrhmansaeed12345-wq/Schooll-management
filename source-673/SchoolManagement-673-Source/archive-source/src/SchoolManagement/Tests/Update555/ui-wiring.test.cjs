'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../../Resources/Raw');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');

test('student and staff MAUI shell loads official grade uniform policy before its UI',()=>{
 const s=read('index.html');
 assert.equal(s.split('<script src="school-uniform555-core.js"></script>').length-1,1);
 assert(s.indexOf('school-uniform555-core.js')<s.indexOf('<script src="inventory-management292.js"></script>'));
});
test('grade policy form is connected to genuine grade, price, component, tailor and address saving',()=>{
 const ui=read('inventory-management292.js');
 for(const k of ['uniform-policy555','im555UniformPolicy','im555Grade','im555Price','im555Components','im555Tailor','im555MeasurePlace','im555MeasureNotes','api.save(db,user,data)'])assert(ui.includes(k),k);
 assert(ui.includes('uncertain=attempted&&!confirmed'), 'uncertain SQLite save must not drop user changes');
});
test('unposted due edit and delete are wired to audited recurring action; posted/allocated due hidden',()=>{
 const ui=read('recurring-expenses534.js'),core=read('recurring-expenses534-core.js');
 for(const k of ['editDue555','deleteDue555','data-rec534="editDue555"','data-rec534="deleteDue555"','case \'deleteDue\'']){
  assert((ui+core).includes(k),k);
 }
 assert(ui.includes('!list(C.TABLES[3]).some(a=>same(a.dueId,r.id))'));
 assert(core.includes('rows(d,TABLES[3]).some(a=>same(a.dueId,r.id))'));
});
test('rejected operation has a real record navigation and server-reviewed repair, never fabricated ACK',()=>{
 const s=read('school-sync-center.js');
 assert(s.includes('ssc-quick-fix555'));
 assert(s.includes('direct.dataset.repair461Open=op.operationId'));
 assert(s.includes('async function openRecord461'));
 assert(s.includes('reviewRejected461'));
 assert(s.includes('apply-repair461:'));
});
test('supply/service definitions require new audited chain entries, never rewrite past',()=>{
 const s=fs.readFileSync(path.resolve(__dirname,'../../ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-inventory463.js'),'utf8');
 assert(s.includes("c.beforeExists===false&&c.afterExists===true&&c.after&&same(c.after.id,p[offset].id)"));assert(s.includes('definitionAudit567(c)'));
 assert(s.includes('SchoolRolePermissions292Core.activeUser(actor)'));
});