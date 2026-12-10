'use strict';
// Aggregate existing, independently versioned evidence. Never infer that an
// older compiled-stage result tested the newest backend or every app action.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..'),folder=path.join(root,'artifacts/Sync445');
const specs=[
 ['paired-performance-baseline','PERFORMANCE_BASELINE.json',false],
 ['staff-full-fix-and-safety','STAFF_LEAVE_FIXED.json',true],
 ['staff-final-receipt-replay','STAFF_LEAVE_FINAL_STATUS.json',true],
 ['financial-eleven-originals-and-four-negatives','FINANCIAL_MANAGEMENT_HTTP_FIXED.json',true],
 ['financial-final-receipts-and-one-fresh-transfer','FINANCIAL_MANAGEMENT_HTTP_RELEASE_RECEIPTS.json',true],
 ['modern-year-close-reopen-and-negatives','YEAR_LIFECYCLE_HTTP_LIFECYCLE.json',true],
 ['year-826-account-capacity','YEAR_LIFECYCLE_HTTP_CAPACITY.json',true],
 ['year-first-use-compatibility-baseline','YEAR_LIFECYCLE_HTTP_BASELINEREPLAYCREATION.json',false],
 ['year-first-use-original-creation-replay','YEAR_LIFECYCLE_HTTP_REPLAYCREATION.json',true],
 ['five-operating-years-real-import','HISTORY_HTTP_IMPORTONLY_INITIALIZED.json',true],
 ['five-operating-years-current-business',fs.existsSync(path.join(folder,'HISTORY_HTTP_REPLAYOPERATIONS_INITIALIZED.json'))?'HISTORY_HTTP_REPLAYOPERATIONS_INITIALIZED.json':'HISTORY_HTTP_OPERATIONS_INITIALIZED.json',true],
 ['ordinary-receipt-history-scope-and-safety','RECEIPT_SCOPE_FINAL445.json',true]
];
const stages=specs.map(([stage,name,required])=>{const file=path.join(folder,name);if(!fs.existsSync(file))return{stage,required,present:false,ok:false,evidence:'artifacts/Sync445/'+name};const r=JSON.parse(fs.readFileSync(file,'utf8'));return{stage,required,present:true,ok:r.ok===true,checks:r.checksPassed??r.checks?.length,backendAssemblySha256:r.backendAssemblySha256,backendDirectory:r.backendDirectory,evidence:'artifacts/Sync445/'+name,checkedUtc:r.checkedUtc,caseOutcomes:(r.matrix||r.cases||[]).map(c=>({label:c.label,name:c.name,status:c.status||(c.rejected?.length?'Rejected':'NoRejectedResponseRecorded'),checks:c.checks,alreadyApplied:c.rejected?.length?false:c.alreadyApplied,parts:c.parts,changeCount:c.changeCount})),failures:(r.failures||[]).map(f=>({label:f.label,error:f.error})),firstUseOriginals:r.originalIdsHashesAndWireRetained===true||r.originalsJournal};});
const report={format:'synthetic-qa445-summary',ok:stages.filter(s=>s.required).every(s=>s.present&&s.ok),stages,failedOrPending:stages.filter(s=>s.required&&(!s.present||!s.ok)).map(s=>s.stage),semantics:{eachStageNamesItsActualCompiledBackend:true,baselinePerformanceIsNotAClaimOfNewBackendSpeed:true,checksAreAssertionsNotCountsOfDistinctSupportedFeatures:true,receiptReplayDoesNotRepeatFirstBusinessApplication:true,financialExpectedDatabaseIsExactOriginalDeltaEffect:true,localUpdateClocksNotTransmittedByExistingDelta:true,legacyIdsHashesAndPayloadsNotRewritten:true},limits:{allApplicationActionsVerified:false,completedYearAcademicCapacityPupils:2,yearPermissionAccountCapacity:826,binaryFinancialAttachmentsTested:false,fxTransferSupportClaimed:false,physicalPhoneTested:false,remoteVpnPhoneRoundtripTested:false,syntheticDataOnly:true,productionDataChanged:false},checkedUtc:new Date().toISOString()};
fs.writeFileSync(path.join(folder,'QA445_FINAL.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,stages:stages.length,failedOrPending:report.failedOrPending,output:'artifacts/Sync445/QA445_FINAL.json'}));
