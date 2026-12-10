using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolManagement.SyncApi.Services;

// Read-only validation of the exact local-baseline428.js / office447 wire format.
// JsonElement references the original bounded input. Patches are sparse overlays,
// not a second JSON tree; no interpreter, stringify/parse copies or old journal import.
internal static class RecoveryBaseline579
{
    private static readonly HashSet<string> Excluded=new(StringComparer.Ordinal)
        {"_localSync302","_localSyncAck317","_localSyncV2","_localDeviceCommands326"};
    private static readonly Regex OfficeKey=new(@"\A(?:v12\.)?[A-Za-z_][A-Za-z0-9_]*\z",RegexOptions.CultureInvariant|RegexOptions.NonBacktracking);
    private static readonly JsonElement Null=JsonDocument.Parse("null").RootElement.Clone();
    private static InvalidDataException Invalid()=>new("تعذر التحقق من أساس المزامنة المحفوظ.");
    private readonly record struct Value(JsonElement Raw,Dictionary<string,Value>? Edits=null,int? Length=null,bool Synthetic=false,Func<JsonElement,JsonElement>? Resolve=null)
    {
        private Value Child(JsonElement child)=>new(Resolve?.Invoke(child)??child,Resolve:Resolve);
        public JsonValueKind Kind=>Synthetic?JsonValueKind.Object:Raw.ValueKind;
        public bool Present=>Kind!=JsonValueKind.Undefined;
        public bool IsNull=>Kind is JsonValueKind.Undefined or JsonValueKind.Null;
        public int Count=>Kind==JsonValueKind.Array?(Length??Raw.GetArrayLength()):throw Invalid();
        public Value Get(string key)
        {
            if(Edits is not null&&Edits.TryGetValue(key,out var v))return v;
            if(Kind==JsonValueKind.Object&&!Synthetic&&Raw.TryGetProperty(key,out var x))return Child(x);
            return default;
        }
        public Value At(int i)
        {
            if(Kind!=JsonValueKind.Array||i<0||i>=Count)return default;
            if(Edits is not null&&Edits.TryGetValue(i.ToString(CultureInfo.InvariantCulture),out var v))return v;
            return i<Raw.GetArrayLength()?Child(Raw[i]):default;
        }
        public IEnumerable<KeyValuePair<string,Value>> Fields()
        {
            if(Kind!=JsonValueKind.Object)throw Invalid();
            if(!Synthetic)
            {
                var seen=new HashSet<string>(StringComparer.Ordinal);
                foreach(var p in Raw.EnumerateObject())
                {
                    if(!seen.Add(p.Name))throw Invalid(); // ambiguous JSON is not a valid portable baseline
                    var v=Edits is not null&&Edits.TryGetValue(p.Name,out var edit)?edit:Child(p.Value);
                    if(v.Present)yield return new(p.Name,v);
                }
                if(Edits is not null)foreach(var p in Edits)if(!seen.Contains(p.Key)&&p.Value.Present)yield return p;
            }
            else foreach(var p in Edits!)if(p.Value.Present)yield return p;
        }
        public IEnumerable<Value> Items()
        {
            if(Kind!=JsonValueKind.Array)throw Invalid();
            var en=Raw.EnumerateArray();
            for(int i=0;i<Count;i++)
            {
                var original=en.MoveNext()?Child(en.Current):default;
                yield return Edits is not null&&Edits.TryGetValue(i.ToString(CultureInfo.InvariantCulture),out var edit)?edit:original;
            }
        }
        public string Str()=>Kind==JsonValueKind.String?Raw.GetString()!:throw Invalid();
        public int Int(int max)
        {
            if(Kind!=JsonValueKind.Number||!Raw.TryGetDouble(out var d)||!double.IsFinite(d)||d<0||d>max||Math.Truncate(d)!=d)throw Invalid();
            return (int)d;
        }
    }
    private sealed class Budget(CancellationToken ct,long archiveBytes,bool streaming)
    {
        private long visits,chars;
        internal readonly Dictionary<JsonElement,(uint X,uint Y,int Length)> LargeText=new();
        internal bool CacheLargeText => !streaming;

        public void Visit(int depth=0)
        {
            if(depth>256||++visits>16_000_000)throw Invalid();
            if((visits&1023)==0)ct.ThrowIfCancellationRequested();
        }
        public void Text(int length)
        {
            chars+=length;
            if(chars>256L*1024*1024+archiveBytes*4)throw Invalid();
        }
        public void Cancel()=>ct.ThrowIfCancellationRequested();
    }
    private static Value Obj(Dictionary<string,Value> fields)=>new(default,fields,null,true);
    private static Value N(Value v)=>v.IsNull?new(Null):v;
    private static void Require(bool ok){if(!ok)throw Invalid();}
    public static void Verify(JsonElement root,CancellationToken ct,long archiveBytes=0,Func<JsonElement,JsonElement>? resolve=null)
    {
        var b=new Budget(ct,Math.Clamp(archiveBytes,0,8L*1024*1024*1024),resolve is not null);b.Cancel();
        var db=new Value(root,Resolve:resolve);Require(db.Kind==JsonValueKind.Object);
        var journal=db.Get("_localSync302");var p=journal.Get("basePatch428");
        if(p.Present)
        {
            Require(p.Kind==JsonValueKind.Object&&p.Get("version").Int(1)==1&&!journal.Get("baseDatabase").Present&&p.Get("patch").Present);
            var current=Obj(db.Fields().Where(x=>!Excluded.Contains(x.Key)).ToDictionary(x=>x.Key,x=>x.Value,StringComparer.Ordinal));
            Require(Fingerprint(current,b)==p.Get("current").Str());
            var baseline=Apply(current,p.Get("patch"),b);
            Require(baseline.Kind==JsonValueKind.Object&&Fingerprint(baseline,b)==p.Get("base").Str());
        }
        var settings=db.Get("settings");p=settings.Get("officeBaselinePatch447");
        if(!p.Present)return;
        Require(p.Kind==JsonValueKind.Object&&p.Get("version").Int(1)==1&&!settings.Get("officeBaseline").Present&&p.Get("patch").Present);
        var keys=p.Get("keys");Require(keys.Kind==JsonValueKind.Array&&keys.Count<=4096);
        var currentOffice=new Dictionary<string,Value>(StringComparer.Ordinal);
        foreach(var item in keys.Items())
        {
            var key=item.Str();Require(key.Length<=256&&OfficeKey.IsMatch(key)&&!key.Split('.').Any(s=>s is "__proto__" or "constructor" or "prototype"));
            var value=key.StartsWith("v12.",StringComparison.Ordinal)?db.Get("v12").Get(key[4..]):db.Get(key);
            Require(currentOffice.TryAdd(key,value.Kind==JsonValueKind.Array?value:new Value(EmptyArray)));
        }
        var v6=settings.Get("syncV6");var tenant=db.Get("v12").Get("tenant");var hybrid=settings.Get("hybridLink435");
        var scope=Obj(new(StringComparer.Ordinal){
            ["schoolCode"]=N(settings.Get("schoolCode")),["fixedSchoolCode"]=N(settings.Get("fixedSchoolCode")),
            ["v6School"]=N(v6.Get("schoolId")),["tenantSchool"]=N(tenant.Get("schoolId")),["users"]=N(db.Get("users")),["offlineAccount"]=N(settings.Get("offlineAccount")),
            ["endpoints"]=Obj(new(StringComparer.Ordinal){["syncUrl"]=N(settings.Get("syncUrl")),["syncApiUrl"]=N(settings.Get("syncApiUrl")),
                ["v6"]=N(v6.Get("endpoint")),["tenant"]=N(tenant.Get("endpoint")),["hybridSchool"]=N(hybrid.Get("schoolId")),
                ["hybridLocal"]=N(hybrid.Get("localEndpoint")),["hybridPrivate"]=N(hybrid.Get("privateEndpoint")),["hybridCloud"]=N(hybrid.Get("cloudEndpoint"))}),
            ["scoped"]=N(db.Get("v12").Get("scopedBootstrap"))
        });
        Require(Fingerprint(scope,b)==p.Get("scope").Str());
        var office=Obj(currentOffice);
        Require(Fingerprint(office,b)==p.Get("current").Str());
        var restored=Apply(office,p.Get("patch"),b);
        Require(restored.Kind==JsonValueKind.Object&&restored.Fields().Count()==currentOffice.Count&&currentOffice.Keys.All(k=>restored.Get(k).Kind==JsonValueKind.Array)&&Fingerprint(restored,b)==p.Get("base").Str());
    }
    private static readonly JsonElement EmptyArray=JsonDocument.Parse("[]").RootElement.Clone();
    private static Value Apply(Value value,Value p,Budget b,int depth=0)
    {
        b.Visit(depth);
        if(p.Kind==JsonValueKind.Null)return value;
        Require(p.Kind==JsonValueKind.Array&&p.Count>=1);
        var op=p.At(0).Str();
        if(op=="v"){Require(p.Count==2);return p.At(1);}
        Require(p.Count==3);
        var edits=value.Edits is null?new Dictionary<string,Value>(StringComparer.Ordinal):new(value.Edits,StringComparer.Ordinal);
        var seen=new HashSet<string>(StringComparer.Ordinal);
        if(op=="a")
        {
            Require(value.Kind==JsonValueKind.Array);
            var len=p.At(1).Int(10_000_000);var changes=p.At(2);Require(changes.Kind==JsonValueKind.Array);
            // Index original elements once, only if multiple positions need lookup.
            // This avoids repeated linear JsonElement array indexing for large rosters.
            var requested=new Dictionary<int,Value>();
            foreach(var item in changes.Items())
            {
                b.Visit(depth);Require(item.Kind==JsonValueKind.Array&&item.Count==2);
                var key=item.At(0).Str();
                Require(int.TryParse(key,NumberStyles.None,CultureInfo.InvariantCulture,out var i)&&i>=0&&i<len&&i.ToString(CultureInfo.InvariantCulture)==key&&requested.TryAdd(i,item.At(1)));
            }
            int at=0;
            foreach(var original in value.Items())
            {
                if(requested.Remove(at,out var change))edits[at.ToString(CultureInfo.InvariantCulture)]=Apply(original,change,b,depth+1);
                at++;if(requested.Count==0)break;
                if((at&1023)==0)b.Cancel();
            }
            foreach(var item in requested)edits[item.Key.ToString(CultureInfo.InvariantCulture)]=Apply(default,item.Value,b,depth+1);
            return value with{Edits=edits,Length=len};
        }
        Require(op=="o"&&value.Kind==JsonValueKind.Object);
        var fields=p.At(1);var remove=p.At(2);Require(fields.Kind==JsonValueKind.Array&&remove.Kind==JsonValueKind.Array);
        foreach(var item in remove.Items())
        {
            b.Visit(depth);var key=item.Str();Require(seen.Add(key)&&value.Get(key).Present);edits[key]=default;
        }
        foreach(var item in fields.Items())
        {
            b.Visit(depth);Require(item.Kind==JsonValueKind.Array&&item.Count==2);var key=item.At(0).Str();
            Require(seen.Add(key));edits[key]=Apply(value.Get(key),item.At(1),b,depth+1);
        }
        return value with{Edits=edits};
    }
    private static string Fingerprint(Value value,Budget budget)
    {
        uint a=2166136261,b=0x9e3779b9;
        void Mix((uint X,uint Y,int Length) token)
        {
            unchecked
            {
                a=(a^token.X)*16777619;a=(a^(uint)token.Length)*16777619;
                b=(b^token.Y)*2246822519U;b=(b^(uint)token.Length)*2246822519U;
            }
        }
        void Text(string s,JsonElement? origin=null)
        {
            budget.Text(s.Length);
            uint x=2166136261,y=0x9e3779b9;
            unchecked
            {
                for(int i=0;i<s.Length;i++){if((i&65535)==0&&i!=0)budget.Cancel();x=(x^s[i])*16777619;y=(y^s[i])*2246822519U;}
            }
            var token=(x,y,s.Length);
            if(budget.CacheLargeText && origin.HasValue && s.Length>=65536 && budget.LargeText.Count<8192)
                budget.LargeText.TryAdd(origin.Value,token);
            Mix(token);
        }
        void Walk(Value v,int depth)
        {
            budget.Visit(depth);
            switch(v.Kind)
            {
                case JsonValueKind.Null:case JsonValueKind.Undefined:Text("null");break;
                case JsonValueKind.Array:Text("[");foreach(var item in v.Items())Walk(item,depth+1);Text("]");break;
                case JsonValueKind.Object:Text("{");foreach(var item in v.Fields().OrderBy(x=>x.Key,StringComparer.Ordinal)){Text(item.Key);Walk(item.Value,depth+1);}Text("}");break;
                case JsonValueKind.String:
                    Text("string");
                    if(budget.LargeText.TryGetValue(v.Raw,out var token))Mix(token);
                    else Text(v.Str(),v.Raw);
                    break;
                case JsonValueKind.Number:Text("number");Text(JsNumber(v.Raw.GetDouble()));break;
                case JsonValueKind.True:Text("boolean");Text("true");break;
                case JsonValueKind.False:Text("boolean");Text("false");break;
                default:throw Invalid();
            }
        }
        Walk(value,0);return a.ToString("x8",CultureInfo.InvariantCulture)+b.ToString("x8",CultureInfo.InvariantCulture);
    }
    // Both .NET and ECMAScript use the shortest round-tripping binary64 value.
    // Normalize decimal placement, exponent and negative zero to JS String(number).
    internal static string JsNumber(double value)
    {
        if(!double.IsFinite(value))throw Invalid();
        if(value==0)return "0";
        var sign=value<0?"-":"";
        var raw=Math.Abs(value).ToString("R",CultureInfo.InvariantCulture);
        var e=raw.IndexOfAny(['E','e']);var exp=e<0?0:int.Parse(raw[(e+1)..],CultureInfo.InvariantCulture);
        var mantissa=e<0?raw:raw[..e];var dot=mantissa.IndexOf('.');
        var digits=mantissa.Replace(".","",StringComparison.Ordinal);var pos=(dot<0?mantissa.Length:dot)+exp;
        while(digits.Length>1&&digits[0]=='0'){digits=digits[1..];pos--;}
        digits=digits.TrimEnd('0');
        if(pos>0&&pos<=21)return sign+(pos>=digits.Length?digits+new string('0',pos-digits.Length):digits[..pos]+"."+digits[pos..]);
        if(pos<=0&&pos>-6)return sign+"0."+new string('0',-pos)+digits;
        var exponent=pos-1;return sign+digits[0]+(digits.Length>1?"."+digits[1..]:"")+"e"+(exponent>=0?"+":"")+exponent.ToString(CultureInfo.InvariantCulture);
    }
}
