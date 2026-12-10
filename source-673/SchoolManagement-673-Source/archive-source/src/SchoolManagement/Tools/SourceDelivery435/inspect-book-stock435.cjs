'use strict';
// Read-only, bounded inventory diagnostics. No students, passwords or connection secrets printed.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),{DatabaseSync}=require('node:sqlite');
const root=path.resolve(__dirname,'../..');
const file=path.resolve(root,process.argv[2]||'bin/Release/net10.0-windows10.0.19041.0/win-x64/SchoolData/school-management-v1393.db3');
if(!file.startsWith(root+path.sep))throw Error('Diagnostic path outside project refused');
let db;
try {
 db=new DatabaseSync(file,{readOnly:true});db.exec('PRAGMA query_only=ON');
 const row=db.prepare('SELECT school_id,payload_json FROM workspace_snapshot WHERE is_demo=0 ORDER BY sequence DESC LIMIT 1').get();if(!row)throw Error('No official workspace in selected in-folder database');
 const parse=x=>JSON.parse(typeof x==='string'?x:Buffer.from(x).toString('utf8'));
 const envelope=parse(row.payload_json),raw=envelope.database||envelope;
 let bytes=0,parts=0;
 function expand(value,depth=0){if(depth>12)throw Error('Part nesting limit');if(!value||typeof value!=='object')return value;if(value.$schoolPart311){const r=db.prepare('SELECT data_gzip,bytes FROM workspace_parts311 WHERE sha256=?').get(value.$schoolPart311);if(!r||Number(r.bytes)>8*1024*1024)throw Error('Missing or oversized inventory part');bytes+=Number(r.bytes);parts++;if(bytes>32*1024*1024||parts>5000)throw Error('Diagnostic size limit');return expand(parse(zlib.gunzipSync(Buffer.from(r.data_gzip),{maxOutputLength:8*1024*1024})),depth+1);}if(value.$schoolArray311)return value.$schoolArray311.flatMap(k=>expand({$schoolPart311:k},depth+1));if(Array.isArray(value))return value.map(x=>expand(x,depth+1));return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,expand(v,depth+1)]));}
 const names=['schoolBooks','schoolWarehouses','bookPurchases','invoices','bookDistributions','inventoryMovements292','inventoryReservations292','stockTransfers','stockAdjustments','classes','subjects','classCurricula'];
 const d={settings:{academicYearId:raw.settings?.academicYearId,curriculumConfiguredScopes:expand(raw.settings?.curriculumConfiguredScopes)||[]},v12:{}};
 for(const key of names)d[key]=expand(raw[key])||[];
 const E=require('../../Resources/Raw/erp-core.js');E.invalidateStock();
 const counts=Object.fromEntries(names.map(k=>[k,Array.isArray(d[k])?d[k].length:'invalid']));
 const purchases=d.bookPurchases.filter(E.active).slice(-8).map(p=>({id:p.id,status:p.status,yearId:p.yearId,warehouseId:p.warehouseId,warehouseExists:d.schoolWarehouses.some(w=>E.same(w.id,p.warehouseId)),inventorySource:p.inventorySource,lines:(p.lines||[]).slice(0,16).map(l=>({bookId:l.bookId,itemType:l.itemType,quantity:l.quantity,bookExists:d.schoolBooks.some(b=>E.same(b.id,l.bookId)),bookClass:d.schoolBooks.find(b=>E.same(b.id,l.bookId))?.classId,salePrice:E.bookPrice(d,d.schoolBooks.find(b=>E.same(b.id,l.bookId))),unitCost:l.unitCost,purchaseSalePrice:l.salePrice,physical:E.physicalStock(d,l.bookId,p.warehouseId),sellable:E.stock(d,l.bookId,p.warehouseId)}))}));
 const bookAliases=d.schoolBooks.filter(E.active).map(b=>({id:b.id,classId:b.classId,subjectId:b.subjectId,name:b.name}));
 console.log(JSON.stringify({readOnly:true,schoolId:row.school_id,counts,purchases,bookAliases:bookAliases.slice(0,2),warehouses:d.schoolWarehouses.map(w=>({id:w.id,name:w.name,active:w.active})),bytesRead:bytes}));
} catch(e){console.error(JSON.stringify({ok:false,name:e.name,code:e.code||'',message:'Inventory diagnostic could not complete; no data was written.'}));process.exitCode=1;} finally{db?.close();}
