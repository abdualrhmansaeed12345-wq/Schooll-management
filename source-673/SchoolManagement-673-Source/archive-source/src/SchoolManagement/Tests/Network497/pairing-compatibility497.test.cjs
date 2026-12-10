'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {fixture,tick,root}=require('./harness.cjs');
test('existing first phone card waits through actual async pairing and saves only after native trust',async()=>{
 const h=fixture(),calls=[];h.w.currentUser=null;h.w.SchoolEntryIsolation.locked=()=>false;h.w.saveDb=()=>{calls.push('save');return true;};h.w.SchoolOfflineData={committed:async()=>calls.push('commit')};h.w.SchoolAutoSync.pause=()=>{};
 h.nodes.set('spLoginSchoolCode',{value:''});h.nodes.set('spLoginUsername',{value:''});
 const profile={version:1,schoolId:h.school,authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.137.1:7443/api/sync',cloudEndpoint:'',certificateSha256:'b'.repeat(64),mode:'local-relay'};
 vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/school-connection.js'),'utf8'),h.context,{filename:'actual-school-connection.js'});
 const card=h.w.SchoolConnectionCore.create({endpoint:profile.localEndpoint,schoolId:h.school,schoolName:'Synthetic school497',username:'teacher497',hybrid:profile}),pending=h.w.SchoolConnection.prepareUsername(card);
 assert.equal(calls.length,0);assert.equal(h.db.settings.syncUrl,'');await tick();assert.equal(h.requests.length,1);assert.equal(h.requests[0].packet.action,'login-card');assert.equal(h.requests[0].packet.card,card);assert.equal(calls.length,0);assert.equal(h.db.settings.syncUrl,'');
 h.answer({ok:true,schoolId:h.school,profile,route:'local'});assert.equal(await pending,'teacher497');assert.equal(h.db.settings.syncUrl,profile.localEndpoint);assert(calls.includes('save'));assert(calls.includes('commit'));assert.equal(h.api.canUseLocal(),true);
});
