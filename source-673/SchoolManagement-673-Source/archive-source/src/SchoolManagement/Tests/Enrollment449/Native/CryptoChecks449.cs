using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static class CryptoChecks449
{
    internal static void Run(Action<bool,string> check, HybridProfile435 profile)
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var publicKey = Convert.ToBase64String(key.ExportSubjectPublicKeyInfo());
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        string B64(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+','-').Replace('/','_');
        JsonObject Payload() => new() { ["protocol"]=1,["purpose"]="school-route",["keyId"]="school-routing-449",["schoolId"]=profile.SchoolId,["revision"]=1,["issuedAtUnix"]=now,["expiresAtUnix"]=now+30*86400,["profile"]=JsonSerializer.SerializeToNode(profile) };
        string Sign(string json, string domain="SchoolRoute449\n")
        {
            var payload=Encoding.UTF8.GetBytes(json);
            return "SCHR1."+B64(payload)+"."+B64(key.SignData(Encoding.UTF8.GetBytes(domain).Concat(payload).ToArray(),HashAlgorithmName.SHA256,DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
        }
        void Refuse(string proof,string label,string? school=null)
        {
            try { _=SchoolRouteAttestation449.VerifyWithKey(proof,school??profile.SchoolId,publicKey); }
            catch(InvalidDataException){check(true,label);return;}
            throw new Exception("Expected attestation rejection: "+label);
        }
        var original=Sign(Payload().ToJsonString());
        var verified=SchoolRouteAttestation449.VerifyWithKey(original,profile.SchoolId,publicKey);
        check(verified.ProfileHash==SchoolRouteAttestation449.ProfileHash(JsonSerializer.Serialize(profile)),"P256 proof binds exact canonical profile");
        check(verified.Revision==1 && verified.SchoolId==profile.SchoolId,"attestation returns verified school and revision");
        try { _=SchoolRouteAttestation449.Verify(original,profile.SchoolId);throw new Exception("Synthetic key accepted as publisher"); }
        catch(InvalidDataException){check(true,"production trust rejects a caller-generated signing key");}
        Refuse(original,"different requested school rejected", "SCH-QAOTHERSA");
        Refuse(Sign(Payload().ToJsonString(),"OtherPurpose\n"),"signature domain separation enforced");
        Refuse(original+"=","padded attestation encoding rejected");
        var parts=original.Split('.');
        Refuse(parts[0]+"."+parts[1]+"."+B64(new byte[65]),"non-P1363 signature length rejected");
        Refuse("SCHR1."+new string('A',13000)+".AA","oversized attestation rejected before verification");
        var text=Payload().ToJsonString();
        Refuse(Sign(text[..^1]+",\"revision\":1}"),"duplicate signed root fields rejected");
        var mutations=new (string,Action<JsonObject>)[] {
            ("unknown signed field",p=>p["password"]="forbidden"),
            ("wrong protocol type",p=>p["protocol"]="1"),
            ("wrong protocol",p=>p["protocol"]=2),
            ("wrong purpose",p=>p["purpose"]="license"),
            ("unknown publisher key id",p=>p["keyId"]="other-key"),
            ("zero revision",p=>p["revision"]=0),
            ("unsafe integer revision",p=>p["revision"]=9007199254740992L),
            ("future issued time",p=>{p["issuedAtUnix"]=now+3600;p["expiresAtUnix"]=now+7200;}),
            ("expired proof",p=>{p["issuedAtUnix"]=now-86400;p["expiresAtUnix"]=now-1;}),
            ("excessive lifetime",p=>p["expiresAtUnix"]=now+32*86400),
            ("other profile school",p=>p["profile"]!["schoolId"]="SCH-QAOTHERSA"),
            ("profile secret field",p=>p["profile"]!["secret"]="forbidden"),
            ("null required field",p=>p["profile"]!["cloudEndpoint"]=null),
            ("invalid profile version type",p=>p["profile"]!["version"]="1"),
            ("bad authority",p=>p["profile"]!["authorityId"]="LAN435-wrong"),
            ("uppercase pin",p=>p["profile"]!["certificateSha256"]=new string('A',64)),
            ("untrusted public VPN host",p=>p["profile"]!["privateEndpoint"]="https://8.8.8.8:7443/api/sync"),
            ("plaintext endpoint",p=>p["profile"]!["localEndpoint"]="http://10.1.2.3:7443/api/sync"),
            ("credential-bearing endpoint",p=>p["profile"]!["localEndpoint"]="https://user:pass@10.1.2.3:7443/api/sync"),
            ("query-bearing endpoint",p=>p["profile"]!["localEndpoint"]="https://10.1.2.3:7443/api/sync?key=x"),
            ("public local address",p=>p["profile"]!["localEndpoint"]="https://8.8.8.8:7443/api/sync"),
            ("other-school cloud path",p=>p["profile"]!["cloudEndpoint"]="https://relay.example/hybrid435/SCH-QAOTHERSA/api/sync")
        };
        foreach(var (label,mutation) in mutations){var p=Payload();mutation(p);Refuse(Sign(p.ToJsonString()),label+" rejected");}
        var duplicateProfile=text.Replace("\"profile\":{","\"profile\":{\"version\":1,",StringComparison.Ordinal);
        Refuse(Sign(duplicateProfile),"duplicate signed profile fields rejected");
        using var parsed=JsonDocument.Parse(JsonSerializer.Serialize(profile));
        var canonical=SchoolRouteAttestation449.ParseProfile(parsed.RootElement,profile.SchoolId);
        check(canonical.CanonicalJson.StartsWith("{\"version\":1,\"schoolId\":"),"canonical profile follows shared contract order");
        var without=JsonNode.Parse(canonical.CanonicalJson)!.AsObject();without.Remove("privateEndpoint");
        var absent=SchoolRouteAttestation449.ProfileHash(without.ToJsonString());without["privateEndpoint"]="";
        check(SchoolRouteAttestation449.ProfileHash(without.ToJsonString())==absent,"empty and absent private route canonicalize identically");
        without["privateEndpoint"]=null;
        check(SchoolRouteAttestation449.ProfileHash(without.ToJsonString())==absent,"null optional private route canonicalizes identically");
        var fingerprint=Convert.ToHexString(SHA256.HashData(Convert.FromBase64String(SchoolDirectoryAuthority449.PublicKeySpkiBase64))).ToLowerInvariant();
        check(fingerprint==SchoolDirectoryAuthority449.PublicKeySha256,"compiled publisher public key matches root recorded fingerprint");
    }
}
