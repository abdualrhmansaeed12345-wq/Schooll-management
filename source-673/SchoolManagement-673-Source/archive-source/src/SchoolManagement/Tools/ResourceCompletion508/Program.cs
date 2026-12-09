using System.Collections;
using System.Buffers.Binary;
using System.Globalization;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Mono.Cecil;
using Mono.Cecil.Cil;

// A local-only packaging step. It never uploads resource bytes, edits product
// source, changes the resource loader, or supplies a fallback search directory.
// Only the explicitly omitted original UI resources can be added. The emitted
// assembly is reopened and compared before it can become a deliverable.
if (args.Length != 4)
{
    Console.Error.WriteLine("Usage: ResourceCompletion508 input.dll local-manifest.json output.dll report.json");
    return 2;
}
try
{
    var input = Path.GetFullPath(args[0]);
    var manifestPath = Path.GetFullPath(args[1]);
    var output = Path.GetFullPath(args[2]);
    var reportPath = Path.GetFullPath(args[3]);
    Guard(input != output && !File.Exists(output) && !File.Exists(reportPath), "NEW_OUTPUT_PATHS_REQUIRED");
    foreach (var path in new[] { input, manifestPath, output, reportPath }) NoLinks(path);
    Guard(Directory.Exists(Path.GetDirectoryName(output)) && Directory.Exists(Path.GetDirectoryName(reportPath)), "OUTPUT_DIRECTORY_REQUIRED");
    using var manifest = JsonDocument.Parse(File.ReadAllBytes(manifestPath));
    var root = manifest.RootElement;
    Guard(root.GetProperty("format").GetInt32() == 1 && root.GetProperty("assemblyName").GetString() == "SchoolManagement.Mobile", "RESTORE_MANIFEST_INVALID");
    var allowed = new HashSet<string>(StringComparer.Ordinal)
    {
        "SchoolEmbedded/index.html",
        "SchoolEmbedded/layouts/attendance.js", "SchoolEmbedded/layouts/card-blue.js",
        "SchoolEmbedded/layouts/card-navy.js", "SchoolEmbedded/layouts/card-teal.js",
        "SchoolEmbedded/layouts/exams.js", "SchoolEmbedded/layouts/primary.js",
        "SchoolEmbedded/layouts/timetable.js"
    };
    var additions = new List<(string Name, string Source, byte[] Bytes, string Sha256)>();
    var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    foreach (var resource in root.GetProperty("resources").EnumerateArray())
    {
        var name = resource.GetProperty("name").GetString() ?? "";
        Guard(allowed.Contains(name.Replace('\\', '/')) && seen.Add(name.Replace('\\', '/')), "RESOURCE_ALLOWLIST_OR_DUPLICATE");
        var source = resource.GetProperty("source").GetString() ?? "";
        Guard(Path.IsPathFullyQualified(source), "ABSOLUTE_LOCAL_SOURCE_REQUIRED");
        NoLinks(source);
        var bytes = File.ReadAllBytes(source);
        var hash = Hash(bytes);
        Guard(bytes.LongLength == resource.GetProperty("bytes").GetInt64() && hash == resource.GetProperty("sha256").GetString(), "ORIGINAL_RESOURCE_HASH_MISMATCH");
        additions.Add((name, source, bytes, hash));
    }
    Guard(additions.Count is >= 1 and <= 8, "RESTORE_RESOURCE_COUNT_INVALID");
    var beforePe = CheckManagedImage(input);
    using var module = Read(input);
    Guard(module.Assembly.Name.Name == "SchoolManagement.Mobile" && module.Assembly.Modules.Count == 1, "EXPECTED_SINGLE_MODULE_CLIENT_REQUIRED");
    Guard(!module.Assembly.Name.HasPublicKey && !module.Attributes.HasFlag(ModuleAttributes.StrongNameSigned), "SIGNED_ASSEMBLY_NOT_SUPPORTED");
    var beforeShape = Shape(module);
    var beforeResources = Resources(module);
    foreach (var addition in additions)
    {
        Guard(!beforeResources.Keys.Any(name => name.Replace('\\', '/') == addition.Name.Replace('\\', '/')), "RESOURCE_ALREADY_PRESENT");
        module.Resources.Add(new EmbeddedResource(addition.Name, ManifestResourceAttributes.Public, addition.Bytes));
    }
    try
    {
        using (var stream = new FileStream(output, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            module.Write(stream, new WriterParameters { WriteSymbols = false });
        var afterPe = CheckManagedImage(output);
        Guard(beforePe == afterPe, "MANAGED_IMAGE_KIND_CHANGED");
        using var completed = Read(output);
        var afterShape = Shape(completed);
        Guard(beforeShape == afterShape, "COMPILED_CODE_OR_METADATA_CHANGED");
        var afterResources = Resources(completed);
        Guard(afterResources.Count == beforeResources.Count + additions.Count, "RESOURCE_COUNT_MISMATCH");
        foreach (var item in beforeResources)
            Guard(afterResources.TryGetValue(item.Key, out var restored) && restored == item.Value, "EXISTING_RESOURCE_CHANGED");
        foreach (var addition in additions)
        {
            Guard(afterResources.TryGetValue(addition.Name, out var restored) && restored.Hash == addition.Sha256 && restored.Bytes == addition.Bytes.LongLength && restored.Attributes == (int)ManifestResourceAttributes.Public, "RESTORED_RESOURCE_MISMATCH");
            Guard(Hash(File.ReadAllBytes(addition.Source)) == addition.Sha256, "LOCAL_SOURCE_CHANGED_DURING_COMPLETION");
        }
        var report = new
        {
            format = 1, release = 508, ok = true,
            inputAssemblySha256 = Hash(File.ReadAllBytes(input)),
            completedAssemblySha256 = Hash(File.ReadAllBytes(output)),
            assemblyName = completed.Assembly.Name.FullName,
            moduleMvidPreserved = completed.Mvid == module.Mvid,
            compiledCodeAndMetadataSha256 = Hash(Encoding.UTF8.GetBytes(beforeShape)),
            compiledCodeAndMetadataPreserved = true,
            nativeWin32ResourcePayloadsPreserved = true,
            unsupportedNativeCorDirectoriesAbsent = true,
            debugSymbolsReadOrWritten = false,
            preservedEmbeddedResources = beforeResources.Count,
            restoredResources = additions.Select(a => new { name = a.Name, sha256 = a.Sha256, bytes = a.Bytes.LongLength }).ToArray(),
            resourceLoaderChanged = false, sourceFilesChanged = false,
            externalUploadPerformed = false, strongNameSigned = false, readyToRun = false,
            physicalWindowsAppLaunched = false,
            verifiedUtc = DateTimeOffset.UtcNow.ToString("O")
        };
        using var reportStream = new FileStream(reportPath, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        JsonSerializer.Serialize(reportStream, report, new JsonSerializerOptions { WriteIndented = true });
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, restored = additions.Count, preservedResources = beforeResources.Count, compiledCodeAndMetadataPreserved = true, output, reportPath }));
        return 0;
    }
    catch
    {
        if (File.Exists(output)) File.Delete(output); // Only this newly created candidate.
        throw;
    }
}
catch (Exception error)
{
    Console.Error.WriteLine(JsonSerializer.Serialize(new { ok = false, error = error.GetType().Name, message = error.Message }));
    return 1;
}

static void Guard(bool condition, string message)
{
    if (!condition) throw new InvalidDataException(message);
}

static void NoLinks(string path)
{
    for (var item = Path.GetFullPath(path); item is not null; item = Path.GetDirectoryName(item))
        if (File.Exists(item) || Directory.Exists(item))
            Guard((File.GetAttributes(item) & FileAttributes.ReparsePoint) == 0, "LINKED_PATH_REJECTED");
}

static string Hash(byte[] data) => Convert.ToHexStringLower(SHA256.HashData(data));
static ModuleDefinition Read(string file) => ModuleDefinition.ReadModule(file, new ReaderParameters { InMemory = true, ReadSymbols = false, ReadingMode = ReadingMode.Deferred });

static string CheckManagedImage(string file)
{
    using var stream = File.OpenRead(file);
    using var pe = new PEReader(stream);
    Guard(pe.HasMetadata && pe.PEHeaders.CorHeader is not null, "MANAGED_ASSEMBLY_REQUIRED");
    var cor = pe.PEHeaders.CorHeader!;
    bool Empty(DirectoryEntry entry) => entry.Size == 0 && entry.RelativeVirtualAddress == 0;
    Guard(Empty(cor.ManagedNativeHeaderDirectory) && (cor.Flags & CorFlags.ILOnly) != 0 && (cor.Flags & CorFlags.NativeEntryPoint) == 0, "READY_TO_RUN_OR_MIXED_MODE_NOT_SUPPORTED");
    Guard(Empty(cor.CodeManagerTableDirectory) && Empty(cor.VtableFixupsDirectory) && Empty(cor.ExportAddressTableJumpsDirectory), "NATIVE_COR_DIRECTORY_NOT_SUPPORTED");
    Guard((cor.Flags & CorFlags.StrongNameSigned) == 0 && Empty(cor.StrongNameSignatureDirectory), "SIGNED_ASSEMBLY_NOT_SUPPORTED");
    Guard(Empty(pe.PEHeaders.PEHeader!.CertificateTableDirectory), "AUTHENTICODE_SIGNED_ASSEMBLY_NOT_SUPPORTED");
    // The entry point's metadata token may move; Shape compares its resolved
    // method identity. Native entry points were explicitly rejected above.
    return JsonSerializer.Serialize(new { machine = pe.PEHeaders.CoffHeader.Machine, cor.Flags, cor.MajorRuntimeVersion, cor.MinorRuntimeVersion, pe.PEHeaders.PEHeader.Subsystem,
        nativeResources = Win32Resources(pe) });
}

static string Win32Resources(PEReader pe)
{
    var directory = pe.PEHeaders.PEHeader!.ResourceTableDirectory;
    if (directory.Size == 0 && directory.RelativeVirtualAddress == 0) return "absent";
    Guard(directory.Size > 0 && directory.RelativeVirtualAddress > 0 && directory.Size <= 64 * 1024 * 1024, "WIN32_RESOURCE_DIRECTORY_UNSUPPORTED");
    var bytes = pe.GetSectionData(directory.RelativeVirtualAddress).GetContent(0, directory.Size).ToArray();
    var seen = new HashSet<int>();
    var visited = 0;
    void Range(int offset, int size) => Guard(offset >= 0 && size >= 0 && offset <= bytes.Length - size, "WIN32_RESOURCE_RANGE_INVALID");
    uint U32(int offset) { Range(offset, 4); return BinaryPrimitives.ReadUInt32LittleEndian(bytes.AsSpan(offset, 4)); }
    ushort U16(int offset) { Range(offset, 2); return BinaryPrimitives.ReadUInt16LittleEndian(bytes.AsSpan(offset, 2)); }
    object Visit(int offset, int depth)
    {
        Guard(depth <= 16 && ++visited <= 65536 && seen.Add(offset), "WIN32_RESOURCE_TREE_UNSUPPORTED");
        Range(offset, 16);
        var named = U16(offset + 12); var numbered = U16(offset + 14);
        var count = (int)named + numbered;
        Range(offset + 16, checked(count * 8));
        var entries = new List<object>(); var keys = new HashSet<string>(StringComparer.Ordinal);
        for (var index = 0; index < count; index++)
        {
            var item = offset + 16 + index * 8;
            var name = U32(item); var target = U32(item + 4);
            var hasName = (name & 0x80000000) != 0;
            Guard(hasName == index < named, "WIN32_RESOURCE_NAME_ORDER_INVALID");
            string key;
            if (hasName)
            {
                var position = checked((int)(name & 0x7fffffff));
                var length = checked(U16(position) * 2); Range(position + 2, length);
                // Keep exact UTF-16 code units, including unusual names; do not
                // normalize text or conflate invalid sequences via replacement.
                key = "name:" + Convert.ToHexString(bytes.AsSpan(position + 2, length));
            }
            else key = "id:" + name.ToString(CultureInfo.InvariantCulture);
            Guard(keys.Add(key), "WIN32_RESOURCE_DUPLICATE_NAME");
            var targetOffset = checked((int)(target & 0x7fffffff));
            object value;
            if ((target & 0x80000000) != 0) value = Visit(targetOffset, depth + 1);
            else
            {
                Range(targetOffset, 16);
                var rva = U32(targetOffset); var size = U32(targetOffset + 4);
                Guard(rva > 0 && rva <= int.MaxValue && size <= 64 * 1024 * 1024, "WIN32_RESOURCE_DATA_UNSUPPORTED");
                var payload = pe.GetSectionData((int)rva).GetContent(0, (int)size).ToArray();
                // A writer legitimately relocates the directory's pointers and
                // payload RVAs. Fingerprint their targets, not the pointer words.
                value = new { size, codePage = U32(targetOffset + 8), reserved = U32(targetOffset + 12), payloadSha256 = Hash(payload) };
            }
            entries.Add(new { key, value });
        }
        seen.Remove(offset);
        return new { characteristics = U32(offset), timestamp = U32(offset + 4), major = U16(offset + 8), minor = U16(offset + 10), named, numbered, entries };
    }
    return Hash(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(Visit(0, 0))));
}

static Dictionary<string, (long Bytes, string Hash, int Attributes)> Resources(ModuleDefinition module)
{
    var result = new Dictionary<string, (long, string, int)>(StringComparer.Ordinal);
    foreach (var resource in module.Resources)
    {
        Guard(resource is EmbeddedResource, "EXTERNAL_LINKED_RESOURCE_NOT_SUPPORTED");
        var data = ((EmbeddedResource)resource).GetResourceData();
        Guard(result.TryAdd(resource.Name, (data.LongLength, Hash(data), (int)resource.Attributes)), "DUPLICATE_EMBEDDED_RESOURCE");
    }
    return result;
}

// Metadata token numbers and byte offsets can legitimately be reallocated by
// a metadata writer. Resolve operands to their exact member/type identities;
// preserve instruction order, branch targets, locals, exception regions, field
// initializers, attributes and all member signatures instead of comparing those
// incidental numbers. No method is executed while producing this fingerprint.
static string Shape(ModuleDefinition module)
{
    var value = new
    {
        name = module.Name, assembly = module.Assembly.Name.FullName,
        assemblyFlags = (int)module.Assembly.Name.Attributes,
        assemblyHashAlgorithm = (int)module.Assembly.Name.HashAlgorithm,
        assemblyAttributes = Attrs(module.Assembly), assemblySecurity = Security(module.Assembly),
        module.Kind, module.Architecture, module.Attributes, module.RuntimeVersion, module.Mvid,
        moduleAttributes = Attrs(module), entryPoint = Member(module.EntryPoint),
        references = module.AssemblyReferences.Select(r => new { r.FullName, flags = (int)r.Attributes, hash = Hash(r.Hash ?? []) }).ToArray(),
        moduleReferences = module.ModuleReferences.Select(r => r.Name).ToArray(),
        exportedTypes = module.ExportedTypes.Select(t => new { t.FullName, t.Attributes, scope = Scope(t.Scope), t.Identifier, declaring = t.DeclaringType?.FullName }).ToArray(),
        types = module.Types.Select(TypeShape).ToArray()
    };
    return JsonSerializer.Serialize(value);
}

static object[] Attrs(Mono.Cecil.ICustomAttributeProvider provider) => provider.CustomAttributes.Select(a => (object)new { type = TypeId(a.AttributeType), constructor = Member(a.Constructor), blob = Hash(a.GetBlob()) }).ToArray();
static object[] Security(ISecurityDeclarationProvider provider) => provider.SecurityDeclarations.Select(s => (object)new { s.Action, blob = Hash(s.GetBlob()) }).ToArray();
static object? Scope(IMetadataScope? scope) => scope switch
{
    null => null,
    AssemblyNameReference assembly => new { kind = "assembly", assembly.FullName, assembly.Attributes, hash = Hash(assembly.Hash ?? []) },
    ModuleDefinition module => new { kind = "module", module.Name, module.Mvid },
    ModuleReference module => new { kind = "module-reference", module.Name },
    _ => throw new InvalidDataException("METADATA_SCOPE_NOT_SUPPORTED")
};
static object? TypeId(TypeReference? type) => type switch
{
    null => null,
    GenericParameter parameter => new { kind = "generic-parameter", parameter.Type, parameter.Position, parameter.Name,
        owner = parameter.Owner switch
        {
            TypeReference owner => (object)new { kind = "type", owner.FullName, scope = Scope(owner.Scope) },
            MethodReference owner => new { kind = "method", owner.FullName, declaring = owner.DeclaringType?.FullName, scope = Scope(owner.DeclaringType?.Scope) },
            _ => throw new InvalidDataException("GENERIC_PARAMETER_OWNER_NOT_SUPPORTED")
        } },
    GenericInstanceType instance => new { kind = "generic-instance", element = TypeId(instance.ElementType), instance.IsValueType, arguments = instance.GenericArguments.Select(TypeId).ToArray() },
    ArrayType array => new { kind = "array", element = TypeId(array.ElementType), array.Rank, array.IsVector, dimensions = array.Dimensions.Select(d => new { d.LowerBound, d.UpperBound }).ToArray() },
    RequiredModifierType modifier => new { kind = "required-modifier", modifier = TypeId(modifier.ModifierType), element = TypeId(modifier.ElementType) },
    OptionalModifierType modifier => new { kind = "optional-modifier", modifier = TypeId(modifier.ModifierType), element = TypeId(modifier.ElementType) },
    ByReferenceType reference => new { kind = "by-reference", element = TypeId(reference.ElementType) },
    PointerType pointer => new { kind = "pointer", element = TypeId(pointer.ElementType) },
    PinnedType pinned => new { kind = "pinned", element = TypeId(pinned.ElementType) },
    SentinelType sentinel => new { kind = "sentinel", element = TypeId(sentinel.ElementType) },
    FunctionPointerType pointer => new { kind = "function-pointer", pointer.CallingConvention, pointer.HasThis, pointer.ExplicitThis, returns = TypeId(pointer.ReturnType), parameters = pointer.Parameters.Select(p => TypeId(p.ParameterType)).ToArray() },
    TypeSpecification => throw new InvalidDataException("TYPE_SPECIFICATION_NOT_SUPPORTED"),
    _ => new { kind = "named-type", type.Name, type.Namespace, type.IsValueType, type.MetadataType, declaring = TypeId(type.DeclaringType), scope = Scope(type.Scope) }
};
static object? Member(MemberReference? member) => member switch
{
    null => null,
    GenericInstanceMethod instance => new { kind = "generic-method-instance", element = Member(instance.ElementMethod), arguments = instance.GenericArguments.Select(TypeId).ToArray() },
    MethodReference method => new { kind = "method", method.Name, declaring = TypeId(method.DeclaringType), method.CallingConvention, method.HasThis, method.ExplicitThis,
        arity = method.GenericParameters.Count, returns = TypeId(method.ReturnType), parameters = method.Parameters.Select(p => TypeId(p.ParameterType)).ToArray() },
    FieldReference field => new { kind = "field", field.Name, declaring = TypeId(field.DeclaringType), type = TypeId(field.FieldType) },
    TypeReference type => TypeId(type),
    _ => throw new InvalidDataException("MEMBER_REFERENCE_NOT_SUPPORTED")
};
static object? Constant(object? value) => value switch
{
    null => null, float f => new { kind = "float32", bits = BitConverter.SingleToInt32Bits(f) },
    double d => new { kind = "float64", bits = BitConverter.DoubleToInt64Bits(d) },
    _ => new { kind = value.GetType().FullName, value = Convert.ToString(value, CultureInfo.InvariantCulture) }
};
static object? Marshal(MarshalInfo? info)
{
    if (info is null) return null;
    // Cecil's marshal records are finite property bags. All concrete fields are
    // scalar values, strings, GUIDs or a managed type reference.
    return info.GetType().GetProperties().Where(p => p.CanRead && p.GetIndexParameters().Length == 0)
        .OrderBy(p => p.Name, StringComparer.Ordinal)
        .ToDictionary(p => p.Name, p => p.GetValue(info) is TypeReference type ? (object?)TypeId(type) : Constant(p.GetValue(info)));
}
static object[] Generics(IGenericParameterProvider provider) => provider.GenericParameters.Select(p => (object)new
{
    p.Name, p.Position, p.Attributes, attributes = Attrs(p),
    constraints = p.Constraints.Select(c => new { type = TypeId(c.ConstraintType), attributes = Attrs(c) }).ToArray()
}).ToArray();
static object Parameter(ParameterDefinition parameter) => new
{
    parameter.Name, parameter.Index, parameter.Attributes, type = TypeId(parameter.ParameterType),
    parameter.HasConstant, constant = Constant(parameter.Constant),
    attributes = Attrs(parameter), marshal = Marshal(parameter.MarshalInfo)
};
static object TypeShape(TypeDefinition type) => new
{
    type.FullName, type.Attributes, type.PackingSize, type.ClassSize,
    baseType = TypeId(type.BaseType), generics = Generics(type), attributes = Attrs(type), security = Security(type),
    interfaces = type.Interfaces.Select(i => new { type = TypeId(i.InterfaceType), attributes = Attrs(i) }).ToArray(),
    fields = type.Fields.Select(f => new { f.Name, f.Attributes, type = TypeId(f.FieldType), f.Offset, f.HasConstant, constant = Constant(f.Constant), initialValue = Hash(f.InitialValue), marshal = Marshal(f.MarshalInfo), attributes = Attrs(f) }).ToArray(),
    methods = type.Methods.Select(MethodShape).ToArray(),
    properties = type.Properties.Select(p => new { p.Name, p.Attributes, type = TypeId(p.PropertyType), p.HasThis, p.HasConstant, constant = Constant(p.Constant), attributes = Attrs(p), parameters = p.Parameters.Select(Parameter).ToArray(), get = Member(p.GetMethod), set = Member(p.SetMethod), others = p.OtherMethods.Select(Member).ToArray() }).ToArray(),
    events = type.Events.Select(e => new { e.Name, e.Attributes, type = TypeId(e.EventType), attributes = Attrs(e), add = Member(e.AddMethod), remove = Member(e.RemoveMethod), invoke = Member(e.InvokeMethod), others = e.OtherMethods.Select(Member).ToArray() }).ToArray(),
    nested = type.NestedTypes.Select(TypeShape).ToArray()
};
static object MethodShape(MethodDefinition method) => new
{
    method.FullName, method.Attributes, method.ImplAttributes, method.CallingConvention, method.HasThis, method.ExplicitThis,
    generics = Generics(method), attributes = Attrs(method), security = Security(method),
    returns = new { type = TypeId(method.ReturnType), method.MethodReturnType.Attributes, method.MethodReturnType.HasConstant, constant = Constant(method.MethodReturnType.Constant), attributes = Attrs(method.MethodReturnType), marshal = Marshal(method.MethodReturnType.MarshalInfo) },
    parameters = method.Parameters.Select(Parameter).ToArray(), overrides = method.Overrides.Select(Member).ToArray(),
    pInvoke = method.PInvokeInfo is null ? null : new { method.PInvokeInfo.Attributes, method.PInvokeInfo.EntryPoint, module = method.PInvokeInfo.Module.Name },
    body = method.HasBody ? Body(method.Body) : null
};
static object Body(MethodBody body)
{
    var indexes = body.Instructions.Select((instruction, index) => (instruction, index)).ToDictionary(x => x.instruction, x => x.index);
    int Index(Instruction? instruction) => instruction is null ? -1 : indexes[instruction];
    object? Operand(object? value) => value switch
    {
        Instruction instruction => new { target = Index(instruction) },
        Instruction[] instructions => new { targets = instructions.Select(Index).ToArray() },
        VariableDefinition variable => new { variable = variable.Index, type = TypeId(variable.VariableType) },
        ParameterDefinition parameter => new { parameter = parameter.Index, type = TypeId(parameter.ParameterType) },
        TypeReference type => new { type = TypeId(type) },
        MemberReference member => new { member = Member(member) },
        CallSite site => new { site.CallingConvention, site.HasThis, site.ExplicitThis, returns = TypeId(site.ReturnType), parameters = site.Parameters.Select(Parameter).ToArray() },
        _ => Constant(value)
    };
    return new
    {
        body.InitLocals,
        variables = body.Variables.Select(v => new { v.Index, type = TypeId(v.VariableType) }).ToArray(),
        instructions = body.Instructions.Select(i => new { opcode = i.OpCode.Code.ToString(), operand = Operand(i.Operand) }).ToArray(),
        handlers = body.ExceptionHandlers.Select(h => new { h.HandlerType, catchType = TypeId(h.CatchType), tryStart = Index(h.TryStart), tryEnd = Index(h.TryEnd), handlerStart = Index(h.HandlerStart), handlerEnd = Index(h.HandlerEnd), filterStart = Index(h.FilterStart) }).ToArray()
    };
}
