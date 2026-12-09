#if ANDROID || HOTSPOT497_TEST
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

internal sealed record SchoolHotspotState497
{
    public int protocol { get; init; } = 497;
    public string platform { get; init; } = "android";
    public string mode { get; init; } = "local-only-hotspot";
    public string schoolId { get; init; } = "";
    public string runningSchoolId { get; init; } = "";
    public bool ownedByThisApp { get; init; }
    public bool supportedPlatform { get; init; } = true;
    public bool apiAvailable { get; init; }
    public bool running { get; init; }
    public string status { get; init; } = "Idle";
    public string reasonCode { get; init; } = "";
    public string message { get; init; } = "";
    public bool canStart { get; init; }
    public bool canStop { get; init; }
    public bool canOpenSettings { get; init; } = true;
    public string permissionState { get; init; } = "NotRequested";
    public bool staConnected { get; init; }
    public bool? staApConcurrencySupported { get; init; }
    public bool networkStateKnown { get; init; }
    public string ssid { get; init; } = "";
    public bool credentialsAvailable { get; init; }
    public bool supportsCustomCredentials { get; init; }
    public bool requiresGeneratedCredentials { get; init; } = true;
    public bool internetSharing { get; init; }
    public string serverReadiness { get; init; } = "NotChecked";
    public bool hostRouteVerified { get; init; }
    public int pendingReleaseCount { get; init; }
    public string cleanupMessage { get; init; } = "";
    public bool persistsAcrossTabs { get; init; } = true;
    public bool settingsSaved { get; init; }
    public bool hasSavedPassword { get; init; }
}

// Credentials stay in the native reservation owner. Never serialize this type.
internal sealed class SchoolHotspotCredentials497(string ssid, string password)
{
    internal string Ssid { get; } = ssid;
    internal string Password { get; } = password;
    public override string ToString() => "Protected local hotspot credentials";
}
internal sealed record SchoolHotspotCapability497(int Sdk, bool Available, string Permission,
    bool NetworkKnown, bool StaConnected, bool? StaApConcurrent, bool? LocationEnabled,
    string ErrorCode = "", string ErrorMessage = "");
internal interface ISchoolHotspotReservation497 : IDisposable
{
    SchoolHotspotCredentials497 Credentials();
}
internal interface ISchoolHotspotEvents497
{
    void Started(ISchoolHotspotReservation497 reservation);
    void Failed(int reason);
    void Stopped();
}
internal interface ISchoolHotspotPlatform497
{
    Task<SchoolHotspotCapability497> InspectAsync();
    Task<bool> RequestPermissionAsync();
    void Start(ISchoolHotspotEvents497 events);
}
internal sealed class SchoolHotspotException497(string code, string message, SchoolHotspotState497 state)
    : InvalidOperationException(message)
{
    internal string Code { get; } = code;
    internal SchoolHotspotState497 State { get; } = state;
}
internal sealed class SchoolHotspotRequestRejected497(string code) : InvalidOperationException(code)
{
    internal string Code { get; } = code;
}
// Android's reservation close can release the app's current OS request. A late
// older reservation must therefore wait until a newer request is released.
// The same lock serializes the identity check with the actual native action.
internal sealed class SchoolHotspotNativeGate497
{
    private readonly object _gate = new();
    private object? _owner;
    internal void Start(object owner, Action start)
    {
        lock (_gate) {
            if (_owner is not null) throw new InvalidOperationException("HOTSPOT_STATE_UNCERTAIN497");
            _owner = owner;
            try { start(); }
            catch (SchoolHotspotRequestRejected497) { if (ReferenceEquals(_owner, owner)) _owner = null; throw; }
            // An IPC/unknown error after invocation is not proof of refusal.
            // Retain the callback owner until a terminal callback/own close.
        }
    }
    internal void End(object owner) { lock (_gate) { if (ReferenceEquals(_owner, owner)) _owner = null; } }
    internal void Close(object owner, Action close)
    {
        lock (_gate) {
            if (_owner is not null && !ReferenceEquals(_owner, owner)) throw new InvalidOperationException("HOTSPOT_LEASE_SUPERSEDED497");
            close(); if (ReferenceEquals(_owner, owner)) _owner = null;
        }
    }
}

// The production lifecycle is also compiled by isolated tests with a fake
// platform. No test flag or adapter changes the Android application's behavior.
internal sealed class SchoolHotspotController497(ISchoolHotspotPlatform497 platform, TimeSpan? callbackBudget = null)
{
    private readonly object _gate = new();
    private readonly TimeSpan _budget = callbackBudget ?? TimeSpan.FromSeconds(18);
    private Attempt? _active;
    private Attempt? _lastAttempt;
    private long _inspectionTicket, _appliedInspection;
    private readonly List<(Attempt Attempt, ISchoolHotspotReservation497 Reservation)> _unreleased = new();
    private string _lastSchool = "", _status = "Idle", _code = "", _message = "لم يطلب التطبيق إنشاء شبكة محلية.";
    private SchoolHotspotCapability497 _capability = new(24, false, "NotRequested", false, false, null, null);
    private sealed class Attempt(string school, Func<Task<bool>> current)
    {
        internal readonly string School = school;
        internal Func<Task<bool>>? Current = current;
        internal readonly TaskCompletionSource<SchoolHotspotState497> Completion = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal ISchoolHotspotReservation497? Reservation;
        internal SchoolHotspotCredentials497? Credentials;
        internal bool Requested, Cancelled;
        internal string Phase = "Starting";
    }
    private sealed class Events(SchoolHotspotController497 owner, Attempt attempt) : ISchoolHotspotEvents497
    {
        public void Started(ISchoolHotspotReservation497 reservation) => _ = owner.AcceptAsync(attempt, reservation);
        public void Failed(int reason) => owner.Failed(attempt, reason);
        public void Stopped() => owner.Stopped(attempt);
    }
    private static void ValidateSchool(string school)
    {
        if (!Regex.IsMatch(school, "^SCH-[A-Z2-9]{6,24}$")) throw new InvalidOperationException("رمز المدرسة غير صالح لإدارة الشبكة المحلية.");
    }
    private async Task<SchoolHotspotCapability497> InspectAsync()
    {
        long ticket; SchoolHotspotCapability497 value;
        lock (_gate) ticket = ++_inspectionTicket;
        try { value = await platform.InspectAsync(); }
        catch (Exception error) when (error is not OutOfMemoryException) {
            System.Diagnostics.Trace.WriteLine("Local hotspot capability adapter failed: " + error.GetType().Name);
            lock (_gate) value = _capability with { NetworkKnown = false, ErrorCode = "HOTSPOT_CAPABILITY_UNAVAILABLE497", ErrorMessage = "تعذر التأكد من قدرة الجهاز؛ لم يغيّر التطبيق شبكة قائمة." };
        }
        lock (_gate) { if (ticket > _appliedInspection) { _appliedInspection = ticket; _capability = value; } }
        return value;
    }
    private static async Task<bool> IsCurrentAsync(Func<Task<bool>> current)
    {
        try { return await current(); }
        catch (Exception error) when (error is not OutOfMemoryException) {
            System.Diagnostics.Trace.WriteLine("Local hotspot session verification failed: " + error.GetType().Name); return false;
        }
    }
    private void Last(string school, string status, string code, string message)
    { _lastSchool = school; _status = status; _code = code; _message = message; }
    private SchoolHotspotState497 Snapshot(string school)
    {
        var a = _active; var same = a?.School == school;
        var ownReleases = _unreleased.Count(entry => entry.Attempt.School == school);
        var other = a is not null && !same || a is null && _unreleased.Count > 0 && ownReleases == 0;
        var available = _capability.Sdk >= 26 && _capability.Available;
        var status = other ? "OtherSchoolRunning" : same ? a!.Phase : ownReleases > 0 ? "StateUncertain" : !available ? "Unsupported" : _lastSchool == school ? _status : "Idle";
        var code = other ? "HOTSPOT_OWNER_MISMATCH497" : _lastSchool == school ? _code : _capability.ErrorCode;
        var message = other ? "يوجد طلب شبكة لتطبيق المدرسة الأخرى. لم نغيّرها أو نوقفها." : _lastSchool == school ? _message :
            !available ? "الإنشاء داخل التطبيق يحتاج Android 8 أو أحدث وجهازًا يدعم Wi-Fi. افتح إعدادات النظام للخيارات المتاحة." : "يمكن طلب شبكة محلية بلا إنترنت؛ نجاحها يعتمد على موافقة النظام والجهاز.";
        if (!same && !other && ownReleases > 0) { code = "HOTSPOT_RELEASE_UNCONFIRMED497"; message = "لم يتأكد تحرير حجز شبكة سابق للتطبيق. أعد الإيقاف؛ لا يبدأ طلب شبكة آخر الآن."; }
        else if (!same && !other && _capability.ErrorCode.Length > 0) { status = "Failed"; code = _capability.ErrorCode; message = _capability.ErrorMessage; }
        else if (!same && !other && available) {
            if (!_capability.NetworkKnown) { status = "Failed"; code = "HOTSPOT_NETWORK_UNKNOWN497"; message = "لم تتأكد حالة اتصال الجهاز؛ لا يبدأ التطبيق شبكة قد تقطع اتصالًا قائمًا."; }
            else if (_capability.StaConnected && _capability.StaApConcurrent != true) { status = "Failed"; code = "HOTSPOT_STA_AP_CONFLICT497"; message = "يوجد اتصال Wi-Fi ولم يثبت دعم البث معه. بقي الاتصال الحالي محفوظًا."; }
            else if (_capability.Sdk < 33 && _capability.LocationEnabled == false) { status = "Failed"; code = "HOTSPOT_LOCATION_DISABLED497"; message = "يتطلب هذا إصدار Android تشغيل خدمات الموقع لطلب شبكة محلية؛ افتح إعدادات النظام."; }
            else if (_capability.Permission != "Granted") { status = _capability.Permission == "Denied" ? "PermissionDenied" : "PermissionRequired"; code = "HOTSPOT_PERMISSION_" + (_capability.Permission == "Denied" ? "DENIED497" : "REQUIRED497"); message = _capability.Permission == "Denied" ? "لم يُمنح إذن إنشاء الشبكة؛ راجع أذونات التطبيق." : "سيُطلب إذن الأجهزة القريبة أو الموقع عند الضغط على إنشاء الشبكة فقط."; }
        }
        return new SchoolHotspotState497 {
            schoolId = school, runningSchoolId = a?.School ?? _unreleased.FirstOrDefault().Attempt?.School ?? "", ownedByThisApp = same && a!.Reservation is not null || ownReleases > 0,
            apiAvailable = available, running = same && a!.Phase == "Running", status = status, reasonCode = code, message = message,
            canStart = available && a is null && _unreleased.Count == 0 && _capability.NetworkKnown && _capability.ErrorCode.Length == 0 &&
                (!_capability.StaConnected || _capability.StaApConcurrent == true) && (_capability.Sdk >= 33 || _capability.LocationEnabled != false),
            canStop = !other && (same && (!a!.Cancelled || a.Reservation is not null) || ownReleases > 0), permissionState = _capability.Permission,
            networkStateKnown = _capability.NetworkKnown, staConnected = _capability.StaConnected, staApConcurrencySupported = _capability.StaApConcurrent,
            ssid = same && a!.Phase == "Running" ? a.Credentials?.Ssid ?? "" : "",
            credentialsAvailable = same && a!.Phase == "Running" && a.Credentials is not null,
            pendingReleaseCount = ownReleases,
            cleanupMessage = ownReleases > 0 ? "يوجد حجز سابق لم يتأكد تحريره؛ إيقاف حجز التطبيق يعيد محاولة تحرير حجوزاته لهذه المدرسة فقط." : ""
        };
    }
    private SchoolHotspotException497 Error(string school, string code, string message, string status = "Failed")
    { return new(code, message, Snapshot(school)); }
    private SchoolHotspotException497 AttemptError(Attempt attempt, string code, string message, string status = "Failed")
    {
        if (ReferenceEquals(_lastAttempt, attempt) && (_active is null || ReferenceEquals(_active, attempt))) Last(attempt.School, status, code, message);
        return Error(attempt.School, code, message, status);
    }
    internal async Task<SchoolHotspotState497> StatusAsync(string school)
    { ValidateSchool(school); await InspectAsync(); lock (_gate) return Snapshot(school); }
    internal async Task<SchoolHotspotState497> StartAsync(string school, Func<Task<bool>> current)
    {
        ValidateSchool(school);
        Attempt a;
        lock (_gate)
        {
            if (_active is not null) {
                if (_active.School != school) throw Error(school, "HOTSPOT_OWNER_MISMATCH497", "شبكة التطبيق تخص مساحة مدرسة أخرى؛ لم تتغير.");
                return Snapshot(school); // One platform request only, including an unresolved request.
            }
            if (_unreleased.Count > 0) throw Error(school, "HOTSPOT_RELEASE_UNCONFIRMED497", "يجب تأكيد تحرير حجز التطبيق السابق قبل طلب شبكة أخرى.", "StateUncertain");
            // Claim the operation synchronously, before capability/permission/
            // document checks can yield to a Stop or a newer session.
            a = new Attempt(school, current); _active = a; _lastAttempt = a; Last(school, "Starting", "", "جارٍ طلب إذن إنشاء شبكة محلية؛ لم تثبت جاهزيتها بعد.");
            // Observe faults even if the originating bridge document disappears.
            _ = a.Completion.Task.ContinueWith(t => { _ = t.Exception; }, TaskContinuationOptions.OnlyOnFaulted);
        }
        try
        {
            var capability = await InspectAsync();
            if (!await IsCurrentAsync(current)) throw new InvalidOperationException("HOTSPOT_SESSION_CHANGED497");
            Task<bool>? permission = null;
            lock (_gate) {
                if (_active != a || a.Cancelled) throw new InvalidOperationException("HOTSPOT_CANCELLED497");
                if (capability.Sdk < 26 || !capability.Available) throw Error(school, "HOTSPOT_UNSUPPORTED497", "إنشاء الشبكة داخل التطبيق غير متاح على هذا الجهاز. افتح إعدادات النظام.", "Unsupported");
                CheckCapabilities(school, capability);
                if (capability.Permission != "Granted") permission = platform.RequestPermissionAsync();
            }
            if (permission is not null && !await permission)
                throw new InvalidOperationException("HOTSPOT_PERMISSION_DENIED497");
            if (!await IsCurrentAsync(current)) throw new InvalidOperationException("HOTSPOT_SESSION_CHANGED497");
            capability = await InspectAsync();
            lock (_gate)
            {
                if (_active != a || a.Cancelled) throw new InvalidOperationException("HOTSPOT_CANCELLED497");
                CheckCapabilities(school, capability);
                a.Requested = true; a.Phase = "Starting";
                // The platform call only registers its asynchronous callback.
                // The gate is released before waiting for permission/callback completion.
                platform.Start(new Events(this, a));
            }
        }
        catch (Exception error) when (error is not OutOfMemoryException)
        {
            lock (_gate)
            {
                if (a.Completion.Task.IsCompletedSuccessfully && _active == a && a.Phase == "Running") return Snapshot(school);
                if (a.Completion.Task.IsFaulted && a.Completion.Task.Exception?.InnerException is SchoolHotspotException497 decided) throw decided;
                var uncertain = a.Requested && error is not SchoolHotspotRequestRejected497 && !a.Completion.Task.IsCompleted;
                if (_active == a && a.Reservation is null && !uncertain) _active = null;
                if (_active == a && uncertain) a.Phase = a.Cancelled ? "Stopping" : "StateUncertain";
                if (!uncertain) a.Current = null;
                var code = uncertain ? "HOTSPOT_STATE_UNCERTAIN497" : error is SchoolHotspotException497 known ? known.Code : error is SchoolHotspotRequestRejected497 rejected ? rejected.Code : error.Message.StartsWith("HOTSPOT_", StringComparison.Ordinal) ? error.Message : "HOTSPOT_START_FAILED497";
                if (code == "HOTSPOT_PERMISSION_DENIED497" && ReferenceEquals(_lastAttempt, a)) _capability = _capability with { Permission = "Denied" };
                var message = uncertain ? "لم يتأكد رد استدعاء النظام؛ قد يصل رد الشبكة لاحقًا. حدّث الحالة ولا ترسل طلب إنشاء جديدًا الآن." : code == "HOTSPOT_PERMISSION_DENIED497" ? "لم يُسمح بإذن الأجهزة القريبة أو الموقع؛ لم ينشئ التطبيق شبكة. راجع أذونات التطبيق." :
                    code == "HOTSPOT_SESSION_CHANGED497" ? "تغيرت جلسة المدير؛ لم يُعتمد طلب الشبكة." : code == "HOTSPOT_CANCELLED497" ? "أُلغي طلب الشبكة." : error is SchoolHotspotException497 ? error.Message : "رفض النظام طلب الشبكة المحلية؛ لم نوقف شبكة قائمة. راجع إعدادات Wi-Fi والأذونات.";
                var failure = AttemptError(a, code, message, uncertain ? "StateUncertain" : code == "HOTSPOT_PERMISSION_DENIED497" ? "PermissionDenied" : "Failed");
                a.Completion.TrySetException(failure); throw failure;
            }
        }
        try {
            var elapsed = System.Diagnostics.Stopwatch.StartNew();
            while (!a.Completion.Task.IsCompleted && elapsed.Elapsed < _budget) {
                await Task.WhenAny(a.Completion.Task, Task.Delay(TimeSpan.FromMilliseconds(250)));
                if (a.Completion.Task.IsCompleted) break;
                if (!await IsCurrentAsync(current)) {
                    lock (_gate) {
                        if (_active == a && a.Phase != "Running") {
                            a.Cancelled = true; a.Phase = "Stopping"; a.Current = null;
                            a.Completion.TrySetException(AttemptError(a, "HOTSPOT_SESSION_CHANGED497", "تغيرت جلسة المدير؛ سيُحرر حجز الطلب إذا وصل رد النظام المتأخر.", "Stopping"));
                        }
                    }
                }
            }
            if (!a.Completion.Task.IsCompleted) throw new TimeoutException();
            return await a.Completion.Task;
        }
        catch (TimeoutException)
        {
            lock (_gate)
            {
                if (_active == a && a.Phase == "Running") return Snapshot(school);
                if (_active == a) a.Phase = "StateUncertain";
                throw AttemptError(a, "HOTSPOT_STATE_UNCERTAIN497", "لم يصل رد النظام بعد. حدّث الحالة قبل محاولة أخرى؛ لم نرسل طلب إنشاء مكرر.", "StateUncertain");
            }
        }
    }
    private void CheckCapabilities(string school, SchoolHotspotCapability497 capability)
    {
        if (capability.ErrorCode.Length > 0 || !capability.NetworkKnown)
            throw Error(school, capability.ErrorCode.Length > 0 ? capability.ErrorCode : "HOTSPOT_NETWORK_UNKNOWN497", "تعذر التأكد من حالة شبكة الجهاز؛ لم نغيّر اتصالًا قائمًا.");
        if (capability.StaConnected && capability.StaApConcurrent != true)
            throw Error(school, "HOTSPOT_STA_AP_CONFLICT497", "الجهاز متصل بشبكة Wi-Fi ولم يثبت دعم البث والاتصال معًا. بقي الاتصال الحالي محفوظًا؛ راجع إعدادات النظام.");
        if (capability.Sdk < 33 && capability.LocationEnabled == false)
            throw Error(school, "HOTSPOT_LOCATION_DISABLED497", "خدمات الموقع مطلوبة لهذا إصدار Android لطلب الشبكة المحلية. فعّلها من إعدادات النظام ثم أعد المحاولة.");
    }
    private async Task AcceptAsync(Attempt a, ISchoolHotspotReservation497 reservation)
    {
        var retained = false;
        try
        {
            lock (_gate)
            {
                if (_active != a || a.Cancelled) {
                    if (_active == a) { a.Reservation = reservation; a.Phase = "Stopping"; }
                    return;
                }
                if (a.Reservation is not null) { retained = ReferenceEquals(a.Reservation, reservation); return; }
                a.Reservation = reservation;
            }
            var session = a.Current;
            var authorized = session is not null && await IsCurrentAsync(session);
            lock (_gate) {
                if (_active != a || a.Cancelled || !authorized) {
                    if (_active == a) { a.Cancelled = true; a.Phase = "Stopping"; Last(a.School, "Idle", "HOTSPOT_SESSION_CHANGED497", "تغيرت الجلسة؛ سيُحرر حجز التطبيق دون اعتماد الشبكة."); }
                    a.Completion.TrySetException(new SchoolHotspotException497("HOTSPOT_SESSION_CHANGED497", "تغيرت جلسة المدير؛ لم يعتمد إنشاء الشبكة.", Snapshot(a.School))); return;
                }
            }
            var credentials = reservation.Credentials();
            if (string.IsNullOrWhiteSpace(credentials.Ssid) || Encoding.UTF8.GetByteCount(credentials.Ssid) > 32 || credentials.Password.Length is < 8 or > 63)
                throw new InvalidOperationException("لم يقدّم النظام معلومات اتصال آمنة بالشبكة.");
            lock (_gate)
            {
                if (_active != a || a.Cancelled || !authorized) {
                    if (_active == a) { a.Cancelled = true; a.Phase = "Stopping"; Last(a.School, "Idle", "HOTSPOT_SESSION_CHANGED497", "تغيرت الجلسة؛ سيُحرر حجز التطبيق دون اعتماد الشبكة."); }
                    a.Completion.TrySetException(new SchoolHotspotException497("HOTSPOT_SESSION_CHANGED497", "تغيرت جلسة المدير؛ لم يعتمد إنشاء الشبكة.", Snapshot(a.School))); return;
                }
                a.Credentials = credentials; a.Phase = "Running"; a.Current = null; retained = true;
                Last(a.School, "Running", "", "شبكة التطبيق المحلية تعمل بلا مشاركة إنترنت. خادم البيانات يبقى على الكمبيوتر؛ لم يُفحص مسار الهاتف المضيف إليه ولا جاهزية المزامنة.");
                a.Completion.TrySetResult(Snapshot(a.School));
            }
        }
        catch (Exception error) when (error is not OutOfMemoryException)
        {
            System.Diagnostics.Trace.WriteLine("Local hotspot callback failed: " + error.GetType().Name);
            lock (_gate) {
                if (_active == a) { a.Cancelled = true; a.Phase = "Stopping"; }
                var failure = AttemptError(a, "HOTSPOT_CALLBACK_FAILED497", "لم يثبت اعتماد الشبكة أو قراءة معلومات اتصالها؛ سيُحرر حجز التطبيق. راجع الحالة وأعد المحاولة.");
                a.Completion.TrySetException(failure);
            }
        }
        finally { if (!retained && Release(a, reservation)) { lock (_gate) { if (_active == a && a.Phase != "Running") { _active = null; if (_status is "Stopping" or "StateUncertain") Last(a.School, "Idle", "", "حُرر حجز التطبيق المتأخر؛ لم يُعتمد إنشاء الشبكة."); } } } }
    }
    private bool Release(Attempt a, ISchoolHotspotReservation497 reservation)
    {
        try { reservation.Dispose(); lock (_gate) _unreleased.RemoveAll(entry => ReferenceEquals(entry.Reservation, reservation)); return true; }
        catch (Exception error) when (error is not OutOfMemoryException)
        {
            System.Diagnostics.Trace.WriteLine("Local hotspot reservation release failed: " + error.GetType().Name);
            lock (_gate) {
                if (!_unreleased.Any(entry => ReferenceEquals(entry.Reservation, reservation))) _unreleased.Add((a, reservation));
                if (_active == a) { a.Phase = "StateUncertain"; a.Cancelled = true; a.Reservation = reservation; a.Credentials = null; a.Current = null; }
                if (_active == a) Last(a.School, "StateUncertain", "HOTSPOT_RELEASE_UNCONFIRMED497", "لم يؤكد النظام تحرير حجز التطبيق؛ حدّث الحالة أو أعد الإيقاف. لم نعلن توقف الشبكة.");
                var failure = new SchoolHotspotException497("HOTSPOT_RELEASE_UNCONFIRMED497", "لم يتأكد تحرير حجز التطبيق السابق؛ أعد الإيقاف.", Snapshot(a.School));
                a.Completion.TrySetException(failure);
            }
            return false;
        }
    }
    private void Failed(Attempt a, int reason)
    {
        ISchoolHotspotReservation497? release;
        lock (_gate) {
            if (_active != a) return;
            release = a.Reservation; a.Credentials = null; a.Current = null; if (release is null) _active = null; else { a.Cancelled = true; a.Phase = "Stopping"; }
            var code = reason switch { 1 => "HOTSPOT_NO_CHANNEL497", 3 => "HOTSPOT_INCOMPATIBLE_MODE497", 4 => "HOTSPOT_DISALLOWED497", _ => "HOTSPOT_START_FAILED497" };
            var message = reason switch { 1 => "لا توجد قناة Wi-Fi متاحة للبث الآن.", 3 => "النظام في وضع غير متوافق، أو توجد مشاركة شبكة أخرى. لم نوقفها؛ راجع إعدادات النظام.", 4 => "سياسة الجهاز تمنع إنشاء شبكة محلية.", _ => "لم يتمكن النظام من إنشاء الشبكة المحلية. راجع الأذونات وإعدادات Wi-Fi." };
            a.Completion.TrySetException(AttemptError(a, code, message));
        }
        if (release is not null && Release(a, release)) { lock (_gate) { if (_active == a) _active = null; } }
    }
    private void Stopped(Attempt a)
    {
        ISchoolHotspotReservation497? release;
        lock (_gate) {
            if (_active != a) return;
            release = a.Reservation; a.Credentials = null; a.Current = null; if (release is null) _active = null; else { a.Cancelled = true; a.Phase = "Stopping"; }
            Last(a.School, "Idle", "HOTSPOT_STOPPED497", "أوقف النظام الشبكة المحلية. بيانات المدرسة محفوظة.");
            a.Completion.TrySetException(new SchoolHotspotException497("HOTSPOT_STOPPED497", _message, Snapshot(a.School)));
        }
        if (release is not null && Release(a, release)) { lock (_gate) { if (_active == a) _active = null; } }
    }
    internal async Task<SchoolHotspotState497> StopAsync(string school, Func<Task<bool>> current)
    {
        ValidateSchool(school); Attempt? generation;
        lock (_gate) {
            if (_active is not null && _active.School != school) throw Error(school, "HOTSPOT_OWNER_MISMATCH497", "هذا الحجز يخص مدرسة أخرى؛ لم نوقف الشبكة.");
            generation = _lastAttempt;
        }
        await InspectAsync(); var release = new List<(Attempt Attempt, ISchoolHotspotReservation497 Reservation)>();
        if (!await IsCurrentAsync(current)) { lock (_gate) throw Error(school, "HOTSPOT_SESSION_CHANGED497", "تغيرت جلسة المدير؛ لم يوقف التطبيق الشبكة."); }
        lock (_gate)
        {
            if (!ReferenceEquals(generation, _lastAttempt)) throw Error(school, "HOTSPOT_OPERATION_SUPERSEDED497", "طلب الإيقاف يخص جيلًا سابقًا؛ لم يوقف التطبيق الشبكة الأحدث.");
            var a = _active;
            if (a is not null && a.School != school) throw Error(school, "HOTSPOT_OWNER_MISMATCH497", "هذا الحجز يخص مدرسة أخرى؛ لم نوقف الشبكة.");
            if (a is not null) {
                a.Cancelled = true; a.Credentials = null; a.Current = null;
                if (a.Reservation is not null) release.Add((a, a.Reservation));
                if (!a.Requested) _active = null; else a.Phase = "Stopping";
                a.Completion.TrySetException(new SchoolHotspotException497("HOTSPOT_CANCELLED497", "أُلغي طلب الشبكة بطلب المدير.", Snapshot(school)));
            }
            foreach (var entry in _unreleased.Where(entry => entry.Attempt.School == school))
                if (!release.Any(existing => ReferenceEquals(existing.Reservation, entry.Reservation))) release.Add(entry);
            Last(school, _active is null ? "Idle" : "Stopping", "", _active is null ? "حُرر حجز التطبيق. قد تبقى شبكة يطلبها تطبيق آخر؛ لم نوقف مشاركة النظام." : "سُجل إلغاء الطلب؛ سيُحرر حجز التطبيق عند وصول رد النظام. لا ترسل طلب إنشاء آخر الآن.");
        }
        var failed = false;
        foreach (var entry in release) {
            if (!Release(entry.Attempt, entry.Reservation)) failed = true;
            else { lock (_gate) { if (_active == entry.Attempt && entry.Attempt.Cancelled) _active = null; } }
        }
        lock (_gate) {
            if (failed) throw new SchoolHotspotException497("HOTSPOT_RELEASE_UNCONFIRMED497", "لم يتأكد تحرير بعض حجوزات التطبيق لهذه المدرسة؛ أعد الإيقاف.", Snapshot(school));
            if (ReferenceEquals(generation, _lastAttempt) && _active is null && !_unreleased.Any(entry => entry.Attempt.School == school)) Last(school, "Idle", "", "حُررت حجوزات التطبيق لهذه المدرسة فقط. قد تبقى شبكة يطلبها تطبيق آخر؛ لم نوقف مشاركة النظام.");
            return Snapshot(school);
        }
    }
    internal SchoolHotspotCredentials497 Credentials(string school)
    {
        ValidateSchool(school); lock (_gate) {
            if (_active?.School != school || _active.Phase != "Running" || _active.Credentials is null)
                throw Error(school, "HOTSPOT_CREDENTIALS_UNAVAILABLE497", "لا توجد معلومات اتصال لحجز شبكة جارٍ لهذه المدرسة.");
            return _active.Credentials;
        }
    }
}
#endif

#if ANDROID
    internal static class SchoolLocalHotspot497
    {
        private static readonly AndroidHotspotPlatform497 Platform = new();
        private static readonly SchoolHotspotController497 Controller = new(Platform);
        internal static Task<SchoolHotspotState497> StatusAsync(string school) => Controller.StatusAsync(school);
        internal static Task<SchoolHotspotState497> StartAsync(string school, Func<Task<bool>> current) => Controller.StartAsync(school, current);
        internal static Task<SchoolHotspotState497> StopAsync(string school, Func<Task<bool>> current) => Controller.StopAsync(school, current);
        internal static SchoolHotspotCredentials497 Credentials(string school) => Controller.Credentials(school);
        internal static async Task OpenSettingsAsync(string school, Func<Task<bool>> current)
        {
            var state = await Controller.StatusAsync(school);
            if (!await current()) throw new SchoolHotspotException497("HOTSPOT_SESSION_CHANGED497", "تغيرت جلسة المدير؛ لم تفتح الإعدادات.", state);
            var action = state.permissionState == "Denied" ? Android.Provider.Settings.ActionApplicationDetailsSettings :
                state.reasonCode == "HOTSPOT_LOCATION_DISABLED497" ? Android.Provider.Settings.ActionLocationSourceSettings : Android.Provider.Settings.ActionWifiSettings;
            using var intent = new Android.Content.Intent(action);
            if (action == Android.Provider.Settings.ActionApplicationDetailsSettings)
                intent.SetData(Android.Net.Uri.Parse("package:" + Android.App.Application.Context.PackageName));
            intent.AddFlags(Android.Content.ActivityFlags.NewTask);
            Android.App.Application.Context.StartActivity(intent);
        }
    }
    internal sealed class AndroidHotspotPlatform497 : ISchoolHotspotPlatform497
    {
        private bool _asked;
        private readonly SchoolHotspotNativeGate497 _native = new(); // Also strongly owns the active Java callback peer.
        private static Android.Net.Wifi.WifiManager? Manager => Android.App.Application.Context.GetSystemService(Android.Content.Context.WifiService) as Android.Net.Wifi.WifiManager;
        public async Task<SchoolHotspotCapability497> InspectAsync()
        {
            var sdk = (int)Android.OS.Build.VERSION.SdkInt;
            if (sdk < 26) return new(sdk, false, "NotRequired", true, false, null, null);
            var context = Android.App.Application.Context; var manager = Manager;
            if (manager is null || context.PackageManager?.HasSystemFeature(Android.Content.PM.PackageManager.FeatureWifi) != true)
                return new(sdk, false, "NotRequired", false, false, null, null);
            var permission = await Microsoft.Maui.ApplicationModel.Permissions.CheckStatusAsync<HotspotPermission>();
            var permissions = permission == Microsoft.Maui.ApplicationModel.PermissionStatus.Granted ? "Granted" : _asked ? "Denied" : "NotRequested";
            try {
                var cm = context.GetSystemService(Android.Content.Context.ConnectivityService) as Android.Net.ConnectivityManager;
                if (cm is null) return new(sdk, true, permissions, false, false, null, null, "HOTSPOT_NETWORK_UNKNOWN497", "تعذر قراءة حالة اتصال الجهاز.");
                var station = cm.GetAllNetworks().Any(network => cm.GetNetworkCapabilities(network)?.HasTransport(Android.Net.TransportType.Wifi) == true);
                bool? concurrent = sdk >= 30 ? manager.IsStaApConcurrencySupported : null;
                bool? location = null;
                if (sdk < 33) {
                    var lm = context.GetSystemService(Android.Content.Context.LocationService) as Android.Locations.LocationManager;
                    if (lm is not null) location = sdk >= 28 ? lm.IsLocationEnabled : lm.IsProviderEnabled(Android.Locations.LocationManager.GpsProvider) || lm.IsProviderEnabled(Android.Locations.LocationManager.NetworkProvider);
                }
                return new(sdk, true, permissions, true, station, concurrent, location);
            }
            catch (Exception error) when (error is not OutOfMemoryException) {
                System.Diagnostics.Trace.WriteLine("Local hotspot capability read failed: " + error.GetType().Name);
                return new(sdk, true, permissions, false, false, null, null, "HOTSPOT_CAPABILITY_UNAVAILABLE497", "لم يتأكد فحص قدرة الشبكة؛ راجع أذونات التطبيق وإعدادات النظام.");
            }
        }
        public async Task<bool> RequestPermissionAsync()
        {
            _asked = true;
            return await Microsoft.Maui.ApplicationModel.MainThread.InvokeOnMainThreadAsync(async () =>
                await Microsoft.Maui.ApplicationModel.Permissions.RequestAsync<HotspotPermission>() == Microsoft.Maui.ApplicationModel.PermissionStatus.Granted);
        }
        public void Start(ISchoolHotspotEvents497 events)
        {
            if (!OperatingSystem.IsAndroidVersionAtLeast(26)) throw new SchoolHotspotRequestRejected497("HOTSPOT_UNSUPPORTED497");
            var manager = Manager ?? throw new SchoolHotspotRequestRejected497("HOTSPOT_UNSUPPORTED497");
            var callback = new Callback(events, DropCallback, CloseReservation);
            _native.Start(callback, () => {
                try { manager.StartLocalOnlyHotspot(callback, new Android.OS.Handler(Android.OS.Looper.MainLooper!)); }
                catch (Java.Lang.SecurityException error) {
                    System.Diagnostics.Trace.WriteLine("Local hotspot permission refused: " + error.GetType().Name);
                    throw new SchoolHotspotRequestRejected497("HOTSPOT_PERMISSION_DENIED497");
                }
            });
        }
        private void DropCallback(Callback callback) => _native.End(callback);
        private void CloseReservation(Callback callback, Android.Net.Wifi.WifiManager.LocalOnlyHotspotReservation reservation) => _native.Close(callback, reservation.Close);
        private sealed class HotspotPermission : Microsoft.Maui.ApplicationModel.Permissions.BasePlatformPermission
        {
            public override (string androidPermission, bool isRuntime)[] RequiredPermissions => OperatingSystem.IsAndroidVersionAtLeast(33)
                ? [("android.permission.NEARBY_WIFI_DEVICES", true)]
                : [("android.permission.ACCESS_COARSE_LOCATION", true), ("android.permission.ACCESS_FINE_LOCATION", true)];
        }
        private sealed class Callback(ISchoolHotspotEvents497 events, Action<Callback> release, Action<Callback, Android.Net.Wifi.WifiManager.LocalOnlyHotspotReservation> close) : Android.Net.Wifi.WifiManager.LocalOnlyHotspotCallback
        {
            public override void OnStarted(Android.Net.Wifi.WifiManager.LocalOnlyHotspotReservation reservation) => events.Started(new Reservation(reservation, () => close(this, reservation)));
            public override void OnFailed(Android.Net.Wifi.LocalOnlyHotspotCallbackErrorCode reason) { release(this); events.Failed((int)reason); }
            public override void OnStopped() { release(this); events.Stopped(); }
        }
        private sealed class Reservation(Android.Net.Wifi.WifiManager.LocalOnlyHotspotReservation reservation, Action close) : ISchoolHotspotReservation497
        {
            private bool _closed;
            private readonly object _closeGate = new();
            public SchoolHotspotCredentials497 Credentials()
            {
                if (OperatingSystem.IsAndroidVersionAtLeast(30)) {
                    var value = reservation.SoftApConfiguration;
                    return new(value?.Ssid ?? "", value?.Passphrase ?? "");
                }
                var old = reservation.WifiConfiguration;
                return new(old?.Ssid?.Trim('"') ?? "", old?.PreSharedKey?.Trim('"') ?? "");
            }
            public void Dispose() {
                lock (_closeGate) { if (_closed) return; close(); _closed = true; reservation.Dispose(); }
            }
        }
    }
#endif
