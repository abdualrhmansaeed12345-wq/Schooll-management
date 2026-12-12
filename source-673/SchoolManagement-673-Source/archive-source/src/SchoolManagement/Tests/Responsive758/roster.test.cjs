'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,ctx}=require('../Transport509/fixture.cjs');
const C=require('../../Resources/Raw/academic-core.js');
test('teacher projection preserves a missing legacy roster, explicit exclusion and private year membership',()=>{
 const teacher={yearId:'Y1',staffId:'ST1',active:true},other={yearId:'Y1',staffId:'D1',active:true};
 for(const [roster,eligible] of [[undefined,true],[[],false],[[other],false],[[teacher,other],true],[[{...teacher,active:false}],false]]){
  const d=fixture(),actor=d.users.find(u=>u.id==='T1');
  if(roster)d.staffYears=roster;
  const view=ctx.SchoolNativeApi337.project({database:d,actor}).database;
  assert.equal(Array.isArray(view.staffYears),Array.isArray(roster));
  assert.ok(!(view.staffYears||[]).some(r=>r.staffId==='D1'));
  for(const db of [d,view])assert.equal(C.staffForYear532(db,'Y1').some(s=>s.id==='ST1'),eligible);
 }
});
