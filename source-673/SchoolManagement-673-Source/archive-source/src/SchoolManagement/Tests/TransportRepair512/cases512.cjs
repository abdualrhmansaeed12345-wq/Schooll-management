'use strict';
// Positive packets come from the real loaded form handlers. Negative packets
// alter those captured packets; no permissive replacement core is used here.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {ui,fixture,validate,clone,D,root}=require('./ui-fixture.cjs');
const {trip,fleet,expense}=require('./actions.cjs');
const B=require('../../Resources/Raw/operation-batch305.js');
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const tracked=['Resources/Raw/transport-management292-core.js','Resources/Raw/transport-management292.js','Resources/Raw/financial-management292-core.js','Resources/Raw/operation-batch305.js','ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-transport.js','ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.Validation.cs','Tests/TransportRepair512/ui-fixture.cjs','Tests/TransportRepair512/actions.cjs','Tests/TransportRepair512/cases512.cjs','Tests/TransportRepair512/http512.py','Resources/Raw/local-validation512-core.js','Resources/Raw/local-validation512.js','Tools/LocalValidation512/sources512.json'];
const valueAt=(d,p)=>p.reduce((v,k)=>v?.[k],d);
function witnesses(before,after){
 const paths=new Map(D.diff(before,after).map(c=>{const at=c.path.findIndex(p=>p&&typeof p==='object'&&p.id!=null),collection=at<0?c.path:c.path.slice(0,at);return [JSON.stringify(collection),collection];}));
 return [...paths.values()].filter(p=>Array.isArray(valueAt(after,p))).map(p=>({path:p,rows:clone(valueAt(after,p))}));
}
async function build(){
 const cases=[];
 async function record(name,h,action){
  const before=clone(h.database),count=h.saved.length;await action();
  assert.ok(h.saved.length>count,name+': actual UI did not save: '+h.error);
  assert.equal(h.error,'',name);const after=clone(h.saved.at(-1).data);
  assert.doesNotThrow(()=>validate(before,after),name);
  const changes=D.diff(before,after);assert.ok(changes.length,name+' must change state');
  const groups=B.batches(changes,after,1);let current=clone(before);for(const group of groups){const next=D.apply(current,group);assert.doesNotThrow(()=>validate(current,next),name+' production queue group');current=next;}assert.equal(D.diff(current,after).length,0,name+' grouping must preserve every original business change');assert.equal(groups.flat().length,changes.length);assert.ok(groups.flat().every(c=>changes.includes(c)),name+' must retain original delta objects');
  const entry={name,accepted:true,uiPayload:true,saveReasons:h.saved.slice(count).map(s=>s.reason),before,after,changes,groups,productionBatchCount:groups.length,witnesses:witnesses(before,current)};
  cases.push(entry);return entry;
 }
 function reject(name,source,mutate){
  const before=clone(source.before),after=clone(source.after);mutate(after,before);
  let rejection='';try{validate(before,after);}catch(error){rejection=String(error.message||error);}
  assert.ok(rejection,name+' must fail the unchanged native guard');
  cases.push({name,accepted:false,derivedFrom:source.name,uiPayload:true,before,after,changes:D.diff(before,after),expectedRejection:rejection});
 }
 const noDriver=fixture();noDriver.routes[0].driverId='';noDriver.buses[0].driverId='';
 // Each action below receives its own real form instance and accepted baseline.
 const tripUi=ui(noDriver),tripValid=await record('trip_explicit_driver',tripUi,()=>trip(tripUi,{tm292TripDriver:'D2'}));
 const maintenanceUi=ui(),maintenance=await record('maintenance_create',maintenanceUi,()=>fleet(maintenanceUi,'maintenance'));
 const fuelUi=ui(),fuel=await record('fuel_create',fuelUi,()=>fleet(fuelUi,'fuel'));
 const progressUi=ui(),progress=await record('maintenance_start_vehicle_unavailable',progressUi,()=>fleet(progressUi,'maintenance',{tm292MaintenanceStatus:'in_progress'}));
 const complete=await record('maintenance_complete_same_id',progressUi,()=>fleet(progressUi,'maintenance',{tm292MaintenanceStatus:'completed',tm292MaintenanceCompleted:'2026-10-29'},progressUi.database.vehicleMaintenance292[0].id));
 const fuelEdit=await record('fuel_edit_same_id',fuelUi,()=>fleet(fuelUi,'fuel',{tm292FleetText:'Corrected synthetic station',tm292FleetAmount:'120',tm292FuelReceipt:'SYNTHETIC512-RECEIPT'},fuelUi.database.fuelTransactions292[0].id));
 const maintenanceExpense=await record('maintenance_expense_new_cost_center',maintenanceUi,()=>expense(maintenanceUi,'maintenance',maintenanceUi.database.vehicleMaintenance292[0].id));
 const fuelExpense=await record('fuel_expense_new_cost_center',fuelUi,()=>expense(fuelUi,'fuel',fuelUi.database.fuelTransactions292[0].id));
 await fleet(maintenanceUi,'fuel');
 const reused=await record('fuel_expense_reuses_cost_center',maintenanceUi,()=>expense(maintenanceUi,'fuel',maintenanceUi.database.fuelTransactions292[0].id));
 await record('posted_maintenance_metadata_edit',maintenanceUi,()=>fleet(maintenanceUi,'maintenance',{tm292FleetText:'Corrected operational description'},maintenanceUi.database.vehicleMaintenance292[0].id));
 await record('posted_fuel_metadata_edit',fuelUi,()=>fleet(fuelUi,'fuel',{tm292FleetText:'Corrected supplier label'},fuelUi.database.fuelTransactions292[0].id));
 const readings=ui();await fleet(readings,'fuel',{tm292FleetDate:'2026-10-20',tm292Odometer:'4000'});await fleet(readings,'fuel',{tm292FleetDate:'2026-10-29',tm292Odometer:'5000'});
 await record('fuel_backdated_between_readings',readings,()=>fleet(readings,'fuel',{tm292FleetDate:'2026-10-25',tm292Odometer:'4500'}));
 const eventUi=ui(),eventTrip=await trip(eventUi);await eventUi.click('trip-start',eventTrip.id);
 const event=await record('trip_delay_with_coupled_trip_audit',eventUi,async()=>{await eventUi.click('event-new');await eventUi.submit('tm292Event',{tm292EventTrip:eventTrip.id,tm292EventType:'delay',tm292EventStudent:'',tm292EventNotes:'Synthetic traffic delay'});});
 const substituteUi=ui(),substituteTrip=await trip(substituteUi);await substituteUi.click('trip-start',substituteTrip.id);
 await record('trip_substitute_vehicle_and_driver',substituteUi,async()=>{await substituteUi.click('trip-substitute',substituteTrip.id);await substituteUi.submit('tm512Substitute',{tm512SubstituteBus:'B2',tm512SubstituteDriver:'D2',tm512SubstituteReason:'Synthetic replacement vehicle'});});
 const mixedUi=ui(),mixed=await record('mixed_actual_queue_trip_fleet_and_two_expenses',mixedUi,async()=>{await trip(mixedUi);const m=await fleet(mixedUi,'maintenance'),f=await fleet(mixedUi,'fuel');await expense(mixedUi,'maintenance',m.id);await expense(mixedUi,'fuel',f.id);const t=mixedUi.database.transportTrips292[0];await mixedUi.click('trip-start',t.id);await mixedUi.click('event-new');await mixedUi.submit('tm292Event',{tm292EventTrip:t.id,tm292EventType:'delay',tm292EventStudent:'',tm292EventNotes:'Synthetic traffic delay'});await mixedUi.click('trip-substitute',t.id);await mixedUi.submit('tm512Substitute',{tm512SubstituteBus:'B2',tm512SubstituteDriver:'D2',tm512SubstituteReason:'Synthetic replacement vehicle'});});
 const linked=mixed.groups.filter(g=>g.some(c=>c.path[0]==='financialVouchers'));assert.equal(linked.length,1,'New shared cost center binds both expense vouchers to one financial transaction');assert.ok(linked[0].some(c=>c.path[0]==='financialCostCenters292'));assert.equal(linked[0].filter(c=>c.path[0]==='financialVouchers').length,2);
 reject('reject_missing_trip_driver',tripValid,a=>a.transportTrips292[0].driverId='');
 reject('reject_unknown_trip_driver',tripValid,a=>a.transportTrips292[0].driverId='UNKNOWN512');
 reject('reject_wrong_trip_natural_key',tripValid,a=>a.transportTrips292[0].naturalKey='FORGED512');
 reject('reject_trip_date_outside_year',tripValid,a=>a.transportTrips292[0].date='2028-01-01');
 reject('reject_maintenance_without_vehicle_audit',progress,a=>a.v12.operationLedger=a.v12.operationLedger.filter(r=>r.action!=='maintenanceVehicleStatus512'));
 reject('reject_maintenance_without_vehicle_state',progress,a=>a.buses[0].status='active');
 reject('reject_move_in_progress_maintenance',complete,a=>a.vehicleMaintenance292[0].busId='B2');
 reject('reject_forged_fuel_total',fuel,a=>a.fuelTransactions292[0].total=1);
 reject('reject_fuel_date_outside_year',fuel,a=>a.fuelTransactions292[0].date='2028-01-01');
 reject('reject_missing_financial_cost_center_audit',maintenanceExpense,a=>a.v12.operationLedger=a.v12.operationLedger.filter(r=>!(r.kind==='financialManagement292'&&r.table==='financialCostCenters292')));
 reject('reject_forged_cost_center',maintenanceExpense,a=>a.financialCostCenters292[0].name='FORGED CENTER');
 reject('reject_unmatched_maintenance_cost',maintenanceExpense,a=>a.vehicleMaintenance292[0].cost=1);
 reject('reject_unknown_expense_voucher',fuelExpense,a=>a.fuelTransactions292[0].expenseVoucherId='UNKNOWN512');
 reject('reject_unknown_source_cost_center',fuelExpense,a=>a.fuelTransactions292[0].costCenterId='UNKNOWN512');
 reject('reject_one_voucher_for_two_sources',mixed,a=>a.fuelTransactions292[0].expenseVoucherId=a.vehicleMaintenance292[0].expenseVoucherId);
 reject('reject_trip_event_without_status_audit',event,a=>a.v12.operationLedger=a.v12.operationLedger.filter(r=>r.action!=='tripEventStatus512'));
 reject('reject_closed_financial_period',fuelExpense,(a,b)=>{for(const d of [a,b])d.v12.ledger250={...(d.v12.ledger250||{}),periods:[{id:'CLOSED512',from:'2026-10-01',to:'2026-10-31',status:'closed'}]};});
 assert.equal(cases.filter(c=>c.accepted).length,15);assert.equal(cases.filter(c=>!c.accepted).length,17);
 return {format:'synthetic-transport-repair512',version:512,syntheticOnly:true,actualUiHandlers:true,originalQueuePlanner:true,sourceHashes:Object.fromEntries(tracked.map(p=>[p,digest(path.join(root,p))])),positiveCases:15,negativeCases:17,cases};
}
if(require.main===module)build().then(result=>{const json=JSON.stringify(result);if(process.argv[2])fs.writeFileSync(process.argv[2],json);else process.stdout.write(json);}).catch(error=>{console.error(error.stack);process.exitCode=1;});
module.exports={build};
