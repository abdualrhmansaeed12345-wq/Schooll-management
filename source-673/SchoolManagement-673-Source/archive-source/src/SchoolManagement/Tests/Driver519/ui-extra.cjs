// Appended to the unchanged existing Transport509 browser fixture host only.
test('driver519 home respects notification denial in both cards and roster status',async t=>{
 const d=fixture();d.users.find(u=>u.id==='DRIVER1').v12Permissions={notifications:{view:false}};
 const page=await pageFixture(t,{data:d});const text=await page.locator('#schoolPortal').innerText();
 assert.match(text,/Synthetic pupil one/);assert.doesNotMatch(text,/إجازة معتمدة اليوم/);assert.doesNotMatch(text,/تنبيهات النقل اليوم/);assert.match(text,/التنبيهات غير متاحة لهذا الحساب/);
 assert.equal(await page.evaluate(()=>db.v12.leaveRequests.length),0);
 await page.locator('.sp-nav [data-sp="notifications"]').click();assert.doesNotMatch(await page.locator('#schoolPortal').innerText(),/إجازة معتمدة اليوم/);
 assert.equal(await page.evaluate(()=>window.__saved509.length),0);
});
for(const width of [430,1280])test('driver519 displays only the assigned return leg after a substitute takes the morning at width '+width,async t=>{
 const d=fixture();d.transportAssignments[0].subscriptionType='roundTrip';d.transportTrips292=[{id:'SUB-UI519',routeId:'R1',busId:'B1',driverId:'D2',yearId:'Y1',date:'2026-11-11',direction:'morning',status:'scheduled',active:true}];
 const page=await pageFixture(t,{data:d,width});
 assert.match(await page.locator('#schoolPortal').innerText(),/الاتجاه المسند إليك/);
 assert.match(await page.locator('#schoolPortal').innerText(),/عودة فقط/);
 assert.doesNotMatch(await page.locator('#schoolPortal').innerText(),/ذهاب وعودة/);
 await page.evaluate(()=>SchoolPortal.render());assert.match(await page.locator('#schoolPortal').innerText(),/عودة فقط/);
 assert.equal(await page.locator('[data-sp="finance"],[data-sp="grades"],[data-sp="more"]').count(),0);
 assert.equal(await page.evaluate(()=>window.__saved509.length),0);
 assertPrivateAbsent(await page.evaluate(()=>JSON.stringify(db)));
});
