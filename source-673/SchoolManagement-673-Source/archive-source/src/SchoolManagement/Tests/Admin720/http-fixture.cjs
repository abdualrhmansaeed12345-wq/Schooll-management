'use strict';
const {writeFileSync}=require('node:fs');
const {createHash,pbkdf2Sync}=require('node:crypto');
const {fixture}=require('../Update708/uniform-fixture.cjs');
const A=require('../../Resources/Raw/account-management292.js');
const D=require('../../Resources/Raw/operation-delta250.js');
const school='SCH-ADMINTWO';
const {db,actor}=fixture('readyPurchase',school);
const hash=x=>createHash('sha256').update(x).digest('hex');
const salt='synthetic-salt-508-only';
const passwordHash='PBKDF2-SHA256$100000$'+pbkdf2Sync('Synthetic508Password9',salt,100000,32,'sha256').toString('hex');
Object.assign(actor,{username:'qa-first',name:'First',role:'admin',isFullAdmin:true,active:true,dataScope:'school',passwordSalt:salt,passwordHash,passwordAlgorithm:'pbkdf2-sha256',deviceKeyHash680:hash('unused-legacy-manager-device-code')});
const second={...actor,id:'ADMIN-SECOND',username:'qa-second',name:'Second',schoolKeyFirstDevice720:true};delete second.deviceKeyHash680;
db.users.push(second);
db.users.push({id:'TEACHER-DEVICE',username:'qa-teacher',role:'teacher',name:'Teacher',active:true,passwordSalt:salt,passwordHash,deviceKeyHash680:hash('teacher-first-code')});
db.v12.accountAudit292=[];
const base=structuredClone(db);
const transactions=[];
for(const [index,values] of [[0,{name:'First changed',username:'qa-first-renamed'}],[1,{name:'Second changed',username:'qa-second'}]]){
 const id=index===0?actor.id:second.id;
 const before=structuredClone(db),who=before.users.find(u=>u.id===id),to=db.users.find(u=>u.id===id);
 A.save(db,who,to,{...values,role:to.role});
 transactions.push({id,changes:D.diff(before,db)});
}
writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:[],admin720:{base,transactions}}));
