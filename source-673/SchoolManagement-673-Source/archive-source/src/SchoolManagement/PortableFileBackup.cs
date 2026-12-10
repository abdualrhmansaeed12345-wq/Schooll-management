using System;
using System.IO;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    internal static async Task<(BackupCodec.StagedEncoded723 File, long Count)> StagePortableBackupAsync(
        string databasePath, string school, string cache, long maximum, Func<string, Task<string>> readProof)
    {
        long count = 0;
        using var snapshot = SnapshotFile720.Create(cache, maximum, output =>
        {
            using var db = OpenBackup403(databasePath);
            using var tx = db.BeginTransaction(deferred: true);
            var root = ReadBackupRoot403(db, tx, school, maximum);
            var budget = new HydrationBudget387(checked(maximum + Math.Min(maximum / 8, 32L * 1024 * 1024)));
            budget.Charge(root.Bytes.LongLength);
            using var bounded = new LimitedOutput720(output, maximum);
            DecodeStorage403(db, root.Bytes, budget, maximum, tx, destination720: bounded);
            tx.Commit();
            count = root.Count;
        });
        using var hydrated = SnapshotFile720.OpenStaging721(cache);
        if (await PortableProofBackup406.WriteHydratedAsync(snapshot.Memory, hydrated, maximum, readProof).ConfigureAwait(false))
        {
            hydrated.Position = 0;
            return (BackupCodec.StageEncoded723(hydrated, hydrated.Length, cache, maximum), count);
        }
        using var input = snapshot.OpenReadStream();
        return (BackupCodec.StageEncoded723(input, input.Length, cache, maximum), count);
    }

}
