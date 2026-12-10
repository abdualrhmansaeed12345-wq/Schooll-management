'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'../..'),file=path.join(root,'Tests/Sync443/book-replay-batch.test.cjs'),source=fs.readFileSync(file,'utf8'),end=source.indexOf("test('260 canonical");
if(end<0)throw Error('existing fixture anchor missing');
const fixtureModule={exports:{}};
vm.runInNewContext(source.slice(0,end)+'\nmodule.exports={fixture};',{require,module:fixtureModule,__dirname:path.dirname(file),structuredClone,console},{filename:file});
const books=fixtureModule.exports.fixture({students:2,books:2});
const D=require(path.join(root,'Resources/Raw/operation-delta250.js')),copy=D.copy;
function ready(x){return {...x,changes:D.diff(x.before,x.after),compactValidation350:true,operationId:'OP-SCOPE461-SYNTHETIC'};}
const profile=copy(books);profile.after=copy(profile.before);profile.before.v12.schoolProfile={name:'Synthetic School'};profile.after.v12.schoolProfile={name:'Updated Synthetic School'};
const setting=copy(profile);delete setting.before.v12.schoolProfile;delete setting.after.v12.schoolProfile;setting.before.settings.phone='000';setting.after.settings.phone='001';
const bus=copy(setting),T=require(path.join(root,'Resources/Raw/transport-management292-core.js'));T.init(bus.before);bus.after=copy(bus.before);T.saveVehicle(bus.after,bus.actor,{id:'BUS461',plate:'SYN-461',studentCapacity:30,active:true});
const out=path.join(root,'artifacts/SyncRepair461-20261027/OperationalScope461');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'fixtures.json'),JSON.stringify({books:ready(books),profile:ready(profile),setting:ready(setting),transport:ready(bus)}));console.log('Synthetic core fixtures saved');
