using System;
using System.IO;
using System.Buffers;
using System.Net.Http.Headers;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    static partial void ConfigureTestRestoreTrust689(SocketsHttpHandler handler);
    private bool _hostedRecoveryBusy577;
    private string _restoreProgress689="";
    private Func<Task<bool>>? _canViewRestoreProgress689;
    private static string RecoveryId689(string endpoint,string school,string invite,string hash) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(endpoint+"|"+school+"|"+invite+"|"+hash)))[..20];
    internal async Task ShowRecoveryStatus689Async()
    {
        if(!_pageReady || (_canViewRestoreProgress689!=null ? !await _canViewRestoreProgress689() : !await IsManagementSessionAsync()))return;
        if(_hostedRecoveryBusy577 && !string.IsNullOrEmpty(_restoreProgress689))
            await LocalizedAlert742("تقدم استعادة المدرسة",_restoreProgress689,"إغلاق");
        else await ShowJsToastAsync("افتح استعادة المدرسة من مركز المزامنة للاستعلام عن آخر إيصال.");
    }
    private sealed record HostedRecoveryInput577(string Endpoint,string Invite,string Username,string Password,string OldToken,string NewToken);
    private sealed class HostedRecoveryPage577 : ContentPage
    {
        internal readonly TaskCompletionSource<HostedRecoveryInput577?> Result=new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly Entry endpoint=new(){Placeholder="https://school.example/api/sync",Keyboard=Keyboard.Url};
        private readonly Entry invitation=new(){Placeholder="دعوة الاستضافة الجديدة",IsPassword=true};
        private readonly Entry username=new(){Placeholder="اسم مدير النظام الأصلي"};
        private readonly Entry password=new(){Placeholder="كلمة مرور المدير الأصلية",IsPassword=true};
        private readonly Entry oldToken=new(){Placeholder="رمز الأمان الأصلي",IsPassword=true};
        private readonly Entry newToken=new(){Placeholder="رمز أمان جديد (10 خانات فأكثر)",IsPassword=true};
        private readonly Entry confirmToken=new(){Placeholder="تأكيد رمز الأمان الجديد",IsPassword=true};
        public HostedRecoveryPage577(string url,string name,RecoveryCredentials576.Input? verified=null)
        {
            Title="استعادة مدرسة على استضافة جديدة";FlowDirection=FlowDirection.RightToLeft;
            endpoint.Text=url;username.Text=name;
            if(verified!=null){username.Text=verified.Username;password.Text=verified.Password;oldToken.Text=verified.SecurityCode;}
            var message=new Label{Text="اختر نسخة إدارة كاملة من الجهاز أو خادم المدرسة أو استضافة سابقة. يلزم خادم خاص فارغ ودعوة منه. نرفع الملف للتحقق قبل معاينة الأعداد والموافقة."};
            var submit=new Microsoft.Maui.Controls.Button{Text="فحص النسخة والاستضافة"};var cancel=new Microsoft.Maui.Controls.Button{Text="إلغاء"};
            submit.Clicked+=(_,_)=>{
                var token=newToken.Text??"";
                if(string.IsNullOrWhiteSpace(endpoint.Text)||string.IsNullOrWhiteSpace(invitation.Text)||string.IsNullOrWhiteSpace(username.Text)||string.IsNullOrEmpty(password.Text)||string.IsNullOrEmpty(oldToken.Text)||token.Length<10||token!=confirmToken.Text){message.Text="أكمل جميع البيانات وأكد رمز الأمان الجديد (10 خانات فأكثر).";return;}
                Result.TrySetResult(new(endpoint.Text.Trim(),invitation.Text.Trim(),username.Text.Trim(),password.Text,oldToken.Text.Trim(),token));
                ClearSecrets();
            };
            cancel.Clicked+=(_,_)=>Result.TrySetResult(null);
            var fields=new VerticalStackLayout{Padding=new Thickness(20),Spacing=10,Children={message,endpoint,invitation}};
            if(verified is null){fields.Children.Add(username);fields.Children.Add(password);fields.Children.Add(oldToken);}
            fields.Children.Add(newToken);fields.Children.Add(confirmToken);fields.Children.Add(submit);fields.Children.Add(cancel);
            Content=new Microsoft.Maui.Controls.ScrollView{Content=fields};
        }
        private void ClearSecrets(){invitation.Text="";password.Text="";oldToken.Text="";newToken.Text="";confirmToken.Text="";}
        protected override void OnDisappearing(){ClearSecrets();Result.TrySetResult(null);base.OnDisappearing();}
    }
    private static Uri RecoveryEndpoint577(string value)
    {
        if(!Uri.TryCreate(value,UriKind.Absolute,out var uri)||uri.Scheme!=Uri.UriSchemeHttps||uri.UserInfo.Length!=0||uri.Query.Length!=0||uri.Fragment.Length!=0||value.Contains('\\')||
           !Regex.IsMatch(uri.AbsolutePath,@"\A/(?:[A-Za-z0-9_-]+/)*api/sync/?\z"))
            throw new InvalidDataException("أدخل رابط HTTPS الصحيح للاستضافة وينتهي بـ /api/sync.");
        return new Uri(uri.GetLeftPart(UriPartial.Authority).ToLowerInvariant()+uri.AbsolutePath.TrimEnd('/'));
    }
    private static async Task<byte[]> ReadRestoreReply689(HttpResponseMessage response,CancellationToken token)
    {
        const int limit=128*1024;
        if(response.Content.Headers.ContentLength>limit)throw new InvalidDataException("استجابة الاستعادة أكبر من الحد المتوقع.");
        await using var input=await response.Content.ReadAsStreamAsync(token);
        using var output=new MemoryStream();
        var buffer=new byte[4096];
        int read;
        while((read=await input.ReadAsync(buffer.AsMemory(),token))>0){
            if(output.Length+read>limit)throw new InvalidDataException("استجابة الاستعادة أكبر من الحد المتوقع.");
            output.Write(buffer,0,read);
        }
        return output.ToArray();
    }
    private static string Field577(JsonNode? data,string key)=>data?[key]?.ToString()??"";
    private async Task<BackupSource?> PickHostedBackup577Async()
    {
#if WINDOWS
        // Bind the native file dialog to this MAUI window, not a background WebView.
        if(Window?.Handler?.PlatformView is not Microsoft.UI.Xaml.Window owner)
            throw new InvalidOperationException("نافذة البرنامج غير جاهزة لاختيار النسخة؛ أعد فتح شاشة المزامنة.");
        var picker=new Windows.Storage.Pickers.FileOpenPicker();
        picker.FileTypeFilter.Add(".smedb");
        WinRT.Interop.InitializeWithWindow.Initialize(picker,WinRT.Interop.WindowNative.GetWindowHandle(owner));
        owner.Activate();
        var chosen=await picker.PickSingleFileAsync();
        return chosen is null?null:new BackupSource(new FileResult(chosen.Path).OpenReadAsync);
#else
        return await BackupSource.PickAsync("اختر ملف النسخة الاحتياطية الأصلية .smedb");
#endif
    }
    private async Task RestoreHostedFromApp577Async(BackupSource? original=null, RecoveryCredentials576.Verified? identity=null, RecoveryCredentials576.Input? verifiedCredentials=null)
    {
        if(_hostedRecoveryBusy577||(_independentRestoreBusy574 && identity is null)||_manualRestoreBusy406)
        {
            await ShowJsToastAsync(_hostedRecoveryBusy577 && _restoreProgress689.Length>0 ? _restoreProgress689 : "توجد عملية استعادة مفتوحة بالفعل.");
            return;
        }
        _hostedRecoveryBusy577=true;
        var view=_webView;var epoch=_workspaceEpoch;var directory=SchoolStorage.AppDataDirectory;var document=_documentReadiness313.Generation;var file=WorkspaceFileName;
        bool Current()=>_pageReady&&!_demoWorkspace&&view==_webView&&epoch==_workspaceEpoch&&directory==SchoolStorage.AppDataDirectory&&file==WorkspaceFileName&&_documentReadiness313.IsCurrent(document);
        string? expectedActor=null;
        async Task Guard(){
            if(!Current() || !(identity is null ? await IsManagementSessionAsync() : NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("String(!window.currentUser && !window.SchoolLogin?.isBusy?.())"))=="true"))throw new InvalidOperationException("تغيرت جلسة المدير؛ لم يُستبدل الأصل.");
            var actor=NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("JSON.stringify([String(window.currentUser?.id||''),String(window.currentUser?.username||''),String(window.db?.settings?.schoolCode||''),window.db?.settings?.localRestoreAwaitingSyncSetup===true])"));
            if(expectedActor is null)expectedActor=actor;
            else if(actor!=expectedActor)throw new InvalidOperationException("تغير حساب المدير أو المدرسة؛ بقي الأصل محفوظاً.");
        }
        _canViewRestoreProgress689=async()=>{
            try{await Guard();return true;}
            catch(InvalidOperationException){return false;}
        };
        _restoreProgress689="";
        string stage="فحص النسخة والاستضافة",operation="",progressKey="";
        long confirmed=0,total=0;
        string displaySchool="",displayUser="";
        async Task PublishProgress(){
            if(!Current())return;
            try{
                await view.EvaluateJavaScriptAsync("window.SchoolSyncCenter?.restoreProgress689?.("+JsonSerializer.Serialize(displaySchool)+","+JsonSerializer.Serialize(displayUser)+","+JsonSerializer.Serialize(_restoreProgress689)+","+(identity is null?"false":"true")+");'';");
            }catch(Exception ex){System.Diagnostics.Debug.WriteLine("Restore progress view: "+ex.GetType().Name);}
        }
        void Progress(string message)
        {
            stage=message;
            _restoreProgress689=message+" · "+DateTime.Now.ToString("HH:mm:ss")+(operation.Length==0?"":" · "+operation);
            if(progressKey.Length>0)Preferences.Default.Set(progressKey,_restoreProgress689);
#if ANDROID
            if(total>0 || operation.Length>0)RestoreForeground689.Report(_restoreProgress689,confirmed,total);
#endif
        }
        string Interrupted() => (_restoreProgress689.Length>0?_restoreProgress689:stage)+"\n"+(operation.Length==0
            ? "لم يبدأ الرفع. تحقق من إمكان فتح الملف ومن مساحة الجهاز، ثم اختر النسخة الأصلية مجددًا."
            : "أعد فتح الاستعادة واختر استئناف. سيستعلم الجهاز عن آخر جزء مؤكد أو إيصال الاعتماد قبل إعادة الإرسال.");
        byte[]? encoded=null;
        try
        {
            await Guard();
            var state=identity is not null ? new JsonObject{["schoolId"]=identity.SchoolId,["userId"]=identity.UserId,["username"]=verifiedCredentials?.Username,["restored"]=true} : JsonNode.Parse(await ReadUtf8JavaScriptAsync("JSON.stringify({schoolId:window.db?.settings?.schoolCode||'',userId:String(window.currentUser?.id||''),endpoint:window.SchoolSyncCenter?.config?.().endpoint||'',username:window.currentUser?.username||'',restored:window.db?.settings?.localRestoreAwaitingSyncSetup===true})"));
            var school=displaySchool=Field577(state,"schoolId");displayUser=Field577(state,"userId");
            progressKey="restore689."+Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(directory+"|"+school+"|"+displayUser+"|"+expectedActor)));
            var priorStatus=Preferences.Default.Get(progressKey,"");
            if(priorStatus.Length>0)await ShowJsToastAsync(priorStatus);
            if(!WorkspacePolicy.ValidSchool(school)||Field577(state,"restored")!="true")throw new InvalidOperationException("افتح النسخة المستعادة أولاً بحساب مدير النظام؛ لا يستخدم هذا المسار لمدرسة تعمل على خادمها.");
            string jobKey=progressKey+".job";
            var archives=Path.Combine(SchoolStorage.BaseDataDirectory,"HostedRecovery577Archives");
            string? stored=null;
            try{stored=await SecureStorage.Default.GetAsync(jobKey);}
            catch(Exception ex){System.Diagnostics.Debug.WriteLine("Restore checkpoint unavailable: "+ex.GetType().Name);}
            JsonObject? resume=stored==null?null:JsonNode.Parse(stored)?.AsObject();
            if(resume!=null && !await LocalizedAlert742("استئناف استعادة المدرسة",priorStatus+"\nالاستضافة: "+RecoveryEndpoint577(Field577(resume,"endpoint")).Host+"\nهل تريد التحقق من نفس العملية ومتابعتها؟","استئناف","اختيار نسخة أخرى"))
                resume=null;
            BackupSource? selected=null;
            HostedRecoveryInput577? input;
            if(resume!=null){
                input=new(Field577(resume,"endpoint"),Field577(resume,"invite"),Field577(resume,"user"),Field577(resume,"password"),Field577(resume,"old"),Field577(resume,"new"));
            }else{
                selected=original??await PickHostedBackup577Async();
                if(selected==null)return;
                await Guard();
                var page=new HostedRecoveryPage577(Field577(state,"endpoint"),Field577(state,"username"),verifiedCredentials);
                await Navigation.PushModalAsync(page);
                try{input=await page.Result.Task;}
                finally{if(Navigation.ModalStack.Count>0&&ReferenceEquals(Navigation.ModalStack[Navigation.ModalStack.Count-1],page))await Navigation.PopModalAsync();}
            }
            if(input is null)return;
            await Guard();
            var endpoint=RecoveryEndpoint577(input.Endpoint);
            if(!Regex.IsMatch(input.Invite,@"\A[A-Za-z0-9_-]{43}\z")||!Regex.IsMatch(input.NewToken,@"\A[A-Za-z0-9_-]{10,128}\z")||input.NewToken==input.OldToken)
                throw new InvalidDataException("دعوة الاستضافة أو رمز الأمان الجديد غير صالح.");
            Progress("تجهيز النسخة والتحقق من محتواها على الجهاز");
            await ShowJsToastAsync(stage);
            const long maximum=BackupCodec.HostedMaximumBytes726;
            Directory.CreateDirectory(archives);
            var temp=Path.Combine(archives,Guid.NewGuid().ToString("N")+".part");
            string hash,archived;
            long size;
            if(resume!=null){
                hash=Field577(resume,"hash");
                if(!Regex.IsMatch(hash,@"\A[a-f0-9]{64}\z"))throw new InvalidDataException("بصمة العملية المحفوظة غير صالحة.");
                archived=Path.Combine(archives,school+"-"+hash+".smedb");
                using var fileCheck=File.OpenRead(archived);
                size=total=fileCheck.Length;
                if(size>maximum||!string.Equals(Convert.ToHexString(await SHA256.HashDataAsync(fileCheck)),hash,StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("تغير ملف العملية المحلية. اختر النسخة الأصلية.");
            }else try
            {
                await using(var source=await selected!.OpenReadAsync())
                await using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                {
                    if(source.CanSeek){
                        total=source.Length-source.Position;Progress("تجهيز الملف على الجهاز");
#if ANDROID
                        long available=new global::Android.OS.StatFs(archives).AvailableBytes;
#else
                        var drive=new DriveInfo(Path.GetPathRoot(Path.GetFullPath(temp))!);
                        long available=drive.IsReady?drive.AvailableFreeSpace:long.MaxValue;
#endif
                        if(available<source.Length-source.Position)
                            throw new InvalidDataException("المساحة المتاحة لا تكفي لحفظ النسخة الأصلية على الجهاز.");
                    }
                    await BackupCodec.CopyEncodedAsync411(source,output,maximum);
                    output.Flush(true);
                }
                size=new FileInfo(temp).Length;
                if(size>maximum)throw new InvalidDataException("يتجاوز حجم الأرشيف سعة النقل البالغة ٨ جيبيبايت.");
                total=size;
                using(var saved=File.OpenRead(temp))
                    hash=Convert.ToHexString(await SHA256.HashDataAsync(saved)).ToLowerInvariant();
                await Task.Run(async () =>
                {
                    using var saved=File.OpenRead(temp);
                    var proof=await RecoveryCredentials576.AssertArchive676Async(saved,maximum,new(input.Username,input.Password,input.OldToken));
                    if(proof.SchoolId!=school || (identity!=null && proof.UserId!=identity.UserId))throw new InvalidDataException("النسخة لا تخص المدرسة المفتوحة.");
                });
                archived=Path.Combine(archives,school+"-"+hash+".smedb");
                if(!File.Exists(archived))File.Move(temp,archived);
                else
                {
                    using var prior=File.OpenRead(archived);
                    if(Convert.ToHexString(await SHA256.HashDataAsync(prior)).ToLowerInvariant()!=hash)
                        throw new InvalidDataException("الأرشيف المحفوظ لا يطابق النسخة المختارة.");
                }
            }
            finally { if(File.Exists(temp))File.Delete(temp); }
            await Guard();
            if(resume==null && !await LocalizedAlert742("إرسال نسخة المدرسة للفحص","الاستضافة: "+endpoint.Host+"\nسيتم إرسال النسخة وبيانات المدير عبر HTTPS فقط. لا توافق إلا إذا كانت استضافتك الجديدة. المعاينة لا تنشئ المدرسة.","فحص الاستضافة","إلغاء"))return;
            await Guard();
            var device=Preferences.Default.Get(NativeInstallationIdPreferenceKey,"");
            if(device.Length<8){device=Guid.NewGuid().ToString("N");Preferences.Default.Set(NativeInstallationIdPreferenceKey,device);}
            var request=new JsonObject{["action"]="hosted_recovery577",["schoolId"]=school,["hostedEndpoint489"]=endpoint.AbsoluteUri,["registrationInvite489"]=input.Invite,["username"]=input.Username,["password"]=input.Password,["oldToken577"]=input.OldToken,["newToken577"]=input.NewToken,["deviceId"]=device,["apply577"]=false};
            if(resume==null)try{await SecureStorage.Default.SetAsync(jobKey,new JsonObject{
                ["endpoint"]=endpoint.AbsoluteUri,["invite"]=input.Invite,["user"]=input.Username,["password"]=input.Password,
                ["old"]=input.OldToken,["new"]=input.NewToken,["hash"]=hash}.ToJsonString());}
            catch(Exception){await ShowJsToastAsync("تعذر حفظ بيانات الاستئناف في مخزن الجهاز الآمن. يمكنك متابعة النقل وإعادة إدخال البيانات نفسها عند الحاجة.");}
            operation=RecoveryId689(endpoint.AbsoluteUri,school,input.Invite,hash);
            Progress("فحص جاهزية الاستضافة");await PublishProgress();
            bool supportsParts=false;
            using var handler=new SocketsHttpHandler{
                AllowAutoRedirect=false,
                ConnectTimeout=TimeSpan.FromSeconds(30),
                PooledConnectionLifetime=TimeSpan.FromMinutes(2),
                UseProxy=!endpoint.IsLoopback
            };
            ConfigureTestRestoreTrust689(handler);
            using var http=new HttpClient(handler){Timeout=TimeSpan.FromMinutes(10)};
            // Verify the recovery protocol without sending credentials or backup.
            using(var healthBody=new StringContent("{\"action\":\"health\"}",Encoding.UTF8,"application/json"))
            using(var healthRequest=new HttpRequestMessage(HttpMethod.Post,endpoint){Content=healthBody})
            using(var deadline=new CancellationTokenSource(http.Timeout))
            using(var healthResponse=await http.SendAsync(healthRequest,HttpCompletionOption.ResponseHeadersRead,deadline.Token))
            {
                if(!healthResponse.IsSuccessStatusCode || healthResponse.Content.Headers.ContentLength is > 131072)
                    throw new InvalidOperationException("تعذر فحص خدمة الاستعادة على الرابط المختار.");
                var health=JsonNode.Parse(await ReadRestoreReply689(healthResponse,deadline.Token));
                if(Field577(health,"hostedRecovery578Version")!="1")
                    throw new InvalidOperationException("الخادم لا يشغل إصدار الاستعادة 578؛ حدّث خدمة المزامنة أولاً. لم تُرسل النسخة أو بيانات الدخول.");
                supportsParts=Field577(health,"hostedRecoveryTransfer676Version")=="1";
                if(size>600L*1024*1024 && Field577(health,"hostedRecoveryLarge726Version")!="1")
                    throw new InvalidOperationException("تحتاج هذه النسخة الكبيرة إلى تحديث حزمة خادم المزامنة إلى ٧٢٦ أو أحدث قبل الرفع.");
                if(size>24L*1024*1024 && !supportsParts)
                    throw new InvalidOperationException("حدّث خادم الاستضافة إلى نسخة تدعم رفع النسخ الكبيرة على دفعات.");
                if(health?["hostedRecovery578Ready"]?.GetValueKind()!=JsonValueKind.True)
                    throw new InvalidOperationException(Field577(health,"hostedRecovery679Reason") switch {
                        "registration" => "فعّل التسجيل بالدعوة على الاستضافة الخاصة بالمدرسة.",
                        "endpoint" => "اضبط رابط HTTPS العام للمدرسة في إعدادات خدمة المزامنة.",
                        "database" => "تحقق من ترحيل جدول دعوات المدرسة وصلاحية الكتابة فيه.",
                        "scope" => "تتطلب الاستعادة خادماً مخصصاً لمدرسة واحدة مع تعطيل دليل المدارس.",
                        _ => "تحقق من إعداد الاستضافة لمدرسة واحدة ومن صلاحية كتابة الدعوات. حدّث SyncApi لعرض سبب عدم الجاهزية."
                    });
                var minimum=health?["hostedRecovery679MinTokenLength"] is JsonValue advertised && advertised.TryGetValue<int>(out var limit) && limit>=10 ? limit : 32;
                if(input.NewToken.Length<minimum)
                    throw new InvalidOperationException("تتطلب نسخة SyncApi على هذه الاستضافة رمز أمان من "+minimum+" خانات فأكثر. حدّث الخادم لاستخدام رمز من عشر خانات.");
                if(RecoveryEndpoint577(Field577(health,"hostedEndpoint489"))!=endpoint)
                    throw new InvalidOperationException("رابط خدمة الاستعادة مختلف عن الرابط العام المسجل في إعدادات الاستضافة. تحقّق من النطاق والمسار.");
            }
            await Guard();
            async Task<JsonObject> Send(JsonObject? packet=null,HttpContent? prepared=null)
            {
                using var body=prepared??new StringContent((packet??request).ToJsonString(),Encoding.UTF8,"application/json");
                using var post=new HttpRequestMessage(HttpMethod.Post,endpoint){Content=body};
                using var deadline=new CancellationTokenSource(http.Timeout);
                using var response=await http.SendAsync(post,HttpCompletionOption.ResponseHeadersRead,deadline.Token);
                if((int)response.StatusCode==413)throw new InvalidOperationException("رفض وكيل الاستضافة حجم الطلب. راجع حد الرفع في Nginx ثم استأنف العملية.");
                if((int)response.StatusCode is 502 or 503 or 504)throw new HttpRequestException("تعذر الحصول على إيصال الخادم.");
                var reply=JsonNode.Parse(await ReadRestoreReply689(response,deadline.Token)) as JsonObject??throw new InvalidDataException("لم تصل استجابة استعادة مفهومة؛ تأكد من تحديث الخادم.");
                if(!response.IsSuccessStatusCode||Field577(reply,"ok")!="true")throw new InvalidOperationException((Field577(reply,"message") is {Length:>0} msg?msg:"رفض الخادم الاستعادة.")+"\n"+Field577(reply,"code"));
                if(Field577(reply,"schoolId")!=school||Field577(reply,"backupSha256")!=hash)throw new InvalidDataException("إيصال الخادم لا يطابق النسخة.");
                return reply;
            }
            if(!supportsParts)
            {
                Progress("رفع مباشر إلى خادم قديم؛ حجم الاستلام غير مؤكد");
                encoded=await File.ReadAllBytesAsync(archived);
                request["backup577"]=Convert.ToBase64String(encoded);
            }
            else
            {
                request["hash676"]=hash;
                request["size676"]=size;
                request["transfer676"]="finish";
                var transfer=new JsonObject { ["action"]="hosted_recovery577",["schoolId"]=school,
                    ["hostedEndpoint489"]=endpoint.AbsoluteUri,["registrationInvite489"]=input.Invite,
                    ["deviceId"]=device,["hash676"]=hash,["size676"]=size,["transfer676"]="status" };
                Progress("الاستعلام عن آخر جزء أكّد الخادم استلامه");
                var status=await Send(transfer);
                while(status["processing689"]?.GetValue<bool>()==true){
                    confirmed=size;
                    Progress(Field577(status,"stage689")=="restore"?"الخادم يستعيد البيانات والمرفقات؛ انتظر إيصال الاعتماد":"الخادم يتحقق من النسخة؛ انتظر نتيجة المعالجة");
                    await PublishProgress();
                    await Task.Delay(TimeSpan.FromSeconds(3));
                    if(!Current())return;
                    status=await Send(transfer);
                }
                var received=status["received676"]?.GetValue<long>()??-1;
                const int chunk=1024*1024;
                if(received<0||received>size||(received!=size&&received%chunk!=0))
                    throw new InvalidDataException("أرسل الخادم موضع نقل غير صالح.");
                confirmed=received;
                void UploadProgress() => Progress($"استلم الخادم {confirmed/1048576.0:F1} من {size/1048576.0:F1} ميجابايت — {100*confirmed/size}%");
                UploadProgress();await PublishProgress();
                using var saved=File.OpenRead(archived);
                saved.Position=received;
                var buffer=new byte[chunk];
                transfer["transfer676"]="part";
                var wire=new ArrayBufferWriter<byte>(chunk*2);
                using var writer=new Utf8JsonWriter(wire);
                int consecutiveFailures=0;
                while(received<size)
                {
                    if(!Current())throw new InvalidOperationException("تغيرت مساحة المدرسة. أعد الدخول لنفس المدرسة لاستئناف النقل.");
                    var count=(int)Math.Min(chunk,size-received);
                    await saved.ReadExactlyAsync(buffer.AsMemory(0,count));
                    wire.Clear();
                    writer.Reset(wire);
                    writer.WriteStartObject();
                    foreach(var field in transfer)
                    {
                        writer.WritePropertyName(field.Key);
                        field.Value!.WriteTo(writer);
                    }
                    writer.WriteString("partHash676",Convert.ToHexString(SHA256.HashData(buffer.AsSpan(0,count))).ToLowerInvariant());
                    writer.WriteNumber("offset676",received);
                    writer.WriteBase64String("part676",buffer.AsSpan(0,count));
                    writer.WriteEndObject();
                    writer.Flush();
                    var partBody=new ReadOnlyMemoryContent(wire.WrittenMemory);
                    partBody.Headers.ContentType=new MediaTypeHeaderValue("application/json");
                    try
                    {
                        var ack=await Send(prepared:partBody);
                        if(ack["received676"]?.GetValue<long>()!=received+count)
                            throw new InvalidDataException("لم يتأكد حفظ جزء النسخة على الخادم.");
                        received+=count;
                        consecutiveFailures=0;
                    }
                    catch(Exception ex) when((ex is HttpRequestException or IOException or TaskCanceledException) && consecutiveFailures<3)
                    {
                        consecutiveFailures++;
                        Progress("انقطع اتصال الرفع؛ جارٍ الاستعلام عن آخر جزء مؤكد");await PublishProgress();
                        await Task.Delay(TimeSpan.FromSeconds(2*consecutiveFailures));
                        var inquiry=transfer.DeepClone().AsObject();inquiry["transfer676"]="status";
                        var ack=await Send(inquiry);
                        long server=ack["received676"]?.GetValue<long>()??-1;
                        if(server!=received && server!=received+count)throw new InvalidDataException("تغير موضع النقل؛ أعد فتح نفس العملية لفحصها.");
                        received=server;saved.Position=server;
                    }
                    confirmed=received;UploadProgress();
                    if(received%(4L*chunk)==0 || received==size)_=PublishProgress();
                }
                await Guard();
            }
            Progress("اكتمل الإرسال؛ جارٍ التحقق من النسخة على الخادم");
            await PublishProgress();await ShowJsToastAsync(_restoreProgress689);
            var preview=await Send();await Guard();
            JsonObject receipt=preview;
            if(Field577(preview,"roundtripVerified")!="true")
            {
                if(Field577(preview,"previewOnly")!="true"||!Regex.IsMatch(Field577(preview,"previewDigest577"),@"\A[a-f0-9]{64}\z"))throw new InvalidDataException("لم يصل تأكيد المعاينة.");
                var summary="المدرسة: "+Field577(preview,"schoolName")+"\nالطلاب: "+Field577(preview,"students")+"\nالموظفون: "+Field577(preview,"staff")+"\nالفواتير: "+Field577(preview,"invoices")+"\nالمدفوعات: "+Field577(preview,"payments")+"\nالعمليات المحلية غير المحسومة: "+Field577(preview,"pendingLocalOperations")+"\n\nستستعاد صورة هذه النسخة فقط. لن تُنقل التعديلات الأحدث أو إقرارات الخادم السابق. راجع المعلّق وأوقف العمل على المصدر قبل تأكيد النقل. لن تعاد العمليات تلقائياً.";
                if(!await LocalizedAlert742("مراجعة الاستعادة",summary,"استعادة المدرسة","إلغاء"))return;
                await Guard();
                request["apply577"]=true;request["acceptLostHistory577"]=true;request["previewDigest577"]=Field577(preview,"previewDigest577");
                Progress("اكتمل الرفع؛ جارٍ اعتماد بيانات المدرسة ومرفقاتها على الخادم");
                await PublishProgress();await ShowJsToastAsync(_restoreProgress689);
                receipt=await Send();await Guard();
            }
            if(Field577(receipt,"roundtripVerified")!="true")throw new InvalidDataException("لم يثبت اعتماد الاستعادة؛ لا تعِد إنشاء المساحة.");
            try{SecureStorage.Default.Remove(jobKey);}catch(Exception ex){System.Diagnostics.Debug.WriteLine("Restore checkpoint cleanup: "+ex.GetType().Name);}
            Progress("تم اعتماد النسخة على الخادم؛ يلزم تسجيل الدخول لتأكيد الربط");await PublishProgress();
            if(!await LocalizedAlert742("تم استرداد المدرسة على الخادم","تم التحقق من حفظ بيانات النسخة. افتح مساحة جديدة للتنزيل برمز المدرسة نفسه وبيانات المدير ورمز الأمان الجديد. لن تُحذف المساحة الحالية أو النسخة الأصلية. لا تعِد إرسال عمليات الخادم السابق.","فتح شاشة الدخول","البقاء في النسخة الحالية"))return;
            await Guard();
            if(identity is not null){await LocalizedAlert742("الدخول إلى المدرسة المستعادة","رابط الاستضافة: "+endpoint.AbsoluteUri+"\nرمز المدرسة: "+school+"\nأدخل حساب المدير ورمز الأمان الجديد في شاشة الدخول.","إغلاق");return;}
            await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();document.activeElement?.blur();");
            await FlushDatabaseAsync();if(_saveTask is not null)await _saveTask;
            await Guard();
            var fresh=Path.Combine(SchoolStorage.BaseDataDirectory,"RecoverySpaces387",Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(fresh);
#if WINDOWS
            await Task.Run(() => SchoolDataBinding476.BindHostedRestore693(fresh, school, hash));
            await Guard();
#endif
            AutomaticBackupService.Stop();
            SchoolStorage.UseRecoveredDirectory387(fresh);
            _workspaceEpoch=Guid.NewGuid().ToString("N");_pageReady=false;
            _schoolWorkspace="";_accountWorkspace495="";_schoolWorkspaceReady=false;_demoWorkspace=false;_demoRole="";_officialCache=false;
            _verifiedOfficialUser="";_verifiedOfficialSchool="";_verifiedOfficialManager495=false;_parentLogin290="null";
            Preferences.Default.Remove("school.workspace.selected-school.v289");Preferences.Default.Remove("school.workspace.selected-account.v495");
            SecureStorage.Default.Remove(NativeSessionCredentialKey);
            _workspaceRecovery290="أدخل رابط "+endpoint.AbsoluteUri+" ورمز المدرسة "+school+" مع بيانات المدير ورمز الأمان الجديد. الأصل والعمليات القديمة محفوظة في مساحة منفصلة.";
            await ReturnToLogin326Async();
        }
        catch(UnauthorizedAccessException){if(Current())await ShowJsToastAsync("بيانات المدير الأصلي أو رمز الأمان لا تطابق النسخة.");}
        catch(HttpRequestException ex){
            var cause=ex.HttpRequestError switch{
                HttpRequestError.NameResolutionError=>"تعذر العثور على عنوان الاستضافة. تحقق من اسم النطاق والاتصال.",
                HttpRequestError.SecureConnectionError=>"تعذر التحقق من اتصال HTTPS. تحقق من شهادة الاستضافة وتاريخ الجهاز.",
                HttpRequestError.ConnectionError=>"انقطع الاتصال بعنوان الاستضافة. تحقق من الشبكة ومن تشغيل الخادم.",
                HttpRequestError.ResponseEnded=>"انقطع الرد قبل وصول الإيصال الكامل.",
                _=>"تعذر إكمال طلب الشبكة."
            };
            System.Diagnostics.Debug.WriteLine("Restore "+operation+" "+stage+" "+ex.HttpRequestError);
            if(Current())await LocalizedAlert742("تعذر الاتصال بالاستضافة",cause+"\n"+Interrupted()+"\n"+ex.HttpRequestError+" / "+ex.GetBaseException().GetType().Name,"إغلاق");
        }
        catch(IOException){if(Current())await LocalizedAlert742("تعذر إكمال الاستعادة",Interrupted(),"إغلاق");}
#if ANDROID
        catch(global::Java.IO.IOException){if(Current())await LocalizedAlert742("انقطع الاتصال أثناء الاستعادة",Interrupted(),"إغلاق");}
#endif
        catch(TaskCanceledException){if(Current())await ShowJsToastAsync(Interrupted());}
        catch(Exception error){if(Current())await LocalizedAlert742("تعذر الاستعادة",error is InvalidOperationException or InvalidDataException?error.Message:"لم يثبت اعتماد النسخة. بقي الأصل محفوظاً. رمز تشخيص الجهاز: "+error.GetType().Name,"إغلاق");}
        finally{
#if ANDROID
            RestoreForeground689.End();
#endif
            if(encoded is not null)CryptographicOperations.ZeroMemory(encoded);_canViewRestoreProgress689=null;_hostedRecoveryBusy577=false;}
    }
}
