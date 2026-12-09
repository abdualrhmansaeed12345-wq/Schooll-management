'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./fixtures.cjs');

test('coalesced offline room definitions retain the exact legacy name-to-room initializer',async()=>{const e=await F.legacyRooms();assert.equal(e.d.classes[1].roomId,e.d.schoolRooms[1].id);assert.doesNotThrow(()=>F.validate(e));});
for(const field of ['name','floorId'])test('legacy room initializer cannot smuggle an unaudited '+field,async()=>{const e=await F.legacyRooms();e.d.classes[1][field]=field==='name'?'FORGED':e.d.schoolFloors[0].id;e.input=e.packet(e.before);assert.throws(()=>F.validate(e),/تدقيق/);});
