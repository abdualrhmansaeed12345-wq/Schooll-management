using System.Text.Json;

namespace SchoolSetup;

// Host-local control metadata only. No marker and no explicit policy retain the
// existing installation's startup and authentication behavior.
internal static class HostStartupPolicy508
{
    internal const string RetirementMessage = "تم تقاعد خادم هذه المدرسة أثناء نقل بياناتها. تشغيل المصدر متوقف؛ راجع إيصالات النقل وخطة الرجوع قبل تشغيل أي نسخة أخرى.";
    internal static void AssertCanStart(string home)
    {
        var marker = Path.Combine(Path.GetFullPath(home), "bridge", "migration-retired508.json");
        try { _ = File.GetAttributes(marker); }
        catch (FileNotFoundException) { return; }
        catch (DirectoryNotFoundException) { return; }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        { throw new IOException(RetirementMessage, error); }
        // Presence, including an empty, corrupt, linked or directory marker, is
        // fail-closed. Startup never removes or recreates retirement evidence.
        throw new IOException(RetirementMessage);
    }

    internal static bool? CredentialFirstLogin(JsonElement host)
    {
        if (!host.TryGetProperty("credentialFirstLogin508Enabled", out var value)) return null;
        if (value.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
            throw new IOException("سياسة دخول الأجهزة في إعداد الخادم غير صالحة؛ يجب أن تكون true أو false. لم تُغيّر سياسة المدرسة.");
        return value.GetBoolean();
    }
}
