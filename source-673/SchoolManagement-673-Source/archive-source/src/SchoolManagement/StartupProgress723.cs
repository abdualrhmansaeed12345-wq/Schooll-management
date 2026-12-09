using System;

namespace SchoolManagement.Mobile;

// A slow transfer is not a stalled renderer. Only verified forward movement
// extends the idle budget; readiness probes and repeated counters do not.
internal sealed class StartupProgress723
{
    internal const long IdleMilliseconds = 120_000;
    internal const long MaximumMilliseconds = 900_000;
    private readonly object _gate = new();
    private string _generation = "", _phase = "prepare-begin";
    private int _stage;
    private long _started, _advanced, _completed, _total, _preparedBytes;

    internal void Begin(string generation, long now)
    {
        if (!Guid.TryParseExact(generation, "N", out _)) throw new ArgumentException("Invalid startup generation.", nameof(generation));
        lock (_gate)
        {
            _generation = generation; _phase = "prepare-begin"; _stage = 0;
            _started = _advanced = now; _completed = _total = _preparedBytes = 0;
        }
    }

    internal bool Stage(string generation, string phase, long now)
    {
        var stage = phase switch
        {
            "prepare-begin" => 0, "sqlite-begin" => 1, "sqlite-ready" => 2,
            "session-begin" => 3, "session-ready" => 4, "assets-ready" => 5,
            "source-assigning" => 6, "source-assigned" => 7, _ => -1
        };
        lock (_gate)
        {
            if (generation != _generation || stage <= _stage || now < _advanced) return false;
            _stage = stage; _phase = phase; _advanced = now; _completed = _total = 0;
            return true;
        }
    }

    internal bool Transfer(string generation, long completed, long total, bool complete, long now)
    {
        lock (_gate)
        {
            if (generation != _generation || total < 0 || completed < 0 || completed > total ||
                complete && completed != total || now < _advanced) return false;
            var stage = complete ? 9 : 8;
            if (stage < _stage || stage == _stage && (total != _total || completed <= _completed)) return false;
            _stage = stage; _phase = complete ? "payload-transferred" : "payload-transfer";
            _completed = completed; _total = total; _advanced = now;
            return true;
        }
    }

    // Reading and authenticating attachment files happens before UI transfer.
    // Only newly processed bytes advance this counter; probes cannot reset it.
    internal bool Preparation(string generation, long verifiedBytes, long now)
    {
        lock (_gate)
        {
            if (generation != _generation || _stage > 1 || verifiedBytes <= _completed || now < _advanced)
                return false;
            _stage = 1; _phase = "sqlite-begin"; _preparedBytes = _completed = verifiedBytes; _total = 0; _advanced = now;
            return true;
        }
    }

    internal Snapshot? Read(string generation, long now)
    {
        lock (_gate)
        {
            if (generation != _generation) return null;
            return new Snapshot(_phase, _completed, _total, Math.Max(0, now - _started), Math.Max(0, now - _advanced), _preparedBytes);
        }
    }

    internal readonly record struct Snapshot(string Phase, long Completed, long Total, long Elapsed, long Idle, long PreparedBytes = 0)
    {
        // Reading verified SQLite pages can take longer than the UI deadline. Extend
        // only for substantial measured progress; a stopped read still hits the idle limit.
        private long Deadline => MaximumMilliseconds + Math.Min(6L * 60 * 60 * 1000, PreparedBytes / (1024 * 1024) * 1500);
        internal bool Expired => Idle >= IdleMilliseconds || Elapsed >= Deadline;
        internal string Description => Phase switch
        {
            "prepare-begin" or "sqlite-begin" => "جارٍ قراءة مساحة المدرسة والتحقق منها…",
            "sqlite-ready" or "session-begin" or "session-ready" or "assets-ready" => "جارٍ تجهيز ملفات الواجهة لمساحة المدرسة…",
            "payload-transfer" when Total > 0 => "جارٍ نقل بيانات المدرسة إلى الواجهة: " + (Completed * 100 / Total).ToString(System.Globalization.CultureInfo.InvariantCulture) + "٪…",
            "payload-transferred" => "اكتمل نقل البيانات. جارٍ تجهيز شاشة المدرسة…",
            _ => "جارٍ تجهيز شاشة المدرسة…"
        };
        internal string FailureReason => Elapsed >= Deadline
            ? "استغرق فتح مساحة المدرسة أكثر من المهلة القصوى. لم يُعتمد فتحها أو حفظ بيانات جديدة؛ يمكنك إعادة المحاولة أو تصدير نسخة إنقاذ دون مسح التطبيق."
            : "لم يتقدم فتح مساحة المدرسة خلال الدقيقتين الأخيرتين. " + Description + " يمكنك إعادة المحاولة أو تصدير نسخة إنقاذ دون مسح التطبيق.";
    }
}
