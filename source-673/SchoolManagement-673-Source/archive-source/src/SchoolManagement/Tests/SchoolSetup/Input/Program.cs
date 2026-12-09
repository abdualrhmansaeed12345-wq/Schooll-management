using SchoolSetup;

var passed = 0;
void Check(bool value, string name) { if (!value) throw new Exception(name); Console.WriteLine("PASS " + name); passed++; }
Check(SetupInput.Validate("", false) == null, "Prerequisites accept an absent school code");
Check(SetupInput.Validate("  ", true) != null, "Provisioning rejects an absent school code before UAC");
Check(SetupInput.Validate("SK-ABCDEFGH2345-ABCDEFGH2345", true) != null, "Security code cannot become school identity");
Check(SetupInput.Validate("SCH-ABC123", true) != null, "Invalid school alphabet is not silently rewritten");
Check(SetupInput.Validate("SCH-ABC234\nextra", true) != null, "Multiline copied text is rejected");
var identity = "SCH-ABCDEFGHJKLMNP2345";
Check(SetupInput.Validate(identity, true) == null, "Manager-generated identity is accepted");
Check(SetupInput.Normalize("  sch-abcdefghjklmnp2345  ") == identity, "Trim and case preserve identity");
var original = new SetupInput(identity, "192.168.56.1");
var elevation = original.Elevation(@"C:\Program Files\IntegratedSchool\SchoolSetup.exe", @"C:\Program Files\IntegratedSchool");
Check(elevation.Verb == "runas" && elevation.UseShellExecute, "UAC explicitly requested");
Check(SetupInput.Parse(elevation.ArgumentList.ToArray()) == original, "School code and network survive the UAC restart");
Check(!elevation.ArgumentList.Any(a => a.Contains("Prepare")), "Elevation does not automatically provision a school");
Check(SetupInput.Parse(new SetupInput("", original.LanIPv4).Elevation("SchoolSetup.exe", ".").ArgumentList.ToArray()).LanIPv4 == original.LanIPv4, "Code-free prerequisite elevation preserves network");
Check(SetupInput.Parse([]) == new SetupInput("", ""), "Ordinary launch remains supported");
var selectedFolder = @"D:\School Client\مدرسة الاختبار";
var selectedInput = new SetupInput(identity, "192.168.56.1", "Client", "Existing", selectedFolder);
var selectedElevation = selectedInput.Elevation(@"C:\Delivery\SchoolSetup.exe", @"C:\Delivery");
Check(SetupInput.Parse(selectedElevation.ArgumentList.ToArray()) == selectedInput, "D drive, Arabic and spaces survive UAC with scope and mode");
Check(selectedElevation.ArgumentList.Count(a => a == selectedFolder) == 1, "Selected root is one argument rather than shell text");
Check(selectedElevation.WorkingDirectory == @"C:\Delivery", "UAC working directory remains the existing launcher folder");
Check(SetupInput.Parse(["--install-root", "\"" + selectedFolder + "\""]).InstallRoot == selectedFolder, "Pasted enclosing quotes are normalized once");
Console.WriteLine($"{passed} checks passed");
