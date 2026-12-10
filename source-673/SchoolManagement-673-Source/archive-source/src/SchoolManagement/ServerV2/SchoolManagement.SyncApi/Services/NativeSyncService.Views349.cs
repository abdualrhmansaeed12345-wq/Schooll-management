using System.Text;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // A disposable cache of already authorized projections. A miss returns only
    // the current actor's full projection; no school-wide change stream is used.
    private sealed record View349(string Hash, JsonObject Database, int Bytes, DateTimeOffset At)
    {
        internal long Revision403 { get; init; } = -1;
        internal string ActorHash403 { get; init; } = "";
        internal JsonNode? User403 { get; init; }
        internal DateTimeOffset ValidUntil403 { get; init; }
        internal string SchoolDay403 { get; init; } = "";
    }
    private readonly object _viewLock349 = new();
    private readonly Dictionary<string, View349> _views349 = new(StringComparer.Ordinal);
    private long _viewBytes349;
    private const int ViewLimit349 = 4 * 1024 * 1024;
    private const int ViewBudget349 = 24 * 1024 * 1024;

    private static string ViewKey349(Actor actor, JsonObject request)
    {
        var device = Text(request, "installationId");
        if (device.Length == 0) device = Text(request, "deviceId");
        return actor.SchoolId + "|" + actor.UserId + "|" + Text(request, "action") + "|" + Hashing.Sha256Hex(device);
    }
    private static string ViewActorHash403(Actor actor) =>
        Hashing.Sha256Hex(CanonicalJson(actor.User) + "|" + actor.CredentialVersion375 + "|" + actor.TokenHash);

    private static DateTimeOffset ViewDeadline403(JsonObject source, DateTimeOffset observedAt)
    {
        var deadline = observedAt.AddMinutes(5);
        // notices() hides scheduled notices before their due time. Those notices
        // are absent from the projection, so inspect the authorized input too.
        foreach (var row in NestedRows(source, "notifications").Concat(Rows(source, "announcements")))
            if (DateTimeOffset.TryParse(Text(row, "scheduledAt"), System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out var due) && due > observedAt && due < deadline)
                deadline = due;
        return deadline;
    }

    private View349? UnchangedView403(Actor actor, JsonObject request, string capability = "portalConditional403Version")
    {
        // The caller has already authenticated current credentials and checked
        // the live device binding. This is a read shortcut, never an operation ACK.
        if (request["operations"] is JsonArray { Count: > 0 } || request["changes"] is JsonArray { Count: > 0 } ||
            Number(request, capability) != 1 || Number(request, "scopedDelta349") != 1 ||
            Number(request, "revision", -1) != actor.Revision) return null;
        var key = ViewKey349(actor, request);
        var from = Text(request, "viewHash349");
        var actorHash = ViewActorHash403(actor);
        var now = DateTimeOffset.UtcNow;
        lock (_viewLock349)
        {
            if (!_views349.TryGetValue(key, out var prior) || prior.Revision403 != actor.Revision ||
                now < prior.At || now - prior.At >= TimeSpan.FromMinutes(5) || now >= prior.ValidUntil403 ||
                !Hashing.FixedEqualsText(prior.Hash, from) || !Hashing.FixedEqualsText(prior.ActorHash403, actorHash) ||
                prior.SchoolDay403 != SchoolToday362(prior.Database)) return null;
            // Do not extend the deadline on a poll. Re-projection remains bounded
            // and the same signed offline-attendance lease stays valid meanwhile.
            return prior;
        }
    }

    private (string Hash, string Mode, string From, JsonNode? Database, JsonArray? Changes) ProjectView349(
        Actor actor, JsonObject request, JsonObject projection, JsonNode? projectedUser,
        DateTimeOffset validUntil)
    {
        var hash = Hashing.Sha256Hex(CanonicalJson(projection));
        if (Number(request, "scopedDelta349") != 1)
            return (hash, "full", "", projection, null);
        var key = ViewKey349(actor, request);
        var from = Text(request, "viewHash349");
        var actorHash = ViewActorHash403(actor);
        var bytes = Encoding.UTF8.GetByteCount(projection.ToJsonString()) +
            Encoding.UTF8.GetByteCount(projectedUser?.ToJsonString() ?? "");
        var now = DateTimeOffset.UtcNow;
        lock (_viewLock349)
        {
            foreach (var old in _views349.Where(p => now - p.Value.At > TimeSpan.FromMinutes(5)).Select(p => p.Key).ToArray())
            { _viewBytes349 -= _views349[old].Bytes; _views349.Remove(old); }
            _views349.TryGetValue(key, out var prior);
            var known = prior is not null && Hashing.FixedEqualsText(prior.Hash, from);
            var same = known && Hashing.FixedEqualsText(hash, from);
            JsonArray? changes = known && !same ? Diff(prior!.Database, projection) : null;
            if (prior is not null) { _viewBytes349 -= prior.Bytes; _views349.Remove(key); }
            if (bytes <= ViewLimit349)
            {
                while (_viewBytes349 + bytes > ViewBudget349 && _views349.Count > 0)
                {
                    var oldest = _views349.MinBy(p => p.Value.At);
                    _viewBytes349 -= oldest.Value.Bytes; _views349.Remove(oldest.Key);
                }
                _views349[key] = new(hash, (JsonObject)projection.DeepClone(), bytes, now)
                {
                    Revision403 = actor.Revision, ActorHash403 = actorHash, User403 = projectedUser?.DeepClone(),
                    ValidUntil403 = validUntil, SchoolDay403 = SchoolToday362(projection)
                };
                _viewBytes349 += bytes;
            }
            if (same) return (hash, "unchanged", from, null, null);
            // Permission removal is an ordinary deletion in the newly filtered
            // projection. A larger delta safely falls back to that projection.
            if (changes is not null && Encoding.UTF8.GetByteCount(changes.ToJsonString()) < bytes)
                return (hash, "delta", from, null, changes);
            return (hash, "full", "", projection, null);
        }
    }
}
