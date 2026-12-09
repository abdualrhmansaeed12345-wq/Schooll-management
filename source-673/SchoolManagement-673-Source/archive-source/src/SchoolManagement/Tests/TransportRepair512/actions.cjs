'use strict';
async function trip(h,values={}){
 await h.click('trip-new');await h.submit('tm292Trip',{tm292TripRoute:'R1',tm292TripDate:'2026-10-29',tm292TripDirection:'morning',tm292TripSequence:'1',...values});
 return h.database.transportTrips292.at(-1);
}
async function fleet(h,kind,values={},id=''){
 await h.click(kind+(id?'-edit':'-new'),id);
 const defaults=id?{}:{tm292FleetBus:'B1',tm292FleetText:'Synthetic '+kind+' service',tm292FleetAmount:kind==='fuel'?'100':'1000',tm292FleetDate:'2026-10-29',...(kind==='fuel'?{tm292FuelQty:'20',tm292Odometer:'5000'}:{})};
 await h.submit('tm292Fleet',{...defaults,...values});
 return h.database[kind==='fuel'?'fuelTransactions292':'vehicleMaintenance292'].find(row=>String(row.id)===String(id))||h.database[kind==='fuel'?'fuelTransactions292':'vehicleMaintenance292'].at(-1);
}
async function expense(h,kind,id,values={}){
 await h.click('expense-post',id,kind);await h.submit('tm512Expense',{tm512ExpenseAccount:'CASH512',tm512ExpenseDate:'2026-10-29',...values});
 return h.database.financialVouchers.at(-1);
}
module.exports={trip,fleet,expense};
