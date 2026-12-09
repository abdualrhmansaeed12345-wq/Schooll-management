const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../../Resources/Raw/update-notice250.js'),'utf8');
test('a packaged client compares the service recommendation with its actual build',async()=>{
 let recommended=700;
 const window={__schoolClientVersion:'13.10.508',__schoolClientBuild:'700',currentUser:{id:'admin'},db:{settings:{syncUrl:'https://school.invalid'},v12:{}},SchoolFastHealth:{check:async()=>({recommendedClientBuild:recommended})}};
 vm.runInNewContext(source,{window,document:{readyState:'loading',addEventListener(){}}});
 const api=window.SchoolUpdateNotice250;
 assert.equal(api.VERSION,'13.10.508');assert.equal(api.BUILD,700);
 assert.equal(await api.check(true),false);
 recommended++;assert.equal(await api.check(true),true);
 assert.equal(window.db.v12.notifications.length,1);
});
