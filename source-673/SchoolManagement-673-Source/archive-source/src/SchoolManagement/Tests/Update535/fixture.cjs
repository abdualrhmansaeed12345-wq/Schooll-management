'use strict';
const fs=require('node:fs'),vm=require('node:vm'),H=require('../Update534/fixture.cjs'),N=require('../Transport509/fixture.cjs'),Native=require('../Regression451/notification-fixtures451.cjs');
function client(d){const ctx=Native.native();ctx.db=structuredClone(d);ctx.currentUser=ctx.db.users[0];
 // Install the exact production UI wrappers, not an imitation of their effects.
 let source=fs.readFileSync('Resources/Raw/v60-system.js','utf8'),start=source.indexOf('function installFinancialNotifications()'),end=source.indexOf('\n',start);
 vm.runInContext('(function(w,C){'+source.slice(start,end)+';installFinancialNotifications();})(window,()=>SchoolV60Core)',ctx);
 source=fs.readFileSync('Resources/Raw/financial-management292.js','utf8');start=source.indexOf('function installApprovalHooks()');end=source.indexOf('\n',start);
 vm.runInContext('(function(w,Core,D){'+source.slice(start,end)+';installApprovalHooks();})(window,SchoolFinancialManagement292Core,()=>db)',ctx);return ctx;}
function setup(approval=false){const d=H.fixture();if(approval)N.ctx.SchoolFinancialManagement292Core.saveSettings(d,d.users[0],{requireApproval:true,separationOfDuties:true});H.define(d);H.schedule(d);return d;}
function post(d,version=1){const c=client(d),before=structuredClone(d),cmd=H.command('pay',{...(version?{effectsVersion535:version}:{}),obligationId:'RENT534',date:'2026-11-21',accountId:'CASH1',allocations:[{dueId:'RENT534:2026-11',amount:200000}]});c.SchoolRecurringExpenses534.apply(c.db,c.currentUser,cmd);return {c,before,cmd,after:JSON.parse(JSON.stringify(c.db))};}

module.exports={client,setup,post};
