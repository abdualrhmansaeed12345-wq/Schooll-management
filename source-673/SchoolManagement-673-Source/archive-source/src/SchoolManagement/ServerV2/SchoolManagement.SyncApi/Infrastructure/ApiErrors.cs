namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed class ApiProblemException : Exception
{
    internal ApiProblemException(int status, string code, string message) : base(message) { Status = status; Code = code; }
    internal int Status { get; }
    internal string Code { get; }
}
