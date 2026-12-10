using System.Collections;
using System.Reflection;
using System.Runtime.Loader;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;

if(args.Length!=3)throw new Exception("Usage: JournalIndex445 <project-root> <baseline-backend> <candidate-backend>");
var root=Path.GetFullPath(args[0]);var baseline=Path.GetFullPath(args[1]);var candidate=Path.GetFullPath(args[2]);
foreach(var path in new[]{baseline,candidate})if(!path.StartsWith(Path.Combine(root,"artifacts","Build435")+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("Explicit isolated backend artifacts only");
var prior=new Backend445(baseline);var next=new Backend445(candidate);
JsonObject Row(string json)=>JsonNode.Parse(json)!.AsObject();
string Text(JsonNode? row,string key)=>row?[key]?.ToString()??"";
JsonObject Fixture()=>Row("""
{"settings":{"academicYearId":"Y1","closedYearIds":["H1"]},"years":[{"id":"Y1","status":"active"},{"id":"H1","closed":true}],"financialYears":[{"id":"FY1"}],"invoices":[{"id":"I1","yearId":"Y1","number":"INV-1","type":"fee","total":100,"paid":0}],"financialVouchers":[],"payments":[],"v12":{"journalEntries":[{"id":"J1","sourceType":"invoice","sourceId":"DOC1","status":"posted"},{"id":"J2","sourceType":"receipt","sourceId":"DOC2","status":"posted"}],"journalLines":[{"id":"L1","journalId":"J1","accountId":"A","debit":100,"credit":0},{"id":"L2","journalId":"J1","accountId":"B","debit":0,"credit":100},{"id":"L3","journalId":"J2","accountId":"A","debit":50,"credit":0},{"id":"L4","journalId":"J2","accountId":"B","debit":0,"credit":50}]}}
""");
JsonArray Entries(JsonObject db)=>db["v12"]!["journalEntries"]!.AsArray();
JsonArray Lines(JsonObject db)=>db["v12"]!["journalLines"]!.AsArray();
JsonArray Changes(JsonObject db)=>new(new JsonObject{["path"]=new JsonArray("invoices",new JsonObject{["id"]="I1"}),["beforeExists"]=true,["afterExists"]=true,["before"]=db["invoices"]![0]!.DeepClone(),["after"]=db["invoices"]![0]!.DeepClone()});
var count=0;var failures=new List<string>();var outcomes=new JsonArray();
void Check(string name,JsonObject db,string? expected="PARITY",bool lifecycle=false)
{
    var changes=Changes(db);var oldResult=prior.Validate(db,changes,lifecycle);var newResult=next.Validate(db,changes,lifecycle);
    var equal=oldResult==newResult&&(expected=="PARITY"||newResult.Code==expected);
    var original=db.ToJsonString();var map=next.Index(db);
    var lines=Lines(db).OfType<JsonObject>().ToArray();
    var keys=lines.SelectMany(l=>new[]{Text(l,"entryId"),Text(l,"journalId")}).Concat(Entries(db).OfType<JsonObject>().Select(e=>Text(e,"id"))).Append("unmatched-key").Distinct(StringComparer.Ordinal);
    foreach(var key in keys)
    {
        var wanted=lines.Where(l=>Text(l,"entryId")==key||Text(l,"journalId")==key).ToArray();
        var actual=map.Contains(key)?((IEnumerable)map[key]!).Cast<JsonObject>().ToArray():[];
        equal&=wanted.Length==actual.Length&&wanted.Zip(actual).All(p=>ReferenceEquals(p.First,p.Second));
    }
    equal&=original==db.ToJsonString();
    if(!equal)failures.Add(name);else count++;
    outcomes.Add(new JsonObject{["case"]=name,["passed"]=equal,["baselineCode"]=oldResult.Code,["candidateCode"]=newResult.Code,["orderedReferenceMembershipMatchesOldOrPredicate"]=equal});
}
void Case(string name,Action<JsonObject> change,string? expected="PARITY",bool lifecycle=false){var db=Fixture();change(db);Check(name,db,expected,lifecycle);}
Case("valid ordinary journal links",_=>{},null);
Case("entryId only",d=>{foreach(var l in Lines(d).OfType<JsonObject>()){l["entryId"]=l["journalId"]!.DeepClone();l.Remove("journalId");}},null);
Case("same two link keys do not duplicate",d=>{foreach(var l in Lines(d).OfType<JsonObject>())l["entryId"]=l["journalId"]!.DeepClone();},null);
Case("different link keys independently match both journals",d=>{Lines(d)[0]!["entryId"]="J2";Lines(d)[1]!["entryId"]="J2";},null);
Case("global collection order is preserved",d=>{var list=Lines(d);var moved=list[0]!.DeepClone();list.RemoveAt(0);list.Add(moved);},null);
Case("duplicate row IDs are retained",d=>{Lines(d).Add(Lines(d)[0]!.DeepClone());Lines(d).Add(Lines(d)[1]!.DeepClone());},null);
Case("zero matching external rows use embedded lines",d=>{var all=Lines(d);Entries(d)[0]!["lines"]=new JsonArray(all.Take(2).Select(n=>n!.DeepClone()).ToArray());all.RemoveAt(1);all.RemoveAt(0);},null);
Case("one matching row prevents embedded fallback",d=>{Entries(d)[0]!["lines"]=new JsonArray(Lines(d).Take(2).Select(n=>n!.DeepClone()).ToArray());Lines(d).RemoveAt(1);},"JOURNAL_LINES_INVALID");
Case("external rows take precedence over embedded",d=>Entries(d)[0]!["lines"]=new JsonArray(Row("{\"accountId\":\"bad\",\"debit\":999}")),null);
Case("case sensitive key mismatch",d=>{Lines(d)[0]!["journalId"]="j1";Lines(d)[1]!["journalId"]="j1";},"JOURNAL_LINES_INVALID");
Case("missing entry ID uses empty OR bucket",d=>Entries(d)[0]!.AsObject().Remove("id"));
Case("explicit empty ID uses empty OR bucket",d=>Entries(d)[0]!["id"]="");
Case("null ID uses empty OR bucket",d=>Entries(d)[0]!["id"]=null);
Case("missing and null line links",d=>{Lines(d)[0]!.AsObject().Remove("journalId");Lines(d)[1]!["entryId"]=null;Lines(d)[1]!["journalId"]=null;});
Case("numeric and string ID comparison retains Text semantics",d=>{Entries(d)[0]!["id"]=17;Lines(d)[0]!["entryId"]=17;Lines(d)[1]!["journalId"]="17";},null);
Case("both missing line links added to empty bucket only once",d=>{Entries(d)[0]!["id"]="";Lines(d)[0]!.AsObject().Remove("journalId");Lines(d)[1]!.AsObject().Remove("journalId");},null);
Case("non-object global rows remain ignored",d=>{Lines(d).Add(null);Lines(d).Add("ignored");Lines(d).Add(7);},null);
Case("invalid account rejected",d=>Lines(d)[0]!["accountId"]="","JOURNAL_LINES_INVALID");
Case("unbalanced journal rejected",d=>Lines(d)[0]!["debit"]=101,"JOURNAL_UNBALANCED");
Case("negative balanced pair rejected",d=>{Lines(d)[0]!["debit"]=-1;Lines(d)[1]!["credit"]=-1;},"JOURNAL_UNBALANCED");
Case("invalid decimal rejected",d=>Lines(d)[0]!["debit"]="invalid","FINANCIAL_NUMBER_INVALID");
Case("duplicate source remains rejected",d=>{Entries(d)[1]!["sourceType"]="invoice";Entries(d)[1]!["sourceId"]="DOC1";},"DUPLICATE_FINANCIAL_SOURCE");
Case("sourceDocumentId takes precedence",d=>{Entries(d)[1]!["sourceType"]="invoice";Entries(d)[1]!["sourceId"]="DOC1";Entries(d)[1]!["sourceDocumentId"]="distinct";},null);
foreach(var status in new[]{"cancelled","reversed","draft"})Case(status+" entry excluded",d=>{Entries(d)[0]!["status"]=status;Lines(d)[0]!["debit"]=999;},null);
Case("deleted entry excluded",d=>{Entries(d)[0]!["deleted"]=true;Lines(d)[0]!["debit"]=999;},null);
Case("duplicate document number rejected",d=>{var row=d["invoices"]![0]!.DeepClone();row["id"]="I2";d["invoices"]!.AsArray().Add(row);},"DUPLICATE_DOCUMENT_NUMBER");
Case("document numbers remain scoped by year",d=>{var row=d["invoices"]![0]!.DeepClone();row["id"]="I2";row["yearId"]="OTHER";d["invoices"]!.AsArray().Add(row);},null);
Case("closed year still rejected",d=>d["invoices"]![0]!["yearId"]="H1","FINANCIAL_YEAR_CLOSED");
Case("lifecycle exemption does not skip journal balance",d=>{d["invoices"]![0]!["yearId"]="H1";Lines(d)[0]!["debit"]=101;},"JOURNAL_UNBALANCED",true);
Case("decimal balance tolerance retained",d=>Lines(d)[0]!["debit"]=100.004m,null);
Case("decimal outside tolerance rejected",d=>Lines(d)[0]!["debit"]=100.006m,"JOURNAL_UNBALANCED");
var random=new Random(445);string[] ids=["J1","J2","","j1","0","17","unknown"];
for(var test=0;test<150;test++)
{
    var db=Fixture();var ls=Lines(db);ls.Clear();
    for(var i=0;i<random.Next(0,20);i++)
    {
        var row=new JsonObject{["id"]="R"+random.Next(0,5),["accountId"]=random.Next(0,7)==0?"":"A",["debit"]=random.Next(-2,5),["credit"]=random.Next(-2,5)};
        if(random.Next(0,3)>0)row["entryId"]=ids[random.Next(ids.Length)];
        if(random.Next(0,3)>0)row["journalId"]=ids[random.Next(ids.Length)];
        ls.Add(row);
    }
    foreach(var entry in Entries(db).OfType<JsonObject>())if(random.Next(0,4)==0)entry["id"]=ids[random.Next(ids.Length)];
    Check("seed445 random OR/error parity "+test,db);
}
var report=new{passed=count,failed=failures.Count,failures,edgeCases=33,randomCases=150,actualPrivateCompiledMethods=true,baselineSha256=prior.Hash,candidateSha256=next.Hash,checksFullErrorCodeAndMessageParity=true,checksEveryBucketReferenceOrderAndDuplicateMembership=true,noSql=true,noApi=true,noSchoolData=true,results=outcomes};
var json=JsonSerializer.Serialize(report,new JsonSerializerOptions{WriteIndented=true});File.WriteAllText(Path.Combine(root,"artifacts","Sync445","JOURNAL_INDEX_CONFORMANCE.json"),json);Console.WriteLine(JsonSerializer.Serialize(new{passed=count,failed=failures.Count,failures}));if(failures.Count>0)Environment.ExitCode=1;

sealed class Backend445:AssemblyLoadContext
{
    readonly string directory;readonly MethodInfo guard;readonly MethodInfo? index;
    public string Hash{get;}
    public Backend445(string path):base("JournalIndex445-"+Guid.NewGuid(),true){directory=path;var dll=Path.Combine(path,"SchoolManagement.SyncApi.dll");Hash=Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(dll))).ToLowerInvariant();var type=LoadFromAssemblyPath(dll).GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;guard=type.GetMethod("ValidateFinancial",BindingFlags.Static|BindingFlags.NonPublic)!;index=type.GetMethod("JournalLineIndex445",BindingFlags.Static|BindingFlags.NonPublic);}
    protected override Assembly? Load(AssemblyName name){if(name.Name=="netstandard"||name.Name=="System"||name.Name!.StartsWith("System.",StringComparison.Ordinal))return null;var path=Path.Combine(directory,name.Name+".dll");return File.Exists(path)?LoadFromAssemblyPath(path):null;}
    public (string? Code,string? Message) Validate(JsonObject db,JsonArray changes,bool lifecycle){try{guard.Invoke(null,new object[]{db,db,changes,lifecycle,false});return(null,null);}catch(TargetInvocationException e){var x=e.InnerException!;return(x.GetType().GetProperty("Code",BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic)?.GetValue(x)?.ToString()??x.GetType().FullName,x.Message);}}
    public IDictionary Index(JsonObject db)=>(IDictionary)(index??throw new Exception("Candidate private index helper missing")).Invoke(null,new object[]{db})!;
}
