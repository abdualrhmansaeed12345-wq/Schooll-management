using System.Net.Http;
using System.Net.Sockets;
namespace SchoolManagement.Mobile;
internal static class SchoolFirstConnection459
{
 internal sealed record Candidate(bool Vpn,string Attestation,Uri? Endpoint=null);
 internal sealed record Attested(Candidate Candidate,SchoolRouteAttestation449.VerifiedRoute Proof);
 internal static Task<IReadOnlyList<Attested>> DiscoverAttested449Async(string school,CancellationToken ct)
 { ct.ThrowIfCancellationRequested();return Task.FromResult<IReadOnlyList<Attested>>(Array.Empty<Attested>()); }
 internal static Attested? UniqueAttested449(IReadOnlyList<Attested> values)=>null;
}
internal sealed class SyncTlsDiagnostics { }
internal static class SyncEndpointConnector
{
 internal static ValueTask<Stream> ConnectAsync(SocketsHttpConnectionContext context,CancellationToken ct)
 =>ValueTask.FromException<Stream>(new InvalidOperationException("No real external connection is permitted by this isolated fixture."));
}
