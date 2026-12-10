'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ui,fixture}=require('../TransportRepair512/ui-fixture.cjs');

test('a scheduled trip shows its assigned students and can be started before recording their event',async()=>{
 const app=ui(fixture());
 await app.click('trip-new');
 await app.submit('tm292Trip',{tm292TripRoute:'R1',tm292TripBus:'B1',tm292TripDriver:'D1',tm292TripDate:'2026-10-29',tm292TripDirection:'morning',tm292TripSequence:'1'});
 assert.equal(app.error,'');
 const trip=app.database.transportTrips292[0];
 assert.equal(trip.status,'scheduled');
 await app.click('event-new');
 assert.equal(app.nodes.get('tm292EventTrip').value,String(trip.id));
 assert.match(app.nodes.get('tm292EventStudent').innerHTML,/value="S1"/);
 assert.doesNotMatch(app.nodes.get('tm292EventStudent').innerHTML,/value="S2"/);
 assert.equal(app.nodes.get('tm292EventSave').disabled,true);
 assert.equal(app.nodes.get('tm292EventStart').hidden,false);
 await app.nodes.get('tm292EventStart').onclick();
 assert.equal(app.error,'');
 assert.equal(app.database.transportTrips292[0].status,'in_progress');
 assert.equal(app.nodes.get('tm292EventSave').disabled,false);
 await app.submit('tm292Event',{tm292EventStudent:'S1',tm292EventType:'board',tm292EventStop:'STOP1'});
 assert.equal(app.error,'');
 assert.equal(app.database.transportTripEvents292.length,1);
 assert.equal(app.database.transportTripEvents292[0].studentId,'S1');
 assert.equal(app.database.transportTripEvents292[0].tripId,trip.id);
 assert.equal(app.saved.length,3);
});

test('an empty trip list explains its scope and prevents submitting a student event',async()=>{
 const app=ui(fixture());
 await app.click('event-new');
 assert.equal(app.nodes.get('tm292EventTrip').value,'');
 assert.match(app.nodes.get('tm292EventHint').textContent,/لا توجد رحلات/);
 assert.equal(app.nodes.get('tm292EventSave').disabled,true);
 assert.equal(app.saved.length,0);
});
