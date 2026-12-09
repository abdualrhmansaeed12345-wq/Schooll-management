'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../ProfileEdits512/fixture.cjs');
const Q = require('../Sync445/year-fixture.cjs');
function fixture() {
 const data = Q.fixture();
 data.v12.auditChain = ['head','middle','tail'].map(id => ({id, hash:id}));
 data._localSyncAck317 = {operations:Array.from({length:230},(_,i)=>({operationId:'A'+i,status:'Acknowledged'})),groups:[]};
 return P.harness({data,originalPersist:true});
}
test('restore missing checked audit bodies in place before a year transaction without requeuing receipts', () => {
 const {context:c,data} = fixture(), before=structuredClone(data.v12.auditChain);
 const journal=data._localSyncAck317, receipts=structuredClone(journal);
 data.v12.auditChain = [data.v12.auditChain[1]];
 c.SchoolLocalValidation512.prepareAuditHistory(data);
 assert.deepEqual(structuredClone(data.v12.auditChain),before);
 c.SchoolLocalValidation512.prepareAuditHistory(data);
 assert.deepEqual(structuredClone(data.v12.auditChain),before);
 assert.equal(data._localSyncAck317,journal);
 assert.deepEqual(journal,receipts);
});
test('preserve new entries and surface a changed historical body, never repair a different workspace', () => {
 const {context:c,data} = fixture();
 data.v12.auditChain=[{id:'new',hash:'new'},{id:'middle',hash:'altered'}];
 const other=structuredClone(data);
 c.SchoolLocalValidation512.prepareAuditHistory(other);
 assert.equal(other.v12.auditChain.length,2);
 c.SchoolLocalValidation512.prepareAuditHistory(data);
 assert.deepEqual(Array.from(data.v12.auditChain,row=>row.id),['new','head','middle','tail']);
 assert.equal(data.v12.auditChain[2].hash,'altered');
});
