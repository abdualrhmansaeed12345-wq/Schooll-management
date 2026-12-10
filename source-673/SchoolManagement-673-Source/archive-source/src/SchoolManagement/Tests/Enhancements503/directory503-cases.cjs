module.exports=async h=>{
 const {crypto,fs,path,root,psql,request,route,owner,profile,publish,envelope,test,assert,hostIssuer}=h;
 const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),stamp=()=>Math.floor(Date.now()/1000);
 function proof(key,school,p,{issuer=hostIssuer,issued=stamp()-1,expires=issued+86400,scope='school-host-device'}={}){
  const digest=sha(JSON.stringify({version:1,purpose:'school-host-device',schoolId:school,ownerKeyFingerprint:key.fingerprint}));
  const grant=Buffer.from(JSON.stringify({version:1,appId:'INTEGRATED-SCHOOL-MANAGEMENT',purpose:scope,scope,keyId:'SCH-OWNER-RSA-2026-10-413',schoolId:school,deviceFingerprint:key.fingerprint,dataDigest:digest,authorizationId:'AUTH476-'+crypto.randomBytes(16).toString('hex'),issuedAt:new Date((issued-5)*1000).toISOString()}));
  const payload=Buffer.from(JSON.stringify({protocol:1,purpose:'school-host-route',keyId:'SCHH492',schoolId:school,revision:1,issuedAtUnix:issued,expiresAtUnix:expires,ownerPublicKey:key.spki.toString('base64url'),hostCertificate:{payload:grant.toString('base64url'),signature:crypto.sign('sha256',grant,{key:issuer.privateKey,padding:crypto.constants.RSA_PKCS1_PADDING}).toString('base64url')},profile:p}));
  return 'SCHH492.'+payload.toString('base64url')+'.'+crypto.sign('sha256',Buffer.concat([Buffer.from('SchoolHostRoute492\n'),payload]),{key:key.privateKey,padding:crypto.constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64url');
 }
 const school='SCH-ABCDEFGHJKLMNPQRSTUVWXYZ',key=owner(),p={...profile(school),cloudEndpoint:'https://synthetic-school.example/hybrid435/'+school+'/api/sync'};
 function claim(k=key,id=school,pr=p,options={}){const payload={...publish(k,id,pr).payload,ownerPublicKey:k.spki.toString('base64url'),hostAttestation503:proof(k,id,pr,options)};return{payload,body:envelope(k,payload)};}
 const old=psql('SELECT row_to_json(s)::text FROM school_directory449.schools s ORDER BY school_id');
 await test('existing code claim refuses absent migration without changing prior schools',async()=>{const r=await request(route('publish'),claim().body,{expectedStatus:503});assert.equal(r.json.code,'SCHOOL_DIRECTORY_NOT_CONFIGURED');assert.equal(psql('SELECT row_to_json(s)::text FROM school_directory449.schools s ORDER BY school_id'),old);});
 await test('migration002 preserves all previous rows and is idempotent',async()=>{const sql=fs.readFileSync(path.join(root,'Tools/SchoolDirectory449/002-existing-school503.sql'),'utf8');psql(sql);psql(sql);assert.equal(psql('SELECT row_to_json(s)::text FROM school_directory449.schools s ORDER BY school_id'),old);});
 for(const [name,change,options] of [
  ['wrong issuer',null,{issuer:crypto.generateKeyPairSync('rsa',{modulusLength:3072})}],
  ['expired host grant',null,{issued:stamp()-90000}],
  ['future host proof',null,{issued:stamp()+600}],
  ['wrong grant purpose',null,{scope:'school-data-device'}],
  ['different profile',x=>x.profile={...x.profile,cloudEndpoint:x.profile.cloudEndpoint.replace('synthetic-school','other')}],
  ['different owner',x=>x.ownerPublicKey=owner().spki.toString('base64url')],
  ['different school',x=>{x.schoolId='SCH-OTHERZ';x.profile={...x.profile,schoolId:x.schoolId,cloudEndpoint:x.profile.cloudEndpoint.replace(school,x.schoolId)};}]
 ])await test('existing claim rejects '+name+' atomically',async()=>{const c=claim(key,school,p,options);if(change)change(c.payload);await request(route('publish'),envelope(key,c.payload),{expectedStatus:403});assert.equal(psql("SELECT count(*) FROM school_directory449.schools WHERE school_id='"+school+"'"),'0');});
 const valid=claim();let response;
 await test('concurrent signed claims retain exact historical school and one atomic receipt',async()=>{const r=await Promise.all([request(route('publish'),valid.body,{expectedStatus:200}),request(route('publish'),valid.body,{expectedStatus:200})]);assert.equal(r[0].text,r[1].text);response=r[0];assert.equal(response.json.schoolId,school);assert.equal(response.json.revision,1);assert.equal(psql("SELECT count(*) FROM school_directory449.schools WHERE owner_fingerprint='"+key.fingerprint+"'"),'1');});
 await test('short-code resolves original cloud endpoint after verified claim',async()=>{const r=await request(route('resolve'),{schoolId:school},{expectedStatus:200});assert.deepEqual(r.json.profile,p);});
 await test('same owner cannot claim a second school',async()=>{const id='SCH-OTHERZ',pr={...p,schoolId:id,cloudEndpoint:p.cloudEndpoint.replace(school,id)};await request(route('publish'),claim(key,id,pr).body,{expectedStatus:409});});
 await test('new owner cannot take an active school',async()=>{await request(route('publish'),claim(owner()).body,{expectedStatus:403});});
 await test('ordinary updates retain immutable authority and pin after claim',async()=>{await request(route('publish'),publish(key,school,{...p,authorityId:'LAN435-'+'b'.repeat(32)},1).body,{expectedStatus:409});const normal=publish(key,school,{...p,cloudEndpoint:p.cloudEndpoint.replace('synthetic-school','updated')},1);const r=await request(route('publish'),normal.body,{expectedStatus:200});assert.equal(r.json.revision,2);assert.equal((await request(route('publish'),normal.body,{expectedStatus:200})).text,r.text);});
 await test('lost first ACK remains replayable after host proof expires',async()=>{const k=owner(),id='SCH-EXPIRY',pr={...p,schoolId:id,cloudEndpoint:p.cloudEndpoint.replace(school,id)},c=claim(k,id,pr,{issued:stamp()-1,expires:stamp()+2}),first=await request(route('publish'),c.body,{expectedStatus:200});await new Promise(r=>setTimeout(r,2400));assert.equal((await request(route('publish'),c.body,{expectedStatus:200})).text,first.text);c.payload.requestId=crypto.randomUUID();await request(route('publish'),envelope(k,c.payload),{expectedStatus:403});});
 await test('ordinary reserve retains claimed identity after lost response',async()=>{const payload={protocol:1,purpose:'reserve',requestId:crypto.randomUUID(),ownerPublicKey:key.spki.toString('base64url')};assert.equal((await request(route('reserve'),envelope(key,payload),{expectedStatus:200})).json.schoolId,school);});
};
