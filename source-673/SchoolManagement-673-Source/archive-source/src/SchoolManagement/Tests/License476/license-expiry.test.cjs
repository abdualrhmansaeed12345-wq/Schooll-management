'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const core=require(path.resolve(__dirname,'../../Resources/Raw/signed-school-license413-core.js'));
const keyId='SCH-OWNER-RSA-2026-10-413',school='SCH-QALICENSE222';
const pair=crypto.generateKeyPairSync('rsa',{modulusLength:3072}),jwk=pair.publicKey.export({format:'jwk'});
const keys={[keyId]:jwk},issued=Date.parse('2026-11-02T00:00:00Z');
function signed(changes={}){const p={version:3,scope:'school',appId:'INTEGRATED-SCHOOL-MANAGEMENT',keyId,schoolId:school,licenseId:'LIC413-'+'a'.repeat(32),maxOperations:0,issuedAt:new Date(issued).toISOString(),expiresAt:'2026-12-02T00:00:00.000Z',...changes};const bytes=Buffer.from(JSON.stringify(p));return'SCHL1.'+bytes.toString('base64url')+'.'+crypto.sign('sha256',bytes,pair.privateKey).toString('base64url');}
function verify(code,changes={}){return core.verify(code,{keys,schoolId:school,crypto:crypto.webcrypto,now:issued,...changes});}
test('one-month and two-month grants remain valid until their signed deadline',async()=>{for(const deadline of ['2026-12-02T00:00:00.000Z','2027-01-02T00:00:00.000Z']){const code=signed({expiresAt:deadline});const grant=await verify(code,{now:Date.parse(deadline)-1});assert.equal(grant.code,code);assert.equal(core.isVerified(grant,school,Date.parse(deadline)-1),true);}});
test('the exact expiry instant is rejected by verification and by cached status',async()=>{const code=signed();const grant=await verify(code);const deadline=Date.parse(grant.payload.expiresAt);await assert.rejects(verify(code,{now:deadline}),{code:'LICENSE_EXPIRED'});assert.equal(core.isVerified(grant,school,deadline),false);});
test('past expiry does not become a valid licence',async()=>{await assert.rejects(verify(signed(),{now:Date.parse('2027-01-01T00:00:00Z')}),{code:'LICENSE_EXPIRED'});});
test('school-wide grant serves authorised school devices while refusing a different school',async()=>{const code=signed();await verify(code,{deviceCode:'PHONE-QA'});await verify(code,{deviceCode:'DESKTOP-QA'});await assert.rejects(verify(code,{schoolId:'SCH-QAOTHER222'}),{code:'LICENSE_OTHER_SCHOOL'});});
test('payload tampering is rejected before any cached verification',async()=>{const parts=signed().split('.'),p=JSON.parse(Buffer.from(parts[1],'base64url'));p.expiresAt='2099-01-01T00:00:00Z';parts[1]=Buffer.from(JSON.stringify(p)).toString('base64url');await assert.rejects(verify(parts.join('.')),{code:'LICENSE_SIGNATURE'});});
test('signature tampering is rejected',async()=>{const parts=signed().split('.'),bytes=Buffer.from(parts[2],'base64url');bytes[0]^=1;parts[2]=bytes.toString('base64url');await assert.rejects(verify(parts.join('.')),{code:'LICENSE_SIGNATURE'});});
test('unknown issuer cannot activate even with structurally valid fields',async()=>{await assert.rejects(verify(signed({keyId:'UNTRUSTED-KEY'})),{code:'LICENSE_KEY'});});
test('mutating a verified payload invalidates its cached proof',async()=>{const grant=await verify(signed());grant.payload.expiresAt='2099-01-01T00:00:00Z';assert.equal(core.isVerified(grant,school,issued),false);});
test('legacy device-bound tokens still require the original device',async()=>{const code=signed({version:2,scope:'device',deviceCode:'DEVICE-QA-A'});await verify(code,{deviceCode:'DEVICE-QA-A'});await assert.rejects(verify(code,{deviceCode:'DEVICE-QA-B'}),{code:'LICENSE_OTHER_DEVICE'});});
test('future issue timestamp beyond clock tolerance is rejected',async()=>{await assert.rejects(verify(signed({issuedAt:'2027-01-01T00:00:00Z'})),{code:'LICENSE_CLOCK'});});
test('malformed expiry is rejected',async()=>{await assert.rejects(verify(signed({expiresAt:'invalid-date'})),{code:'LICENSE_EXPIRY'});});
