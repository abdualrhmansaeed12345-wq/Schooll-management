'use strict';
// Native rendering smoke test independent of the unavailable Sync445 fixture.
// Not a replacement for the actual school report-template regression.
const fs=require('node:fs'),path=require('node:path'),out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
for(const [name,title] of Object.entries({credentials:'بيانات الدخول التجريبية',invoice:'فاتورة تجريبية',academic:'كشف درجات تجريبي',a5:'اختبار A5'})){
 const html='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>@page{size:'+(name==='a5'?'A5':'A4')+' portrait;margin:8mm}body{font-family:Arial}table{border-collapse:collapse}td{border:1px solid;padding:8px}</style></head><body><h1>'+title+'</h1><table><tr><td>سجل اصطناعي</td><td>123</td></tr></table></body></html>';
 fs.writeFileSync(path.join(out,name+'.html'),html);
}
fs.writeFileSync(path.join(out,'SYNTHETIC635'),'synthetic only');
