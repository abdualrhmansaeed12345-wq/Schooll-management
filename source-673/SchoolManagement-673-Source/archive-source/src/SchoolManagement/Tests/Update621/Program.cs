using SchoolManagement.SyncApi.Infrastructure;
using System.Security.Cryptography;

var key = RandomNumberGenerator.GetBytes(32);
var id = RecoveryCode621.NewChallengeId();
const string code = "000123";
var issued = DateTimeOffset.UtcNow;
var expected = RecoveryCode621.Digest(key, id, "school-a", "user-a", "password-reset", "mail-v1", "cred-v1", code);
int passed = 0;
void Check(bool ok, string name)
{
    if (!ok) throw new Exception("FAILED: " + name);
    Console.WriteLine("PASS: " + name); passed++;
}
bool Match(string candidate = code, string? challenge = null, string school = "school-a", string user = "user-a",
    string purpose = "password-reset", string emailVersion = "mail-v1", string credentialVersion = "cred-v1",
    DateTimeOffset? now = null, int attempts = 0, bool consumed = false, byte[]? suppliedKey = null)
    => RecoveryCode621.Matches(suppliedKey ?? key, challenge ?? id, school, user, purpose, emailVersion,
        credentialVersion, candidate, expected, issued, now ?? issued.AddSeconds(1), attempts, consumed);

Check(Match(), "valid code including leading zeros");
Check(!Match("000124"), "incorrect code");
Check(!Match("123"), "short code");
Check(!Match("１２３４５６"), "non-ASCII digits");
Check(!Match(challenge: RecoveryCode621.NewChallengeId()), "wrong challenge");
Check(!Match(school: "school-b"), "cross-school");
Check(!Match(user: "user-b"), "cross-account");
Check(!Match(purpose: "admin-recovery"), "cross-purpose");
Check(!Match(emailVersion: "mail-v2"), "changed verified email");
Check(!Match(credentialVersion: "cred-v2"), "changed credentials");
Check(!Match(now: issued.AddMinutes(5)), "expiry boundary");
Check(!Match(now: issued.AddSeconds(-1)), "future issue time");
Check(!Match(attempts: 5), "attempt limit");
Check(!Match(attempts: -1), "invalid attempt count");
Check(!Match(consumed: true), "consumed challenge");
Check(!Match(suppliedKey: RandomNumberGenerator.GetBytes(32)), "wrong server key");
Check(Enumerable.Range(0, 100).Select(_ => RecoveryCode621.NewCode()).All(x => x.Length == 6 && x.All(c => c is >= '0' and <= '9')), "generated code format");
Console.WriteLine($"{passed} checks passed.");
