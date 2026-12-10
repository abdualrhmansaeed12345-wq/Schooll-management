using System;
using System.IO;
using System.Text.Json;

namespace SchoolManagement.Mobile;

internal static class PortableRestoreIdentity461
{
    internal static string Validate(JsonElement data, string? expectedSchool, string? expectedEndpoint = null,string? pairedEndpoint=null)
    {
        var school = WorkspacePolicy.School(data);
        var hasActiveEndpoint = false;
        void ActiveEndpoint(string declared)
        {
            RequireEndpoint(expectedEndpoint,declared,pairedEndpoint);
            hasActiveEndpoint |= declared.Length > 0;
        }
        if (data.TryGetProperty("settings",out var settings))
        {
            RequireSame(school,WorkspacePolicy.Text(settings,"schoolCode"));
            ActiveEndpoint(WorkspacePolicy.Text(settings,"syncUrl"));
            ActiveEndpoint(WorkspacePolicy.Text(settings,"syncApiUrl"));
            if(settings.TryGetProperty("syncV6",out var sync))
                ActiveEndpoint(WorkspacePolicy.Text(sync,"endpoint"));
            if (settings.TryGetProperty("offlineAccount",out var account))
                RequireSame(school,WorkspacePolicy.Text(account,"schoolId"));
        }
        if (data.TryGetProperty("v12",out var v12) && v12.TryGetProperty("tenant",out var tenant))
        {
            RequireSame(school,WorkspacePolicy.Text(tenant,"schoolId"));
            ActiveEndpoint(WorkspacePolicy.Text(tenant,"endpoint"));
        }
        if(data.TryGetProperty("_localSyncAck317",out var journal))
            RequireEndpoint(expectedEndpoint,WorkspacePolicy.Text(journal,"endpoint"),pairedEndpoint);
        if (!string.IsNullOrEmpty(expectedEndpoint) && !hasActiveEndpoint)
            throw new InvalidDataException("النسخة لا تحتوي وجهة مزامنة تثبت ارتباطها بالمساحة المفتوحة؛ لم تُنشأ قاعدة مستعادة أو تتغير البيانات.");
        if (expectedSchool != null && !string.Equals(school,expectedSchool.Trim(),StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("هذه النسخة تخص مدرسة أخرى؛ بقيت المدرسة الحالية وعملياتها كما هي.");
        return school;
    }
    private static void RequireEndpoint(string? expected,string declared,string? paired)
    {
        // An in-app restore retains the current authority, including public API
        // installations without Hybrid metadata. Standalone recovery passes null.
        if(!string.IsNullOrEmpty(expected) && declared.Length > 0 && !string.Equals(expected,declared,StringComparison.Ordinal) && !string.Equals(paired,declared,StringComparison.Ordinal))
            throw new InvalidDataException("وجهة المزامنة في النسخة تختلف عن مساحة المدرسة المفتوحة؛ لم تُنشأ قاعدة مستعادة أو تتغير العمليات.");
    }
    private static void RequireSame(string expected,string declared)
    {
        if (declared.Length > 0 && !string.Equals(expected,declared.Trim(),StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("هوية المدرسة داخل النسخة غير متطابقة؛ لم تُفعّل الاستعادة.");
    }
}
