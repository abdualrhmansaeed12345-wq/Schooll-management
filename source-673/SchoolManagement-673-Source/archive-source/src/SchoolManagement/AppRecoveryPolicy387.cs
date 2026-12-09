using System;

namespace SchoolManagement.Mobile;

internal sealed class AppRecoveryPolicy387
{
    private DateTimeOffset? _window;
    private int _attempts;
    internal bool TryAutomatic(DateTimeOffset now)
    {
        if (!_window.HasValue || now - _window.Value >= TimeSpan.FromMinutes(5)) { _window = now; _attempts = 0; }
        if (_attempts >= 2) return false;
        _attempts++;
        return true;
    }
}
