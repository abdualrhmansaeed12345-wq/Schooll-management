(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolNotificationRoutes255=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
function destination(n){
 if(n?.type==='grade_publication404')return 'grades';
 if(n?.sourceType==='gradeSubmissions'||n?.type==='grade_workflow')return 'workflowApprovalsV121';
 const explicit=String(n?.targetRoute||'');if(explicit==='permissionRequests')return 'leaveRequestsV12';if(new Set(['students','invoices','installments250','attendance','evaluations','appointmentsV12','holidaysV12','grades','textbooksV12','deviceReleaseV15','notificationsV12','leaveRequestsV12','onlineRegistrationReview275','onlinePaymentReview275']).has(explicit))return explicit;
 const kind=String([n?.requestKind,n?.sourceType,n?.type,n?.title].filter(Boolean).join(' ')).toLowerCase();
 if(n?.sourceType==='registrationPeriod')return 'registrationSettings275';
 if(/onlinepaymentrequests|دفعة بنكية|تحويل بنكي/.test(kind))return 'onlinePaymentReview275';
 if(/registrationrequests|طلب تسجيل إلكتروني|التسجيل الإلكتروني/.test(kind))return 'onlineRegistrationReview275';
 if(/deviceaccess|device_access|اعتماد أجهزة|جهاز إضافي/.test(kind))return 'deviceReleaseV15';
 if(n?.requestKind==='grade'||/طلب.*درج|grade.*request/.test(kind))return 'workflowApprovalsV121';
 if(n?.requestKind==='leave'||/طلب.*عذر|leave.*request/.test(kind))return 'leaveRequestsV12';
 if(n?.requestKind==='data'||/طلب.*تعديل|data.*request/.test(kind))return 'dataRequestsV12';
 if(/تقييم|evaluation/.test(kind))return 'evaluations';
 if(/قسط|installment/.test(kind))return 'installments250';
 if(/فاتور|invoice/.test(kind))return 'invoices';
 if(/موعد|appointment|مقابلة/.test(kind))return 'appointmentsV12';
 if(/إجازة رسمي|عطلة|holiday/.test(kind))return 'holidaysV12';
 if(/حضور|غياب|تأخر|attendance|absence/.test(kind))return 'attendance';
 if(/درجات|نتائج|grade|result/.test(kind))return 'grades';
 if(/كتاب|مخزن|purchase|book/.test(kind))return 'textbooksV12';
 if(/راتب|سلفة|سند|salary|voucher/.test(kind))return 'financeV8';
 if(/تعميم|announcement/.test(kind))return 'announcements';
 if(n?.studentId)return 'students';
 return 'notificationsV12';
}
function open(n,w=typeof window==='undefined'?null:window){
 if(!w||!n)return false;
 if(n.sourceType==='systemUpdate250'||n.type==='appUpdate'){const url=String(n.storeUrl||n.actionUrl||'');if(/^https:\/\//i.test(url)){w.open?.(url,'_blank','noopener');return true;}w.SchoolPortal?.notify?.('التحديث متاح من صفحة التطبيق في المتجر.');return true;}
 const route=destination(n),go=w.SchoolV1393Revision?.go||w.go;
 if(n.sourceType==='registrationPeriod'&&['parent','student'].includes(w.SchoolPortalCore?.role?.(w.currentUser))){w.SchoolPortalTabs?.home?.();return true;}
 if(route==='deviceReleaseV15'&&w.SchoolDeviceAccess250?.openReview){w.SchoolDeviceAccess250.openReview(n.requestId||n.sourceId||'');return true;}
 if(typeof go!=='function')return false;
 go(route);
 if(route==='workflowApprovalsV121')w.SchoolGradeWorkflow?.openReview?.(n.sourceId||n.requestId||'',n);
 if(route==='students'&&n.studentId)w.setTimeout?.(()=>w.SchoolWorkspace?.focusRecord?.(n.studentId),120);
 return true;
}
return{destination,open};
});
