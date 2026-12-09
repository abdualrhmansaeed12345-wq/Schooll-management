#if DESKTOP_QA && WINDOWS
using System;
using System.IO;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Text.Json;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private bool _desktopSetupQaStarted;
    private void BeginDesktopSetupQa()
    {
        if (Environment.GetEnvironmentVariable("SCHOOL_QA326_DRIVER")=="1") return;
        if (_desktopSetupQaStarted || !_pageReady) return;
        _desktopSetupQaStarted = true;
        File.WriteAllText(Path.Combine(SchoolStorage.AppDataDirectory, "webview-ready253.json"),
            JsonSerializer.Serialize(new { ready=true, loginVisible=true, embeddedUi=true }));
        if (Environment.GetEnvironmentVariable("SCHOOL_QA_SYNC407")=="1") _ = RunRendererRecoveryQa407Async();
        else if (Environment.GetEnvironmentVariable("SCHOOL_QA_BACKUP406")=="1") _ = PreparePortableBackupUiQa406Async();
        else if (Environment.GetEnvironmentVariable("SCHOOL_DESKTOP_QA_ROUTES")=="1") _ = RunRouteAuditQaAsync(); else _ = RunDesktopSetupQaAsync();
    }
    private async Task RunRouteAuditQaAsync()
    {
        var path=Path.Combine(SchoolStorage.AppDataDirectory,"route-audit258.json");
        var rows=new List<object>();
        try
        {
            await _webView.EvaluateJavaScriptAsync("(()=>{const u={id:'qa-admin',username:'qaadmin',role:'مدير',isFullAdmin:true,active:true,permissions:{}};currentUser=u;window.currentUser=u;window.db=db;db.users=[u,{id:2,role:'معلم',staffId:1,active:true}];db.staff=[{id:1,name:'معلم اختبار',active:true}];db.classes=[{id:1,name:'الأول أ',grade:'الأول',section:'أ'}];db.guardians=Array.from({length:16},(_,i)=>({id:i+1,name:'ولي اختبار '+(i+1)}));db.students=[{id:1,name:'طالب اختبار',classId:1,guardianId:1}];db.leaves=[];db.evaluations=[];db.settings.firstRunSetupRequired=false;db.settings.schoolName='مدرسة فحص معزولة';db.v12=db.v12||{};db.v12.schoolProfile=db.v12.schoolProfile||{};db.v12.schoolProfile.configured=true;document.getElementById('loginView')?.classList.add('hidden');document.getElementById('shellView')?.classList.remove('hidden');return 'ready'})()");
            var catalogText=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("SchoolNavigation.catalogAll().map(x=>x.route).join('|')"));
            var routeNames=new List<string>(catalogText.Split('|',StringSplitOptions.RemoveEmptyEntries));
            foreach (var route in routeNames)
            {
                var routeArg=JsonSerializer.Serialize(route);
                var nav=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("(()=>{try{window.go("+routeArg+");return 'ok'}catch(e){return 'error: '+(e.stack||e.message).slice(0,1200)}})()"));
                await Task.Delay(120);
                var page=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("JSON.stringify({title:document.getElementById('headerTitle')?.textContent||'',text:(document.getElementById('content')?.innerText||'').slice(0,220)})"));
                var uiCheck=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("(()=>{const r="+routeArg+";const checks={resultImportV12:()=>!!document.getElementById('v1393tHistoricalYear'),studentResultPrint265:()=>!!document.getElementById('sr265Year')&&!!document.getElementById('sr265Class')&&!!document.getElementById('sr265Student')&&!!document.getElementById('sr265Show')&&document.getElementById('sr265Print')?.textContent==='طباعة',historicalResultsV1393T:()=>!!document.getElementById('v1393tHistoricalYear')&&!!document.getElementById('v1393tHistoricalTerm')&&!!document.getElementById('v1393tHistoricalSheet')&&!!document.getElementById('v1393tHistoricalPreview'),guardians:()=>{const root=document.getElementById('v1393tGuardianRows'),input=document.getElementById('v1393tGuardianSearch');if(!root||!input)return false;const first=root.querySelectorAll('.v1393t-row').length;input.value='ولي اختبار 15';SchoolV1393Targeted.filterGuardianClass();return first===10&&root.querySelectorAll('.v1393t-row').length===1&&root.textContent.includes('ولي اختبار 15')},schoolStructureV12:()=>{const btn=[...document.querySelectorAll('#content button')].find(x=>x.getAttribute('onclick')==='SchoolStructureV55.show()');if(!btn)return false;btn.click();const linked=!!document.getElementById('ss55FloorName')&&!!document.getElementById('ss55RoomName')&&!!document.getElementById('ss55StudentSearch');[...document.querySelectorAll('#content button')].find(x=>x.textContent.includes('رجوع إلى الفصول'))?.click();return linked&&!![...document.querySelectorAll('#content button')].find(x=>x.getAttribute('onclick')==='SchoolStructureV55.show()')},bookPurchases:()=>{SchoolErp.purchaseForm();const dialog=document.getElementById('erpDialog');const ok=dialog?.classList.contains('erp-doc-purchase')&&!!dialog.querySelector('#v34PurchaseSupplier')&&dialog.querySelector('#v34PurchaseNumber')?.readOnly&&dialog.querySelector('#v34PurchaseSalePrice')&&dialog.textContent.includes('المورد (اختياري)')&&!!dialog.querySelector('[data-save-print]');dialog?.remove();return !!ok},invoices:()=>{SchoolErp.invoiceForm();const dialog=document.getElementById('erpDialog');const ok=dialog?.classList.contains('erp-doc-student')&&!!dialog.querySelector('#erpStudent')&&dialog.querySelector('#erpNumber')?.readOnly&&dialog.textContent.includes('تفاصيل الرسوم والكتب');dialog?.remove();return !!ok},textbooksV12:()=>!!document.querySelector('#content .school-books-quick [data-erp=supplier]')&&!!document.querySelector('#content .school-books-quick [data-erp=store]'),syncTenantV12:()=>document.getElementById('v133SyncUrl')?.value==='',notificationsV12:()=>!!document.getElementById('notificationAdmin255'),schoolSettings:()=>!!document.querySelector('[data-system-section=policies]'),changeOwnPasswordV12:()=>!!document.getElementById('sdPasswordDialog'),staffKioskV12:()=>document.querySelectorAll('[data-sn-route=staffKioskV12]').length===1};return String((checks[r]||(()=>true))());})()"));
                rows.Add(new { route, nav, page, uiCheck });
            }
            var operations=new List<object>();
            foreach(var probe in new [] {
                "(()=>{try{window.go('leaves');openEntity('leaves',0);document.getElementById('f_staffId').value='1';document.getElementById('f_from').value='2026-09-24';document.getElementById('f_to').value='2026-09-25';document.getElementById('f_reason').value='اختبار';return String(saveEntity('leaves',0))+'|'+db.leaves.length}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{window.go('evaluations');openEntity('evaluations',0);document.getElementById('f_staffId').value='1';document.getElementById('f_date').value='2026-09-24';document.getElementById('f_score').value='88';return String(saveEntity('evaluations',0))+'|'+db.evaluations.length+'|'+(document.getElementById('toast')?.textContent||'')}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{window.go('holidaysV12');SchoolV12.editHoliday('');document.getElementById('v12HolidayTitle').value='اختبار إجازة';document.getElementById('v12HolidayStart').value='2026-09-24';document.getElementById('v12HolidayEnd').value='2026-09-25';SchoolV12.saveHoliday('');return String(db.v12.holidays.length)}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{window.go('appointmentsV12');SchoolV12.newAppointment();document.getElementById('v12ApptClass').value='1';SchoolV12.updateApptGuardians();document.getElementById('v12ApptGuardian').value='1';SchoolV12.updateApptStudents();document.getElementById('v12ApptStudent').value='1';document.getElementById('v12ApptEmployee').value='1';document.getElementById('v12ApptDate').value='2026-09-24';document.getElementById('v12ApptTime').value='09:00';SchoolV12.saveAppointment();return String(db.v12.appointments.length)}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{SchoolFeePolicy250Integration.install();const y=db.settings.academicYearId||1,c='QA-C3',sid='QA-S3',gid='QA-G3',bid='QA-B3';db.classes.push({id:c,name:'ثالث اختبار',active:true});db.students.push({id:sid,name:'طالب أقساط اختبار',classId:c,guardianId:gid,active:true});db.enrollments=db.enrollments||[];db.enrollments.push({id:'QA-E3',studentId:sid,classId:c,yearId:y,status:'active'});db.feePlans=db.feePlans||[];db.feePlans.push({id:'QA-F3',name:'رسوم ثالث اختبار',classId:c,yearId:y,term:'الفصل الأول',amount:400000,active:true});db.users.push({id:'QA-P3',role:'parent',guardianId:gid,active:true});SchoolFeePolicy250.save(db,currentUser,{classId:c,firstPercent:50,secondPercent:50,firstCount:3,secondCount:3,firstStart:'2026-09-01',secondStart:'2027-02-01',fullPaymentDiscount:0,siblingThreshold:3,siblingDiscount:0,notificationDays:3,autoInstallments:true,freeStudentIds:[]});const spec={batchId:bid,classId:c,term:'الفصل الأول',studentIds:[sid],selections:[{type:'fee',id:'QA-F3'}],discount:0,date:'2026-09-23',dueDate:'2026-09-23'},count=db.invoices.length,preview=SchoolBillingCore.preview(db,currentUser,spec);if(db.invoices.length!==count)throw Error('preview modified live invoices');const result=SchoolBillingCore.commit(db,currentUser,spec),invoice=result.invoices[0],plan=(db.v12.installmentPlans||[]).find(p=>p.invoiceId===invoice.id);if(!plan||plan.schedule.length!==6)throw Error('missing installment plan');SchoolNotifications250.planCreated(invoice,plan);const notice=(db.v12.notifications||[]).find(n=>n.sourceId===plan.id);if(!notice||notice.studentId!==sid||!notice.recipients.includes('QA-P3'))throw Error('wrong parent notification');return 'true|'+result.count+'|'+plan.schedule.length}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{window.go('schoolStructureV12');SchoolClassStudyTypes250.open(0);const name='ثالث اختبار إضافي';document.getElementById('clName').value=name;document.getElementById('clOrder').value='3';document.getElementById('clStudyType').value='primary';document.getElementById('clGender').value='boys';document.getElementById('clSection').value='QA';SchoolClassStudyTypes250.save('');const row=db.classes.find(x=>x.name===name&&x.gender==='boys');if(!row)throw Error(document.getElementById('clStudyError')?.textContent||'class was not saved');return 'true|'+row.id}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{db.years=db.years||[];db.years.push({id:'QA-OLD',name:'2025 / 2026',start:'2025-09-01'});window.go('historicalResultsV1393T');document.getElementById('v1393tHistoricalYear').value='QA-OLD';const sheet={name:'الأول أ',rows:[['الصف: الأول أ','للعام الدراسي: 2025/2026'],['اسم الطالب','الرياضيات','','','المجموع الكلي','النتيجة'],['','محصلة','نهاية الفصل','مجموع','',''],['',20,30,50,50,''],['طالب اختبار',20,25,45,45,'ناجح']]};const sheet2={name:'الأول الثانوي',rows:[['الصف: الأول الثانوي','للعام الدراسي: 2025/2026'],['اسم الطالب','الرياضيات','','','المجموع الكلي','النتيجة'],['','محصلة','نهاية الفصل','مجموع','',''],['',20,30,50,50,''],['طالب ثانوي اختبار',10,11,21,21,'ناجح']]};SchoolV1393Targeted.prepareHistorical({fileName:'qa-results.xlsx',sheets:[sheet,sheet2]});const picker=document.getElementById('v1393tHistoricalSheet');if(picker?.options.length!==3)throw Error('class selector missing');picker.value='0';SchoolV1393Targeted.updateHistoricalSheetSelection();if(document.getElementById('v1393tHistoricalPreview')?.innerText.includes('الأول الثانوي'))throw Error('single-class preview includes another class');if(!document.getElementById('v1393tHistoricalPreview')?.innerText.includes('طالب'))throw Error('preview missing');window.__qaImport265='pending';SchoolV1393Targeted.commitHistoricalResults().then(()=>{try{const dialog=document.getElementById('v265ResultImportDialog');if(!dialog?.innerText.includes('تم اعتماد النتائج'))throw Error(dialog?.innerText||'commit dialog missing');if(!db.grades.some(g=>String(g.studentId)==='1'&&String(g.yearId)==='QA-OLD'&&Number(g.total)===45&&Number(g.assessment)===20&&Number(g.termExam)===25))throw Error('grade components were not saved');if(db.students.some(s=>s.name==='طالب ثانوي اختبار'))throw Error('unselected class was imported');if(!document.getElementById('content')?.innerText.includes('qa-results.xlsx'))throw Error('saved sheet not listed');dialog.remove();window.__qaImport265='true|result-import'}catch(e){window.__qaImport265='error:'+e.message}},e=>window.__qaImport265='error:'+e.message);return 'true|queued'}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{db.classes.push({id:'QA-ARCH',name:'مؤرشف اختبار',active:false});db.students.push({id:'QA-ARCH-S',name:'طالب مؤرشف',historicalOnly:true});db.enrollments.push({id:'QA-ARCH-E',yearId:'QA-OLD',classId:'QA-ARCH',studentId:'QA-ARCH-S'});window.go('studentResultPrint265');const year=document.getElementById('sr265Year');year.value='QA-OLD';year.dispatchEvent(new Event('change'));if(![...document.getElementById('sr265Class').options].some(x=>x.value==='QA-ARCH'))throw Error('archived class unavailable');document.getElementById('sr265Class').value='1';document.getElementById('sr265Class').dispatchEvent(new Event('change'));document.getElementById('sr265Student').value='1';document.getElementById('sr265Student').dispatchEvent(new Event('change'));SchoolResultPrint265.preview();if(!document.getElementById('sr265Preview')?.srcdoc.includes('طالب اختبار'))throw Error('result preview missing');let printed='';const old=SchoolPrint.html;SchoolPrint.html=html=>{printed=html;};try{SchoolResultPrint265.print();}finally{SchoolPrint.html=old;}if(!printed.includes('size:A4')||!printed.includes('طالب اختبار')||!printed.includes('الرياضيات')||!printed.includes('45'))throw Error('result print content missing');return 'true|result-print'}catch(e){return 'error:'+e.message}})()",
                "(()=>{try{const content=document.getElementById('content'),filler=document.createElement('div');filler.style.height='2400px';content.appendChild(filler);document.scrollingElement.scrollTop=0;document.body.scrollTop=0;const e=new WheelEvent('wheel',{deltaY:300,bubbles:true,cancelable:true}),target=content.firstElementChild||content;target.dispatchEvent(e);const moved=Math.max(document.scrollingElement.scrollTop,document.body.scrollTop);filler.remove();if(moved<100)throw Error('wheel did not scroll page from content');return 'true|'+moved}catch(e){return 'error:'+e.message}})()"
            })
            {
                var result=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync(probe));
                if (probe.Contains("qa-results.xlsx"))
                {
                    for (var wait=0; wait<80; wait++)
                    {
                        result=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(window.__qaImport265||'pending')"));
                        if (result!="pending") break;
                        await Task.Delay(400);
                    }
                }
                operations.Add(new { probe=operations.Count, result });
            }
            await File.WriteAllTextAsync(path,JsonSerializer.Serialize(new { routes=rows, operations }));
        }
        catch(Exception ex)
        {
            await File.WriteAllTextAsync(path,JsonSerializer.Serialize(new { error=ex.Message, rows }));
        }
    }    private async Task WaitSetupQaAsync(string predicate)
    {
        for (var i=0; i<150; i++)
        {
            try { if (NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!("+predicate+"))").WaitAsync(TimeSpan.FromSeconds(5))) == "true") return; }
            catch { }
            await Task.Delay(400);
        }
        throw new TimeoutException("Native QA condition: "+predicate);
    }
    private async Task RunDesktopSetupQaAsync()
    {
        var steps=new List<string>();var path=Path.Combine(SchoolStorage.AppDataDirectory,"desktop-setup-smoke.json");
        try
        {
            await Task.Delay(1000);
            await WaitSetupQaAsync("window.SchoolWorkspaceEntry && window.SchoolSchoolSetup && !window.currentUser && !window.SchoolEntryIsolation.demo");steps.Add("official_login_ready");
            await _webView.EvaluateJavaScriptAsync("document.querySelector('[data-entry-demo=teacher]').click();'clicked'");
            await WaitSetupQaAsync("window.currentUser?.username==='teacherqa' && window.SchoolEntryIsolation?.demo && document.getElementById('schoolPortal')?.innerText.includes('محمد')");
            if(_webView.Opacity!=1||_webView.InputTransparent)throw new InvalidOperationException("Demo document loaded but native visibility remained blocked.");steps.Add("native_windows_demo_visible_and_logged_in");
            await _webView.EvaluateJavaScriptAsync("document.querySelector('#schoolPortal [data-sp=logout]').click();'clicked'");
            await WaitSetupQaAsync("window.SchoolEntryIsolation && !window.SchoolEntryIsolation.demo && !window.currentUser && !document.getElementById('loginView').classList.contains('hidden')");steps.Add("native_logout_returned_to_login");
            await _webView.EvaluateJavaScriptAsync("document.getElementById('spLoginUsername').value='admin';document.getElementById('spLoginPassword').value='1234';document.getElementById('spLoginSubmit').click();'clicked'");
            await WaitSetupQaAsync("window.currentUser?.username==='admin' && window.SchoolSchoolSetup?.localSession() && document.getElementById('schoolSetupForm')");steps.Add("local_admin_setup_without_server");
            await Task.Delay(800);
            await _webView.EvaluateJavaScriptAsync("const f=document.getElementById('schoolSetupForm').elements;f.schoolName.value='مدرسة اختبار Windows المعزولة';f.ownerUsername.value='windowsschoolqa';f.ownerPassword.value='LocalQA240Only';f.confirmPassword.value='LocalQA240Only';f.endpoint.value='https://school.test/api.php';document.querySelector('#schoolSetupForm [type=submit]').click();'clicked'");
            await WaitSetupQaAsync("window.currentUser?.username==='windowsschoolqa' && !!window.currentUser?.passwordHash && window.db.settings.localSetupPending===true");steps.Add("native_local_owner_settings_saved");
            var probeUrl = Environment.GetEnvironmentVariable("SCHOOL_QA_HTTPS_HEALTH_URL");
            if (!string.IsNullOrWhiteSpace(probeUrl))
            {
                var publicUrl = JsonSerializer.Serialize(probeUrl);
                var started = await _webView.EvaluateJavaScriptAsync("window.__directHealth={phase:'started'};window.v131NativeRequest("+publicUrl+",{action:'health'}).then(function(r){window.__directHealth={phase:'complete',ok:r.ok,status:r.status};},function(e){window.__directHealth={phase:'complete',ok:false,message:e.message,code:e.code};});'request-submitted'");
                await File.WriteAllTextAsync(Path.Combine(SchoolStorage.AppDataDirectory,"health-start.txt"),started??"null");
                for (int attempt=0;attempt<35;attempt++)
                {
                    await Task.Delay(3000);
                    var state = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("JSON.stringify(window.__directHealth||{})").WaitAsync(TimeSpan.FromSeconds(5)));
                    await File.WriteAllTextAsync(Path.Combine(SchoolStorage.AppDataDirectory,"https-health-native.json"),state);
                    if(state.Contains("complete"))break;
                }
                await WaitSetupQaAsync("window.__directHealth?.phase==='complete' && window.__directHealth.ok===true");
                steps.Add("native_https_transport_received_public_health_response");
            }
            var auditRows = new List<object>();
            foreach (var auditRoute in new [] { "schoolStructureV12", "leaves", "evaluations", "appointmentsV12", "holidaysV12", "staffKioskV12", "textbooksV12", "notificationsV12", "schoolSettings" })
            {
                var routeArg = JsonSerializer.Serialize(auditRoute);
                var navigationResult = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("(()=>{try{window.go("+routeArg+");return 'ok'}catch(e){return 'error: '+e.message}})()"));
                await Task.Delay(450);
                var pageResult = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("JSON.stringify({title:document.getElementById('headerTitle')?.textContent||'',text:(document.getElementById('content')?.innerText||'').slice(0,220)})"));
                auditRows.Add(new { route=auditRoute, navigationResult, pageResult });
            }
            await File.WriteAllTextAsync(Path.Combine(SchoolStorage.AppDataDirectory,"route-audit258.json"),JsonSerializer.Serialize(auditRows));            await File.WriteAllTextAsync(path,JsonSerializer.Serialize(new { ok=true, steps, testDataOnly=true, deployed=false }));
        }
        catch(Exception ex)
        {
            var uiError = await _webView.EvaluateJavaScriptAsync("JSON.stringify({setup:document.getElementById('schoolSetupStatus')?.textContent||'',entry:document.getElementById('entryError')?.textContent||'',login:document.getElementById('spLoginError')?.textContent||'',username:window.currentUser?.username||'',demo:window.SchoolEntryIsolation?.demo,locked:window.SchoolEntryIsolation?.locked(),portal:(document.getElementById('schoolPortal')?.innerText||'').slice(0,800)})").WaitAsync(TimeSpan.FromSeconds(5));
            await File.WriteAllTextAsync(path,JsonSerializer.Serialize(new { ok=false, steps, error=ex.Message, uiError, testDataOnly=true, deployed=false }));
        }
    }
}
#endif

