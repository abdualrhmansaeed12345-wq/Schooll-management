using System.Text.Json;

namespace SchoolManagement.SyncApi.Contracts;

public sealed record HealthResponse(bool Ok, string Status, string ApiVersion, string Database, DateTimeOffset ServerTime);

public sealed record ActivationRequest(string SchoolId, string SecurityToken, string? DeviceId, string? ClientVersion);
public sealed record ActivationResponse(bool Ok, string SchoolId, string SchoolName, long ServerRevision, bool SyncEnabled, string ApiVersion);

public sealed record BootstrapRequest(string SchoolId, string SchoolName, string SecurityToken, JsonElement Database, string? DeviceId, string? UserId);

public sealed record SyncOperation(
    Guid OperationId,
    string EntityType,
    string EntityId,
    string OperationType,
    JsonElement Payload,
    string? PayloadHash,
    DateTimeOffset? LocalUpdatedAt);

public sealed record SyncPushRequest(
    string Action,
    string SchoolId,
    string SecurityToken,
    string DeviceId,
    string UserId,
    long BaseRevision,
    IReadOnlyList<SyncOperation> Operations,
    string? ClientVersion,
    string? ClientPlatform);

public sealed record SyncOperationResult(Guid OperationId, string Status, long ServerRevision, string? ErrorCode = null, string? Message = null);
public sealed record SyncPushResponse(bool Ok, string SchoolId, long Revision, IReadOnlyList<SyncOperationResult> Operations, string Message, string? SnapshotHash = null);

public sealed record SyncPullRequest(string SchoolId, string SecurityToken, string DeviceId, long AfterRevision, int? Limit, bool IncludeSnapshot = false);
public sealed record ServerChange(long Revision, Guid OperationId, JsonElement Change, DateTimeOffset CreatedAt);
public sealed record SyncPullResponse(bool Ok, string SchoolId, long FromRevision, long Revision, IReadOnlyList<ServerChange> Changes, JsonElement? Database, bool HasMore, string Message);

public sealed record YearCloseRequest(
    string Action,
    string SchoolId,
    string SecurityToken,
    string DeviceId,
    string UserId,
    Guid OperationId,
    string ClosingBatchId,
    string OldAcademicYearId,
    string NewAcademicYearId,
    long BaseRevision,
    IReadOnlyList<SyncOperation> Operations,
    string? ClientVersion,
    string? ClientPlatform);

public sealed record AccountLoginRequest(string SchoolId, string Username, string Password, string DeviceId, string? ClientVersion, string? ClientPlatform);

// Administrative migration/read endpoints. Passwords travel only over HTTPS;
// the school token alone does not grant access to historical records.
public sealed record StorageMigrationRequest(string SchoolId, string SecurityToken, string Username, string Password, long ExpectedRevision);
public sealed record StorageManifestRequest(string SchoolId, string SecurityToken, string Username, string Password);
public sealed record RecordPageRequest(string SchoolId, string SecurityToken, string Username, string Password,
    string Collection, long? ExpectedRevision = null, long AfterPosition = -1, int Limit = 100,
    string? YearId = null, string? BranchId = null, string? StudentId = null, string? ClassId = null);
