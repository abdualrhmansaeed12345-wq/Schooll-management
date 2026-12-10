using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

namespace SchoolSetup;

internal enum SetupConnectionMode722 { Lan, LocalOnly, External }

internal sealed record NetworkCandidate722(string Address, string Adapter, string Source)
{
    public override string ToString() => Address + " — " + Adapter;
}

internal sealed record DiscoveryReport722(IReadOnlyList<NetworkCandidate722> Candidates, IReadOnlyList<string> Diagnostics);

/// <summary>
/// Discovers candidates without relying on Wine's optional adapter metadata. An
/// address is not usable merely because it was discovered: setup must call the
/// separate socket probe before preparing a local service.
/// </summary>
internal static class SetupNetwork722
{
    internal static async Task<DiscoveryReport722> DiscoverAsync(bool alternate, CancellationToken cancellation = default)
    {
        var candidates = new List<NetworkCandidate722>();
        var diagnostics = new List<string>();
        try
        {
            // A provider that hangs must not hang the wizard. The worker owns its
            // lists; a late result cannot mutate the result returned to the UI.
            var native = await Task.Run(DiscoverNative, cancellation).WaitAsync(TimeSpan.FromSeconds(3), cancellation);
            candidates.AddRange(native.Candidates.Where(CanOfferAddress744));
            diagnostics.AddRange(native.Diagnostics);
        }
        catch (TimeoutException) { diagnostics.Add("تأخر Windows في تعداد واجهات الشبكة؛ جرى الانتقال إلى طريقة بديلة."); }

        if (alternate || candidates.Count == 0)
        {
            using (var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellation))
            {
                deadline.CancelAfter(TimeSpan.FromSeconds(2));
                try
                {
                    var addresses = await Dns.GetHostAddressesAsync(Dns.GetHostName(), deadline.Token);
                    foreach (var address in addresses.Where(IsPrivateIPv4))
                    {
                        var candidate = new NetworkCandidate722(address.ToString(), "عنوان اسم هذا الجهاز", "dns");
                        if (CanOfferAddress744(candidate)) candidates.Add(candidate);
                    }
                }
                catch (OperationCanceledException) when (!cancellation.IsCancellationRequested)
                { diagnostics.Add("انتهت مهلة البحث عن عناوين اسم هذا الجهاز."); }
                catch (Exception error) when (error is SocketException or ArgumentException or InvalidOperationException)
                { diagnostics.Add("تعذر اكتشاف العنوان من اسم الجهاز: " + error.Message); }
            }

            if (OperatingSystem.IsWindows())
            {
                var fallback = await ReadIpConfigAsync(cancellation);
                candidates.AddRange(fallback.Candidates.Where(CanOfferAddress744));
                diagnostics.AddRange(fallback.Diagnostics);
            }
        }
        cancellation.ThrowIfCancellationRequested();
        var unique = candidates.DistinctBy(candidate => candidate.Address, StringComparer.Ordinal).ToArray();
        if (unique.Length == 0)
            diagnostics.Add("لم يُكتشف عنوان خاص للشبكة. يمكنك إدخال IPv4 الفعلي يدويًا، أو اختيار التشغيل المحلي على هذا الجهاز، أو الاستضافة الخارجية.");
        return new(unique, diagnostics.ToArray());
    }

    // DNS and virtual adapters can retain a private address after its interface
    // disappears. Binding an ephemeral port checks ownership without starting
    // a service. Other restrictions are diagnosed by the normal connection test.
    internal static bool CanOfferAddress744(NetworkCandidate722 candidate)
    {
        if (!IPAddress.TryParse(candidate.Address, out var address)) return false;
        try
        {
            using var socket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp);
            socket.Bind(new IPEndPoint(address, 0));
            return true;
        }
        catch (SocketException error) { return error.SocketErrorCode != SocketError.AddressNotAvailable; }
        catch (PlatformNotSupportedException) { return true; }
    }

    private static DiscoveryReport722 DiscoverNative()
    {
        var candidates = new List<(int Priority, NetworkCandidate722 Candidate)>();
        var diagnostics = new List<string>();
        NetworkInterface[] adapters;
        try { adapters = NetworkInterface.GetAllNetworkInterfaces(); }
        catch (Exception error) when (IsAdapterError(error))
        {
            return new(Array.Empty<NetworkCandidate722>(), new[] { "تعذر تعداد واجهات الشبكة: " + error.Message });
        }
        foreach (var adapter in adapters)
        {
            var name = "واجهة شبكة";
            try { name = adapter.Name; }
            catch (Exception error) when (IsAdapterError(error))
            { diagnostics.Add("تعذر قراءة اسم واجهة؛ سيستمر فحص عناوينها: " + error.Message); }
            var priority = 2;
            try
            {
                // Up improves ordering only. Unknown/down status, a virtual
                // adapter, or missing MAC/gateway never excludes an address.
                priority = adapter.OperationalStatus == OperationalStatus.Up ? 0 : 2;
                if (adapter.NetworkInterfaceType != NetworkInterfaceType.Wireless80211) priority++;
            }
            catch (Exception error) when (IsAdapterError(error))
            { diagnostics.Add("بعض خصائص الواجهة «" + name + "» غير متاحة؛ سيستمر فحص عنوانها: " + error.Message); }
            try
            {
                foreach (var item in adapter.GetIPProperties().UnicastAddresses)
                    if (IsPrivateIPv4(item.Address))
                        candidates.Add((priority, new(item.Address.ToString(), name, "network-interface")));
            }
            catch (Exception error) when (IsAdapterError(error))
            { diagnostics.Add("تعذر قراءة عناوين الواجهة «" + name + "»: " + error.Message); }
        }
        return new(candidates.OrderBy(item => item.Priority).Select(item => item.Candidate).ToArray(), diagnostics.ToArray());
    }

    private static bool IsAdapterError(Exception error) =>
        error is Win32Exception or NotSupportedException or InvalidOperationException or UnauthorizedAccessException;

    private static async Task<DiscoveryReport722> ReadIpConfigAsync(CancellationToken cancellation)
    {
        var diagnostics = new List<string>();
        var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "ipconfig.exe");
        if (!Path.IsPathFullyQualified(path) || !File.Exists(path))
            return new(Array.Empty<NetworkCandidate722>(), new[] { "أداة ipconfig الخاصة بالنظام غير متاحة؛ يبقى إدخال العنوان يدويًا متاحًا." });
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
        deadline.CancelAfter(TimeSpan.FromSeconds(3));
        using var process = new Process
        {
            StartInfo = new ProcessStartInfo(path)
            {
                UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardOutput = true, RedirectStandardError = true
            }
        };
        try
        {
            // No shell or PATH lookup and no user-supplied process arguments.
            if (!process.Start()) throw new IOException("تعذر تشغيل أداة ipconfig.");
            var output = process.StandardOutput.ReadToEndAsync(deadline.Token);
            var errors = process.StandardError.ReadToEndAsync(deadline.Token);
            await process.WaitForExitAsync(deadline.Token);
            var text = await output;
            var errorText = (await errors).Trim();
            if (process.ExitCode != 0)
                diagnostics.Add("انتهى فحص ipconfig بالرمز " + process.ExitCode + (errorText.Length == 0 ? "." : ": " + errorText));
            return new(ParseIpConfig(text), diagnostics.ToArray());
        }
        catch (OperationCanceledException) when (!cancellation.IsCancellationRequested)
        { diagnostics.Add("انتهت مهلة فحص ipconfig؛ يمكنك إدخال العنوان يدويًا."); }
        catch (Exception error) when (error is Win32Exception or IOException or InvalidOperationException or NotSupportedException)
        { diagnostics.Add("تعذر تنفيذ فحص ipconfig: " + error.Message); }
        finally
        {
            try { if (process.Id > 0 && !process.HasExited) process.Kill(entireProcessTree: true); }
            catch (Exception error) when (error is Win32Exception or InvalidOperationException or NotSupportedException)
            { diagnostics.Add("تعذر إنهاء عملية فحص الشبكة: " + error.Message); }
        }
        cancellation.ThrowIfCancellationRequested();
        return new(Array.Empty<NetworkCandidate722>(), diagnostics.ToArray());
    }

    internal static IReadOnlyList<NetworkCandidate722> ParseIpConfig(string output)
    {
        var candidates = new List<NetworkCandidate722>();
        var adapter = "ipconfig";
        foreach (var original in output.Split('\n'))
        {
            var line = new string(original.Where(character => char.GetUnicodeCategory(character) != UnicodeCategory.Format).ToArray()).TrimEnd('\r');
            var text = line.Trim();
            if (text.Length == 0) continue;
            if (!char.IsWhiteSpace(line[0]) && text.EndsWith(':')) { adapter = text.TrimEnd(':'); continue; }
            var separator = text.IndexOf(':');
            if (separator < 0) continue;
            var label = text[..separator];
            // Never pick the first IP-looking token: gateways, DNS and subnet
            // masks are not addresses owned by this computer. The IPv4 token is
            // retained by localized Windows/Wine output, including Arabic. Use
            // known address labels, not any line containing the IPv4 token.
            // Unknown localizations remain candidates for manual entry only.
            if (!Regex.IsMatch(label, @"\bIPv4\s+Address\b|\bIP\s+Address\b|\bAdresse\s+IPv4\b|\bIPv4[-\s]+Adresse\b|\b(?:Dirección|Endereço|Indirizzo)\s+IPv4\b|عنوان\s+(?:IPv4|IP)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)) continue;
            if (Regex.IsMatch(label, @"gateway|mask|subnet|dns|dhcp|بوابة|قناع|خادم|ملقم", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)) continue;
            var match = Regex.Match(text[(separator + 1)..].Trim(), @"\A(?<ip>[0-9]{1,3}(?:\.[0-9]{1,3}){3})(?:\s*\([^\r\n]*\))?\s*\z", RegexOptions.CultureInvariant);
            if (!match.Success || !TryStrictIPv4(match.Groups["ip"].Value, out var address) || !IsPrivateIPv4(address)) continue;
            candidates.Add(new(address.ToString(), adapter, "ipconfig"));
        }
        return candidates.DistinctBy(candidate => candidate.Address, StringComparer.Ordinal).ToArray();
    }

    internal static string ValidateAddress(string value, SetupConnectionMode722 mode)
    {
        var text = value.Trim();
        if (mode == SetupConnectionMode722.External)
        {
            if (text.Length != 0) throw new IOException("الاستضافة الخارجية لا تحتاج عنوان شبكة محليًا.");
            return "";
        }
        if (!TryStrictIPv4(text, out var address))
            throw new IOException("أدخل عنوان IPv4 كاملًا من أربع خانات، مثل 192.168.1.20، دون منفذ أو رابط.");
        if (mode == SetupConnectionMode722.LocalOnly)
        {
            if (!address.Equals(IPAddress.Loopback)) throw new IOException("التشغيل المحلي على هذا الجهاز يستخدم 127.0.0.1 فقط.");
        }
        else if (mode == SetupConnectionMode722.Lan && address.GetAddressBytes() is [100, >= 64 and <= 127, _, _])
            throw new IOException("هذا عنوان VPN. اختر هنا عنوان الكمبيوتر على شبكة المدرسة المحلية ثم أضف عنوان VPN في خطوة الاتصال البعيد.");
        else if (mode != SetupConnectionMode722.Lan || !IsPrivateIPv4(address))
            throw new IOException("اتصال أجهزة المدرسة يحتاج IPv4 خاصًا من الشبكة المتصلة (10.x.x.x أو 172.16–31.x.x أو 192.168.x.x). العنوان 127.0.0.1 للتشغيل المحلي فقط.");
        return address.ToString();
    }

    private static bool TryStrictIPv4(string value, out IPAddress address)
    {
        address = IPAddress.None;
        var parts = value.Split('.');
        if (parts.Length != 4) return false;
        var bytes = new byte[4];
        for (var index = 0; index < parts.Length; index++)
        {
            var part = parts[index];
            if (part.Length is < 1 or > 3 || part.Length > 1 && part[0] == '0' || part.Any(character => character < '0' || character > '9') ||
                !byte.TryParse(part, NumberStyles.None, CultureInfo.InvariantCulture, out bytes[index])) return false;
        }
        address = new IPAddress(bytes);
        return true;
    }

    private static bool IsPrivateIPv4(IPAddress address)
    {
        if (address.AddressFamily != AddressFamily.InterNetwork) return false;
        var bytes = address.GetAddressBytes();
        return bytes[0] == 10 || bytes[0] == 172 && bytes[1] is >= 16 and <= 31 || bytes[0] == 192 && bytes[1] == 168;
    }

    internal static async Task VerifyBindableAsync(string value, SetupConnectionMode722 mode, CancellationToken cancellation = default)
    {
        var normalized = ValidateAddress(value, mode);
        if (mode == SetupConnectionMode722.External) { cancellation.ThrowIfCancellationRequested(); return; }
        var address = IPAddress.Parse(normalized);
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
        deadline.CancelAfter(TimeSpan.FromSeconds(2));
        var listener = new TcpListener(address, 0);
        try
        {
            cancellation.ThrowIfCancellationRequested();
            listener.ExclusiveAddressUse = true;
            listener.Start(1);
            var port = ((IPEndPoint)listener.LocalEndpoint).Port;
            using var outgoing = new TcpClient(AddressFamily.InterNetwork);
            await outgoing.ConnectAsync(address, port, deadline.Token);
            using var incoming = await listener.AcceptTcpClientAsync(deadline.Token);
            var nonce = RandomNumberGenerator.GetBytes(32);
            await outgoing.GetStream().WriteAsync(nonce, deadline.Token);
            var received = new byte[nonce.Length];
            await incoming.GetStream().ReadExactlyAsync(received, deadline.Token);
            if (!CryptographicOperations.FixedTimeEquals(nonce, received))
                throw new IOException("لم يتطابق اختبار الاتصال المحلي؛ لم يُعتمد العنوان.");
        }
        catch (OperationCanceledException) when (!cancellation.IsCancellationRequested)
        { throw new IOException("انتهت مهلة اختبار ربط الخدمة بالعنوان " + normalized + ". تحقق من اتصال الشبكة وإعدادات المحاكي."); }
        catch (SocketException error)
        {
            var reason = error.SocketErrorCode switch
            {
                SocketError.AddressNotAvailable => "العنوان غير متاح للربط على هذا الجهاز. استخدم IPv4 الجهاز نفسه، وليس عنوان الراوتر أو جهاز آخر.",
                SocketError.AccessDenied => "رفض النظام ربط مقبس بهذا العنوان. راجع صلاحيات النظام أو قيود المحاكي.",
                SocketError.AddressAlreadyInUse => "تعذر حجز منفذ الاختبار؛ لم تُوقف أي خدمة قائمة.",
                _ => "تعذر إتمام اختبار مقبس الشبكة: " + error.SocketErrorCode + "."
            };
            throw new IOException("فشل فحص العنوان " + normalized + ": " + reason, error);
        }
        finally { listener.Stop(); }
    }
}
