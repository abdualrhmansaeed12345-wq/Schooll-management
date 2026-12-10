using System.Security.Cryptography;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

// Synthetic test access to the production byte decoder and verified blob path.
// No additional production API or alternate summary implementation is needed.
internal static partial class SchoolSqliteWorkspaceStore
{
    internal static LazyTextProof724 FoldTextFixture724(byte[] bytes,int chunk)
    {
        using var text=new LazyTextAccumulator724();
        for(var at=0;at<bytes.Length;at+=chunk)text.Append(bytes.AsSpan(at,Math.Min(chunk,bytes.Length-at)));
        return text.Finish(bytes.LongLength);
    }
    internal static void VerifyTextFixture724(string path,byte[] bytes,Dictionary<string,LazyTextProof724> proofs,Action<long>? progress=null,string? expectedSha=null)
    {
        using var db=Open(path);EnsureSchema(db);using var tx=db.BeginTransaction();
        var sha=expectedSha??Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
        StoreDocument(db,sha,bytes);
        using(var insert=PartsCommand403(db,tx,"INSERT INTO workspace_blobs303(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)",("$sha",sha),("$data",Array.Empty<byte>()),("$bytes",bytes.LongLength)))insert.ExecuteNonQuery();
        VerifyLazyBlob723(db,tx,sha,progress,proofs);
        tx.Commit();
    }
}
