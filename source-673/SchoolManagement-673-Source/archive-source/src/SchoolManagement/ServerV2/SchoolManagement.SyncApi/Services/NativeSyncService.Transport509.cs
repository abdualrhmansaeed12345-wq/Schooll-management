using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool DriverRole509(JsonObject user) => Text(user,"role").Trim().ToLowerInvariant() is "driver" or "سائق";
    private static bool TransportActive509(JsonObject row) => Text(row,"active")!="false" && Text(row,"deletedAt")=="" && Text(row,"cancelledAt")=="" &&
        Text(row,"status").ToLowerInvariant() is not ("cancelled" or "canceled" or "deleted" or "rejected" or "void" or "inactive");

    private static void ValidateDriverAccounts509(JsonObject before,JsonObject after,HashSet<string> roots)
    {
        if(!roots.Contains("users"))return;
        var previous=Rows(before,"users").ToDictionary(u=>Text(u,"id"),StringComparer.Ordinal);
        foreach(var user in Rows(after,"users").Where(DriverRole509))
        {
            if(previous.TryGetValue(Text(user,"id"),out var old)&&JsonNode.DeepEquals(old,user))continue;
            var staffId=Text(user,"staffId");var staff=Rows(after,"staff").FirstOrDefault(s=>Text(s,"id")==staffId&&TransportActive509(s));
            if(staffId.Length==0||staff is null)
                throw new ApiProblemException(409,"DRIVER_STAFF_LINK_REQUIRED","حساب السائق يحتاج ارتباطًا صريحًا بسجل فعال من كادر المدرسة.");
            if(Text(user,"branchId").Length>0&&Text(staff,"branchId").Length>0&&Text(user,"branchId")!=Text(staff,"branchId"))
                throw new ApiProblemException(409,"DRIVER_BRANCH_MISMATCH","سجل السائق خارج فرع حسابه.");
            if(Text(user,"dataScope") is not ("" or "assigned")||new[]{"studentId","guardianId","teacherId","employeeId","classId"}.Any(k=>Text(user,k).Length>0))
                throw new ApiProblemException(409,"DRIVER_SCOPE_INVALID","حساب السائق يرتبط بالكادر وبالمسارات المسندة فقط.");
            if(TransportActive509(user)&&Rows(after,"users").Any(other=>Text(other,"id")!=Text(user,"id")&&DriverRole509(other)&&TransportActive509(other)&&Text(other,"staffId")==staffId))
                throw new ApiProblemException(409,"DRIVER_ACCOUNT_DUPLICATE","السائق مرتبط بحساب فعال آخر.");
        }
    }

    // Driver reads never enter the teacher/family projection. The authenticated
    // staff link selects the operating routes before any pupil records are read.
    private static async Task<JsonObject> ReadDriverPortal509Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,CancellationToken ct)
    {
        var store=await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        var data=await store.ReadAsync(path=>path[^1] is "years" or "roleTemplates250",ct);
        data["users"]=new JsonArray(actor.User.DeepClone());data["v12"]??=new JsonObject();
        data["v12"]!["notifications"]=new JsonArray();data["v12"]!["leaveRequests"]=new JsonArray();
        foreach(var key in new[]{"students","staff","teachers","buses","routes","routeStops292","transportTrips292","transportAssignments"})data[key]=new JsonArray();
        var staff=Text(actor.User,"staffId");var year=Text(data["settings"],"academicYearId");var today=SchoolToday362(data);
        data["settings"]??=new JsonObject();data["settings"]!["transportDate509"]=today;
        if(staff.Length==0||year.Length==0)return data;
        data["staff"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["staff"]),"entity_id=@staff",ct,("staff",staff));
        if(!Rows(data,"staff").Any(s=>Text(s,"id")==staff&&TransportActive509(s)))return data;
        data["buses"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["buses"]),"payload->>'driverId'=@staff",ct,("staff",staff));
        var busIds=Rows(data,"buses").Where(TransportActive509).Select(b=>Text(b,"id")).ToArray();
        data["routes"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["routes"]),
            "(year_id='' OR year_id=@year) AND (payload->>'driverId'=@staff OR COALESCE(payload->>'driverId','')='' AND COALESCE(NULLIF(payload->>'busId',''),payload->>'vehicleId','')=ANY(@buses))",ct,("staff",staff),("year",year),("buses",busIds));
        var routeIds=Rows(data,"routes").Where(TransportActive509).Select(r=>Text(r,"id")).ToArray();
        data["transportTrips292"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["transportTrips292"]),
            "(year_id='' OR year_id=@year) AND payload->>'date'=@today AND (payload->>'driverId'=@staff OR payload->>'routeId'=ANY(@routes))",ct,("year",year),("today",today),("staff",staff),("routes",routeIds));
        var trips=Rows(data,"transportTrips292").Where(TransportActive509).ToArray();
        var ownTripRoutes=trips.Where(t=>Text(t,"driverId")==staff).Select(t=>Text(t,"routeId")).Where(id=>id.Length>0).Distinct().ToArray();
        var extraRoutes=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["routes"]),"entity_id=ANY(@routes) AND (year_id='' OR year_id=@year)",ct,("routes",ownTripRoutes),("year",year));
        var knownRoutes=Rows(data,"routes").Select(r=>Text(r,"id")).ToHashSet(StringComparer.Ordinal);
        foreach(var row in extraRoutes.OfType<JsonObject>())if(knownRoutes.Add(Text(row,"id")))data["routes"]!.AsArray().Add(row.DeepClone());
        // A substitute owns only the assigned leg. The default driver keeps
        // an undeclared opposite leg; round-trip riders can belong to both.
        var morningRoutes=new HashSet<string>(StringComparer.Ordinal);var returningRoutes=new HashSet<string>(StringComparer.Ordinal);
        foreach(var route in Rows(data,"routes").Where(TransportActive509))
        {
            var routeId=Text(route,"id");var busId=Text(route,"busId").Length>0?Text(route,"busId"):Text(route,"vehicleId");
            var fallback=Text(route,"driverId")==staff||Text(route,"driverId")==""&&busIds.Contains(busId);
            foreach(var direction in new[]{"morning","return"})
            {
                var declared=trips.Where(t=>Text(t,"routeId")==routeId&&(Text(t,"direction")=="return"?"return":"morning")==direction).ToArray();
                if(declared.Length>0?declared.Any(t=>Text(t,"driverId")==staff):fallback)
                    (direction=="morning"?morningRoutes:returningRoutes).Add(routeId);
            }
        }
        routeIds=morningRoutes.Concat(returningRoutes).Distinct().ToArray();
        var visibleBuses=Rows(data,"routes").Where(r=>routeIds.Contains(Text(r,"id"))).Select(r=>Text(r,"busId").Length>0?Text(r,"busId"):Text(r,"vehicleId"))
            .Concat(trips.Where(t=>Text(t,"driverId")==staff).Select(t=>Text(t,"busId"))).Where(id=>id.Length>0).Distinct().ToArray();
        data["buses"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["buses"]),"entity_id=ANY(@ids)",ct,("ids",visibleBuses));
        data["transportAssignments"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["transportAssignments"]),
            "((payload->>'routeId'=ANY(@morning) AND COALESCE(payload->>'subscriptionType','')<>'return') OR (payload->>'routeId'=ANY(@returning) AND COALESCE(payload->>'subscriptionType','')<>'morning')) AND (year_id='' OR year_id=@year) AND COALESCE(payload->>'active','true')<>'false' AND COALESCE(payload->>'cancelledAt','')='' AND (COALESCE(payload->>'from','')='' OR payload->>'from'<=@today) AND (COALESCE(payload->>'to','')='' OR payload->>'to'>=@today)",ct,("morning",morningRoutes.ToArray()),("returning",returningRoutes.ToArray()),("year",year),("today",today));
        var students=Rows(data,"transportAssignments").Where(TransportActive509).Where(a=>Text(a,"passengerKind")!="staff").Select(a=>Text(a,"studentId")).Where(id=>id.Length>0).Distinct().ToArray();
        data["students"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["students"]),"entity_id=ANY(@ids)",ct,("ids",students));
        data["routeStops292"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["routeStops292"]),"payload->>'routeId'=ANY(@routes)",ct,("routes",routeIds));
        var passengers=Rows(data,"transportAssignments").Where(TransportActive509).Where(a=>Text(a,"passengerKind")=="staff"&&Text(a,"salaryMonth")==today[..7]).Select(a=>Text(a,"staffId")).Append(staff).Where(id=>id.Length>0).Distinct().ToArray();
        data["staff"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["staff"]),"entity_id=ANY(@ids)",ct,("ids",passengers));
        data["teachers"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["teachers"]),"entity_id=ANY(@ids)",ct,("ids",passengers));
        data["v12"]!["leaveRequests"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12","leaveRequests"]),
            "student_id=ANY(@students) AND year_id=@year AND payload->>'status'=ANY(@approved) AND COALESCE(payload->>'approvedBy','')<>'' AND COALESCE(payload->>'decidedAt','')<>'' AND COALESCE(NULLIF(payload->>'from',''),payload->>'date')<=@today AND COALESCE(NULLIF(payload->>'to',''),NULLIF(payload->>'from',''),payload->>'date')>=@today",ct,
            ("students",students),("year",year),("today",today),("approved",new[]{"approved","معتمد","موافق","مقبول"}));
        await ReadDriverFinance525Async(db,tx,actor,store,data,staff,year,ct);
        return data;
    }

    // These rows are private inputs to the shared projector. Only its explicit
    // transport/viewFinance permission can produce the sanitized own statement;
    // no financial collection is returned to a driver account.
    private static async Task ReadDriverFinance525Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,SchoolDocumentStore store,JsonObject data,string staff,string year,CancellationToken ct)
    {
        var identity=Rows(data,"staff").First(s=>Text(s,"id")==staff);
        var staffIds=new[]{staff,Text(identity,"staffId"),Text(identity,"teacherId"),Text(identity,"employeeId")}.Where(id=>id.Length>0).Distinct().ToArray();
        if(store.HasStoredPath361(["staffYears"]))
            data["staffYears"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["staffYears"]),"payload->>'staffId'=ANY(@staff) AND (year_id='' OR year_id=@year)",ct,("staff",staffIds),("year",year));
        else data.Remove("staffYears");
        var hire=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["recurringDues534"]),"payload->>'hireDriver695'=@staff AND payload->>'hireYear695'=@year",ct,("staff",staff),("year",year));
        data["recurringDues534"]=hire;
        var ids=hire.OfType<JsonObject>().Select(r=>Text(r,"id")).ToArray();
        var allocations=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["recurringAllocations534"]),"payload->>'dueId'=ANY(@ids)",ct,("ids",ids));
        data["recurringAllocations534"]=allocations;
        data["recurringPayments534"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["recurringPayments534"]),"entity_id=ANY(@ids)",ct,("ids",allocations.OfType<JsonObject>().Select(r=>Text(r,"paymentId")).Distinct().ToArray()));
        const string own="EXISTS (SELECT 1 FROM unnest(ARRAY[payload->>'staffId',payload->>'teacherId',payload->>'employeeId',payload->>'userStaffId',payload->>'payeeStaffId',payload->>'beneficiaryStaffId',payload->>'recipientStaffId',payload->>'partyStaffId',payload->>'targetStaffId']) x WHERE x=ANY(@staff)) OR payload->>'partyId'=ANY(@staff) AND COALESCE(payload->>'partyType',payload->>'partyKind',payload->>'partyRole','') ~* '(staff|teacher|employee|معلم|موظف)' OR payload->>'userId'=@user OR payload->>'accountUserId'=@user OR payload->>'loginUserId'=@user OR payload->>'teacherUserId'=@user OR payload->>'employeeUserId'=@user";
        foreach(var key in new[]{"financialVouchers","salaryTransactions","salaryPayments","staffPayments","employeePayments","teacherPayments","payroll","payrolls","salaryDeductions","staffDeductions","payrollDeductions","employeeDeductions","expenses","staffAttendance"})
            data[key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key([key]),"("+own+") AND (year_id='' OR year_id=@year)",ct,("staff",staffIds),("user",actor.UserId),("year",year));
    }

    private static async Task ReadStaffTransport509Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject data,string[] staffIds,CancellationToken ct)
    {
        var year=Text(data["settings"],"academicYearId");
        foreach(var key in new[]{"transportRequests292","transportAssignments"})
        {
            var own=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key([key]),"payload->>'passengerKind'='staff' AND payload->>'staffId'=ANY(@staff) AND year_id=@year",ct,("staff",staffIds),("year",year));
            var list=data[key] as JsonArray??new JsonArray();var known=list.OfType<JsonObject>().Select(r=>Text(r,"id")).ToHashSet(StringComparer.Ordinal);
            foreach(var row in own.OfType<JsonObject>())if(known.Add(Text(row,"id")))list.Add(row.DeepClone());data[key]=list;
        }
        data["staffYears"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["staffYears"]),"(payload->>'staffId'=ANY(@staff) OR payload->>'teacherId'=ANY(@staff)) AND (year_id='' OR year_id=@year)",ct,("staff",staffIds),("year",year));
        data["routes"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["routes"]),"year_id='' OR year_id=@year",ct,("year",year));
        var routes=Rows(data,"routes").Select(r=>Text(r,"id")).ToArray();var buses=Rows(data,"routes").Select(r=>Text(r,"busId").Length>0?Text(r,"busId"):Text(r,"vehicleId")).Where(id=>id.Length>0).Distinct().ToArray();
        data["buses"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["buses"]),"entity_id=ANY(@ids)",ct,("ids",buses));
        data["routeStops292"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["routeStops292"]),"payload->>'routeId'=ANY(@routes)",ct,("routes",routes));
    }
}
