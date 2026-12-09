using System.Reflection;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;
using SchoolManagement.SyncApi.Services;

var checks = new List<string>();
void Check(bool condition, string message) { if (!condition) throw new Exception(message); checks.Add(message); }
JsonObject Student(string id) => new() { ["id"] = id };
JsonObject Mark(string id, string? student) => new() { ["id"] = id, ["studentId"] = student, ["practical"] = 35 };
JsonObject Image(string table, params JsonObject[] grades) => new() { ["students"] = new JsonArray(Student("S1"), Student("S2")), [table] = new JsonArray(grades.Select(g => (JsonNode?)g).ToArray()) };
JsonArray Changes(string table, bool field = false, bool whole = false) => new(new JsonObject { ["path"] = whole ? new JsonArray(table) : field ? new JsonArray(table, new JsonObject { ["id"] = "G1" }, "studentId") : new JsonArray(table, new JsonObject { ["id"] = "G1" }), ["afterExists"] = true });
var guard = typeof(NativeSyncService).GetMethod("ValidateGradeStudentReferences442", BindingFlags.Static | BindingFlags.NonPublic)!;
ApiProblemException? Run(JsonObject before, JsonObject after, JsonArray changes)
{
    var old = before.ToJsonString(); var next = after.ToJsonString(); var original = changes.ToJsonString();
    ApiProblemException? problem = null;
    try { guard.Invoke(null, new object[] { before, after, changes }); }
    catch (TargetInvocationException ex) when (ex.InnerException is ApiProblemException api) { problem = api; }
    if (old != before.ToJsonString() || next != after.ToJsonString() || original != changes.ToJsonString()) throw new Exception("Validation must not mutate any input or operation");
    return problem;
}
bool Rejected(JsonObject before, JsonObject after, JsonArray changes) => Run(before, after, changes) is { Status: 409, Code: "INVALID_STUDENT_REFERENCE" };
foreach (var table in new[] { "grades", "monthlyAssessments" })
{
    var empty = Image(table);
    Check(Rejected(empty, Image(table, Mark("G1", "MISSING")), Changes(table)), table + ": new row with absent student is rejected with 409/INVALID_STUDENT_REFERENCE");
    Check(Rejected(empty, Image(table, Mark("G1", "")), Changes(table)), table + ": new row with empty student is rejected");
    Check(Rejected(empty, Image(table, Mark("G1", null)), Changes(table)), table + ": new row with null student is rejected");
    Check(Run(empty, Image(table, Mark("G1", "S1")), Changes(table)) is null, table + ": new row with permanent student ID is allowed");
    Check(Rejected(Image(table, Mark("G1", "S1")), Image(table, Mark("G1", "MISSING")), Changes(table, field: true)), table + ": nested studentId delta cannot bypass reference validation");
    Check(Run(Image(table, Mark("G1", "S1")), Image(table, Mark("G1", "S2")), Changes(table, field: true)) is null, table + ": nested reference change to a persisted student is allowed");
    Check(Rejected(empty, Image(table, Mark("G1", "MISSING")), Changes(table, whole: true)), table + ": replacing the root array cannot bypass reference validation");
    var historic = Image(table, Mark("OLD", "OLD-MISSING")); var edited = historic.DeepClone().AsObject(); edited[table]![0]!["practical"] = 34;
    Check(Run(historic, edited, Changes(table)) is null, table + ": an existing orphan keeps its unchanged reference during a score edit");
    Check(Run(historic, Image(table), Changes(table)) is null, table + ": deleting an old orphan does not require a new reference");
    var mixedBefore = Image(table, Mark("OLD", "OLD-MISSING")); var mixedAfter = Image(table, Mark("OLD", "OLD-MISSING"), Mark("G1", "S1"));
    Check(Run(mixedBefore, mixedAfter, Changes(table)) is null, table + ": unrelated historical orphan does not block a valid new row");
    var sameBatch = Image(table, Mark("G1", "NEW-PUPIL")); sameBatch["students"]!.AsArray().Add(Student("NEW-PUPIL")); var changes = Changes(table); changes.Add(new JsonObject { ["path"] = new JsonArray("students", new JsonObject { ["id"] = "NEW-PUPIL" }), ["afterExists"] = true });
    Check(Run(empty, sameBatch, changes) is null, table + ": student created in the same after image is accepted by this guard");
    var retired = Image(table, Mark("G1", "S1")); retired["students"]![0]!["active"] = false; retired["students"]![0]!["deletedAt"] = "2020-01-01T00:00:00Z";
    Check(Run(empty, retired, Changes(table)) is null, table + ": existence guard preserves permanent retired pupil identities without introducing an active-only migration");
    Check(Rejected(Image(table, Mark("G1", "OLD-MISSING")), Image(table, Mark("G1", "NEW-MISSING")), Changes(table)), table + ": historical orphan cannot be reassigned to another absent student");
    var removed = Image(table, Mark("G1", "S1")); removed["students"] = new JsonArray();
    Check(Rejected(empty, removed, Changes(table)), table + ": empty student index is not a bypass for a new grade");
    Check(Run(Image(table, Mark("OLD", null)), Image(table, Mark("OLD", null)), Changes(table, whole: true)) is null, table + ": old empty reference is preserved when unchanged");
}
var unrelatedBefore = Image("monthlyAssessments", Mark("OLD", "MISSING")); var unrelatedAfter = unrelatedBefore.DeepClone().AsObject(); unrelatedAfter["settings"] = new JsonObject { ["label"] = "Synthetic" };
Check(Run(unrelatedBefore, unrelatedAfter, new JsonArray(new JsonObject { ["path"] = new JsonArray("settings", "label") })) is null, "unrelated operations do not scan or validate historical grade references");
Check(Run(new JsonObject(), new JsonObject(), new JsonArray()) is null, "an empty unrelated delta needs no student collection");
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new { ok = true, checksPassed = checks.Count, checks, productionReferenceGuard = true, inputsUnchanged = true, sqlOrSchoolDataTouched = false, authorizationAndBusinessGuardsRemainRequired = true, sameBatchTestScope = "reference guard only; HTTP acceptance still requires all existing operation guards" }));
