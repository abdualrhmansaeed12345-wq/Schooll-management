using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;
var checks=0;
JsonObject Fixture()=>JsonNode.Parse("""{"classes":[{"id":"C","yearId":"Y","branchId":"B","gradeLevelId":"G","active":true}],"subjects":[{"id":"S","active":true}],"classSubjects":[{"id":"A","classId":"C","subjectId":"S","yearId":"Y","branchId":"B","weeklyPeriods":2,"active":true}]}""")!.AsObject();
JsonObject Archived(JsonObject before){var after=before.DeepClone().AsObject();after["classes"]![0]!["active"]=false;after["classes"]![0]!["status"]="archived";after["classes"]![0]!["deletedAt"]="2026-10-25T00:00:00Z";return after;}
void Pass(string label,Action run){run();checks++;Console.WriteLine("PASS "+label);}
void Reject(string label,Action run,string code="CLASS_SUBJECT_REFERENCE_INVALID"){try{run();throw new Exception("Accepted: "+label);}catch(ApiProblemException e){if(e.Code!=code)throw;checks++;Console.WriteLine("PASS "+label);}}
var before=Fixture();var archived=Archived(before);
Pass("active definitions unchanged",()=>SnapshotValidator.Validate(before,["classes"]));
Reject("unverified archive remains rejected",()=>SnapshotValidator.Validate(archived,["classes"],before));
Pass("verified audited archive retains exact historical assignment",()=>SnapshotValidator.Validate(archived,["classes"],before,["C"]));
Reject("wrong archive identity",()=>SnapshotValidator.Validate(archived,["classes"],before,["OTHER"]));
Reject("no authoritative before image",()=>SnapshotValidator.Validate(archived,["classes"],null,["C"]));
Pass("later class transaction retains identical archived history",()=>SnapshotValidator.Validate(archived,["classes"],archived));
var edit=archived.DeepClone().AsObject();edit["classSubjects"]![0]!["weeklyPeriods"]=3;
Reject("edited historical assignment",()=>SnapshotValidator.Validate(edit,["classSubjects"],before,["C"]));
Reject("edited persisted historical assignment",()=>SnapshotValidator.Validate(edit,["classSubjects"],archived));
edit=archived.DeepClone().AsObject();edit["classSubjects"]![0]!["id"]="NEW";
Reject("new historical assignment",()=>SnapshotValidator.Validate(edit,["classSubjects"],before,["C"]));
edit=archived.DeepClone().AsObject();edit["classes"]!.AsArray().Clear();
Reject("physical class removal cannot borrow archive proof",()=>SnapshotValidator.Validate(edit,["classes"],before,["C"]));
edit=archived.DeepClone().AsObject();edit["classes"]![0]!["yearId"]="OTHER";
Reject("archived class cannot change year",()=>SnapshotValidator.Validate(edit,["classes"],before,["C"]));
edit=archived.DeepClone().AsObject();edit["classes"]![0]!["branchId"]="OTHER";
Reject("archived class cannot change branch",()=>SnapshotValidator.Validate(edit,["classes"],before,["C"]));
edit=archived.DeepClone().AsObject();edit["subjects"]![0]!["active"]=false;
Reject("archive proof does not permit disabled subject",()=>SnapshotValidator.Validate(edit,["classes"],before,["C"]));
edit=archived.DeepClone().AsObject();edit["classes"]![0]!["name"]="changed";
Reject("later archived definition edit needs its guard",()=>SnapshotValidator.Validate(edit,["classes"],archived));
var invalid=Fixture();invalid["classSubjects"]![0]!["weeklyPeriods"]=0;
Reject("period validation retained on exact archived history",()=>SnapshotValidator.Validate(Archived(invalid),["classes"],invalid,["C"]),"CLASS_SUBJECT_PERIODS_INVALID");
invalid=Fixture();invalid["classSubjects"]![0]!["branchId"]="OTHER";
Reject("branch validation retained on exact archived history",()=>SnapshotValidator.Validate(Archived(invalid),["classes"],invalid,["C"]),"CLASS_SUBJECT_YEAR_BRANCH_MISMATCH");
invalid=Fixture();var second=invalid["classSubjects"]![0]!.DeepClone();second["id"]="A2";invalid["classSubjects"]!.AsArray().Add(second);
Reject("duplicate validation retained on exact archived history",()=>SnapshotValidator.Validate(Archived(invalid),["classes"],invalid,["C"]),"CLASS_SUBJECT_DUPLICATE");
Console.WriteLine($"PASS {checks} structure snapshot checks");
