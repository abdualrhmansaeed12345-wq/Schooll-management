'use strict';
const Q=require('../Sync445/year-fixture.cjs'),N=require('../Transport509/fixture.cjs'),C=require('../../Resources/Raw/recurring-expenses534-core.js'),D=require('../../Resources/Raw/operation-delta250.js'),L=require('../../Resources/Raw/ledger250-core.js'),A=require('../../Resources/Raw/accounting-v56-core.js'),Batch=require('../../Resources/Raw/operation-batch305.js');
const same=(a,b)=>String(a??'')===String(b??''),copy=structuredClone,at='2026-11-21T00:00:00.000Z';let counter=0;
function fixture(){const d=Q.fixture();d.settings.allowNegativeFinancialBalance=true;return d;}
function command(action,extra={}){return {id:'QA534-'+(++counter),at,action,...extra};}
function validate(b,a,actor=b.users[0]){const changes=D.diff(b,a);return N.ctx.SchoolNativeApi337.validate({before:b,after:D.apply(b,changes),changes,actor});}
function run(d,action,extra={},actor=d.users[0]){const before=copy(d),c=command(action,extra),value=C.apply(d,actor,c);validate(before,d,actor);return {before,after:copy(d),command:c,value};}
function define(d,extra={}){return run(d,'define',{input:{id:'RENT534',name:'إيجار المبنى',kind:'rent',beneficiary:'مؤجر تجريبي',amount:200000,currency:'YER',start:'2026-11-01',end:'2027-08-31',frequency:'monthly',dueDay:1,...extra}});}
function schedule(d,until='2027-01-31',amounts){return run(d,'schedule',{obligationId:'RENT534',until,...(amounts?{amounts}:{})});}
function pay(d,allocations,extra={}){return run(d,'pay',{obligationId:'RENT534',date:'2026-11-21',accountId:'CASH1',allocations:allocations.map(([period,amount])=>({dueId:'RENT534:'+period,amount})),...extra});}
function recognize(d,period='2026-11'){return run(d,'recognize',{date:period+'-21',dueIds:['RENT534:'+period]});}
function balance(d,accountId,filter={}){return Math.round(L.book(d).entries.filter(e=>(!filter.from||e.date>=filter.from)&&(!filter.to||e.date<=filter.to)).flatMap(e=>e.lines).filter(l=>l.accountId===accountId).reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0)*100)/100;}

module.exports={fixture,command,run,define,schedule,pay,recognize,validate,balance};

