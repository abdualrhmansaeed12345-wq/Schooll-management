const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const view=require(path.join(raw,'school-home-overview.js'));
const accounting=require(path.join(raw,'accounting-v56-core.js'));
const year={id:'y',start:'2025-09-15',end:'2026-06-14'},today='2026-03-11';
test('chart periods follow the chosen year and exclude future months',()=>{
 const keys=date=>view.monthsOfYear(year,date).map(m=>m.key);
 assert.deepEqual(keys(today),['2025-10','2025-11','2025-12','2026-01','2026-02','2026-03']);
 assert.deepEqual(keys('2025-08-31'),[]);assert.equal(keys('2027-01-01').at(-1),'2026-06');
 assert.deepEqual(view.monthsOfYear({start:year.start,end:'2026-13-15'},today),[]);
});
test('approved registration dates count each enrolled pupil once and never change records',()=>{
 const summary={scope:{current:[{studentId:'a',sourceRequestId:'r',createdAt:'2026-03-03T12:00:00Z'},{studentId:'a',date:'2026-02-03'},{studentId:'b',date:'2025-11-02'},{studentId:'c',date:'2025-09-01'},{studentId:'d',date:'2026-03-20'}]}};
 const requests=[{id:'r',registrationDate:'2025-09-16'}],original=JSON.stringify([summary,requests]),months=view.monthsOfYear(year,today);
 assert.deepEqual(view.registrationSeries(summary,requests,year,today,months),[1,2,2,2,2,2]);
 assert.equal(JSON.stringify([summary,requests]),original);assert.equal(view.registrationSeries(null,requests,year,today,months),null);
});
test('monthly receipts use base-currency conversion and preserve signed amounts',()=>{
 const rows=[{date:'2026-02-01',amount:2,currency:'USD',exchangeRate:500},{date:'2026-02-20',amount:150},{date:'2026-03-02',amount:-15},{date:'2026-03-28',amount:5000}];
 const db={settings:{baseCurrency:'YER'},currencies:[]},base=(r,n)=>accounting.baseValue(db,r,n),months=view.monthsOfYear(year,today);
 assert.deepEqual(view.collectionSeries(rows,year,today,months,base),[0,0,0,0,1150,-15]);assert.equal(view.collectionSeries([],year,today,months,base),null);
});
test('attendance uses the latest roll call for each pupil on the selected school day',()=>{
 const rows=[['a','غائب','1','y'],['a','متأخر','2','y'],['b','غائب','1','y'],['c','مأذون','1','y'],['d','حاضر','1','old'],['e','pending','1','y']].map(([studentId,status,updatedAt,yearId])=>({studentId,status,updatedAt,yearId,date:today}));
 rows.push({...rows[0],studentId:'removed',deletedAt:today},{...rows[0],studentId:'previous',date:'2026-03-10'});
 const counts=view.dailyAttendance(rows,today,year.id);assert.deepEqual(counts,{present:1,absent:1,marked:3});assert.match(view.ring(counts,false),/33\.3%/);
 assert.doesNotMatch(view.ring(view.dailyAttendance([],today,'y'),false),/<svg|0%/);
});
test('school identity stays escaped and shortcuts are real labelled buttons',()=>{
 assert.match(view.masthead('<img src=x>','أحمد','2026','اليوم',''),/&lt;img src=x&gt;/);
 assert.match(view.metric('due','المتبقي',500,'','blue','invoices','YER'),/^<button .*data-sr-route="invoices"/);
 assert.match(view.panel('requests','الطلبات','','onlineRegistrationReview275',''),/aria-label="عرض الكل، الطلبات"/);
});
test('both package loaders can resolve every dashboard asset offline',()=>{
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
 for(const f of ['school-home-overview.js','school-home-overview.css','school-home-campus.css']){
   assert.equal(index.split('"'+f+'"').length,2);assert.ok(fs.existsSync(path.join(raw,f)));
 }
 assert.ok(index.indexOf('src="school-home-overview.js"')<index.indexOf('src="navigation-redesign.js"'));
 const asset=fs.readFileSync(path.join(raw,'school-home-campus.css'),'utf8').match(/url\("data:image\/webp;base64,([^"\s]+)"\)/);
 assert.ok(asset);const photo=Buffer.from(asset[1],'base64');assert.equal(photo.toString('ascii',8,12),'WEBP');assert.ok(photo.length<55000);
});
