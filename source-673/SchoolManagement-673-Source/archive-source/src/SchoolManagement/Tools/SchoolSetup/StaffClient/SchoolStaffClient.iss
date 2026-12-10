#ifndef ClientDir
  #error ClientDir must point at the verified Windows x64 publish directory
#endif
#ifndef ReleaseVersion
  #error ReleaseVersion is required
#endif
[Setup]
AppId={{C04AEC0B-353F-49A6-BF37-A33C3412385D}
AppName=نظام إدارة المدارس - جهاز موظف
AppVersion={#ReleaseVersion}
DefaultDirName={localappdata}\SchoolManagement\StaffClient
DefaultGroupName=نظام إدارة المدارس
DisableProgramGroupPage=yes
DisableDirPage=no
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
MinVersion=10.0.17763
Compression=lzma2/fast
SolidCompression=yes
OutputBaseFilename=SchoolStaffClient-x64
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
UninstallDisplayIcon={app}\Client\SchoolManagement.Mobile.exe

[Languages]
#if FileExists(AddBackslash(CompilerPath) + "Languages\Arabic.isl")
Name: "arabic"; MessagesFile: "compiler:Languages\Arabic.isl"
#endif
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#ClientDir}\*"; DestDir: "{app}\Client"; Excludes: "SchoolData\*,*.pdb"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "staff-install.txt"; DestDir: "{app}"

[Icons]
Name: "{group}\برنامج المدرسة للموظف"; Filename: "{app}\Client\SchoolManagement.Mobile.exe"; WorkingDir: "{app}\Client"
Name: "{userdesktop}\برنامج المدرسة للموظف"; Filename: "{app}\Client\SchoolManagement.Mobile.exe"; WorkingDir: "{app}\Client"

[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Target, Cursor, Parent: String;
  Entry: TFindRec;
begin
  Target := RemoveBackslashUnlessRoot(ExpandConstant('{app}'));
  Cursor := Target;
  repeat
    if FileExists(Cursor + '\payload-manifest.json') or
       FileExists(Cursor + '\artifacts\LocalHost435\selected-school.json') or
       DirExists(Cursor + '\HostAuthorization476') or DirExists(Cursor + '\Provisioning449') then
    begin
      Result := 'اختر مجلدًا مستقلاً لجهاز الموظف. هذا المسار تابع لتثبيت خادم المدرسة.';
      exit;
    end;
    Parent := ExtractFileDir(Cursor);
    if Parent = Cursor then break;
    Cursor := Parent;
  until Cursor = '';
  if (not DirExists(Target)) or FileExists(Target + '\staff-install.txt') then exit;
  if FindFirst(Target + '\*', Entry) then
  try
    repeat
      if (Entry.Name <> '.') and (Entry.Name <> '..') then
      begin
        Result := 'اختر مجلدًا فارغًا أو مجلد تثبيت عميل الموظفين السابق.';
        exit;
      end;
    until not FindNext(Entry);
  finally
    FindClose(Entry);
  end;
end;
