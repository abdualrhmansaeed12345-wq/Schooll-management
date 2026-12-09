'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const A=require('../../Resources/Raw/student-attachments292-core.js'),C=require('../../Resources/Raw/certificate-core.js'),Q=require('../Sync445/year-fixture.cjs');
const jpg='data:image/jpeg;base64,/9j/AA==',png='data:image/png;base64,iVBORw0KGgo=';
const root=path.resolve(__dirname,'../..','Resources/Raw');
function fixture(){
 const d=Q.fixture({withTarget:false}),u=d.users[0],s=d.students[0];
 s.studentNo='P599';s.photo=jpg;A.init(d);
 const item=A.bulkPlan597(d,u,[{name:'P599.png'}],'studentPhoto')[0];assert(!item.error,item.error);
 const row=A.bulkCreate597(d,u,item,{name:'P599.png',mime:'image/png',data:png});
 return {d,u,s,row};
}
function prints(d,u){
 const w={db:d,currentUser:u,SchoolStudentAttachments292:A,SchoolErpCore:require('../../Resources/Raw/erp-core.js'),SchoolFinanceCore:require('../../Resources/Raw/finance-core.js')};
 const document={readyState:'loading',addEventListener(){}},ctx=vm.createContext({window:w,document,setTimeout(){},setInterval(){}});
 for(const file of ['student-wallet-card.js','official-prints.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
 return w;
}
test('bulk photo appears in wallet card, official card and certificate model without any extra write',()=>{
 const {d,u,s}=fixture(),before=JSON.stringify(d),w=prints(d,u);
 assert.equal(A.displayPhoto599(d,s,u),png);
 assert.equal(w.SchoolWalletCard.model(s.id).photo,png);
 assert(w.SchoolOfficialPrints.studentCardHtml(s.id).includes(png));
 assert.equal(C.model(d,s.id,1,{identityOnly:true,photoActor599:u}).student.photo,png);
 assert.equal(JSON.stringify(d),before);
});
test('replacement and deletion control portrait; legacy remains intact; no wrong student image',()=>{
 const {d,u,s,row}=fixture(),other=d.students[1];
 assert.equal(A.displayPhoto599(d,other,u),'');
 const next=A.replace(d,u,row.id,{reason:'Synthetic replacement'},{name:'new.jpg',mime:'image/jpeg',data:jpg});
 assert.equal(A.displayPhoto599(d,s,u),jpg);
 A.remove(d,u,next.id,'Synthetic removal');
 assert.equal(A.displayPhoto599(d,s,u),'');
 assert.equal(s.photo,jpg);
 assert.equal(A.displayPhoto599(d,{id:'unmanaged',photo:jpg},u),jpg);
});
test('stored certificate document and audit are not rewritten by portrait reads',()=>{
 const {d,u,s}=fixture();
 const archived={id:'CERT-OLD599',studentId:s.id,document:{student:{id:s.id,photo:jpg}}};
 d.certificates=[archived];const before=JSON.stringify(archived);
 assert.equal(C.model(d,s.id,1,{identityOnly:true,photoActor599:u}).student.photo,png);
 assert.equal(JSON.stringify(archived),before);
});
