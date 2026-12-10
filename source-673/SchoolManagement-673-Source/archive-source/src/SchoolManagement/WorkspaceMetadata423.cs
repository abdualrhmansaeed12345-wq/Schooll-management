using System;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolManagement.Mobile;

// Validate every JSON token while retaining only the workspace identity fields.
// Startup must not build another DOM containing all marks and sync baselines
// merely to check the school code. This does not change the UI/data size limit.
internal static class WorkspaceMetadata423
{
    internal static JsonDocument Read(ReadOnlySpan<byte> bytes)
    {
        var reader = new Utf8JsonReader(bytes);
        if (!reader.Read() || reader.TokenType != JsonTokenType.StartObject) throw new JsonException("Workspace must be an object.");
        var selected = new JsonObject();
        while (reader.Read() && reader.TokenType != JsonTokenType.EndObject)
        {
            if (reader.TokenType != JsonTokenType.PropertyName) throw new JsonException();
            var settings = reader.ValueTextEquals("settings"); var extension = reader.ValueTextEquals("v12");
            if (!reader.Read()) throw new JsonException();
            if (settings) selected["settings"] = JsonNode.Parse(ref reader);
            else if (extension)
            {
                if (reader.TokenType != JsonTokenType.StartObject) selected["v12"] = JsonNode.Parse(ref reader);
                else
                {
                    var v12 = new JsonObject();
                    while (reader.Read() && reader.TokenType != JsonTokenType.EndObject)
                    {
                        if (reader.TokenType != JsonTokenType.PropertyName) throw new JsonException();
                        var tenant = reader.ValueTextEquals("tenant");
                        if (!reader.Read()) throw new JsonException();
                        if (tenant) v12["tenant"] = JsonNode.Parse(ref reader); else reader.Skip();
                    }
                    if (reader.TokenType != JsonTokenType.EndObject) throw new JsonException();
                    selected["v12"] = v12;
                }
            }
            else reader.Skip();
        }
        if (reader.TokenType != JsonTokenType.EndObject || reader.Read()) throw new JsonException();
        return JsonDocument.Parse(selected.ToJsonString());
    }
}
