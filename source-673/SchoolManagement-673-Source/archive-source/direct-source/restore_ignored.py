#!/usr/bin/env python3
"""One-time restoration of 16 verified source files suppressed by the legacy
nested .gitignore. Do not modify original .gitignore or initial source hashes.
Use only during bootstrap, never in normal CI or regular feature work.
"""
from pathlib import Path
import json, shutil, subprocess, sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from import_verified import REPO, STAGING, TARGET, MANIFEST, inspect_file, safe_to_import

EXPECTED = {
    "Resources/Raw/Official_Result_Template_v13.xlsx",
    "Resources/Raw/Official_Result_Template_v13_BLANK.xlsx",
    "Resources/Raw/School_Students_Import_Template_v13.xlsx",
    "Resources/Raw/School_Teachers_Employees_Import_Template_v13.xlsx",
    "Resources/Raw/Yemen_Admin_Locations_v12.xlsx",
    "Resources/Raw/certificates/ASSET-SOURCES.md",
    "Resources/Raw/index.html",
    "Resources/Raw/layouts/attendance.js",
    "Resources/Raw/layouts/card-blue.js",
    "Resources/Raw/layouts/card-navy.js",
    "Resources/Raw/layouts/card-teal.js",
    "Resources/Raw/layouts/exams.js",
    "Resources/Raw/layouts/primary.js",
    "Resources/Raw/layouts/timetable.js",
    "Resources/Raw/local-business-rules512.js",
    "Resources/Raw/ui/README.txt",
}

def main():
    provenance=json.loads(MANIFEST.read_text(encoding="utf-8-sig"))
    expected_manifest={r["path"]:r for r in provenance["manifest"]}
    tracked_raw=subprocess.check_output(
        ["git","ls-files","-z","--","src/SchoolManagement"],cwd=REPO)
    tracked={Path(b.decode()).relative_to("src/SchoolManagement").as_posix()
             for b in tracked_raw.split(b"\0") if b}
    missing=set(expected_manifest)-tracked
    if missing != EXPECTED:
        raise RuntimeError("Refusing unexpected missing source file set; expected 16, found "
                           + str(len(missing)))
    for name in sorted(EXPECTED):
        src=STAGING/name
        dst=TARGET/name
        rel=Path(name)
        if dst.exists() or not src.is_file() or src.is_symlink():
            raise RuntimeError("Unsafe original or already-restored file: "+name)
        safe,reason=safe_to_import(rel)
        if not safe:
            raise RuntimeError("Unsafe template/source exclusion: "+name+" "+reason)
        digest,size=inspect_file(src,rel)
        if digest!=expected_manifest[name]["sha256"] or size!=expected_manifest[name]["bytes"]:
            raise RuntimeError("Verified 539 source SHA changed: "+name)
        dst.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,dst)
        subprocess.run(["git","add","-f","--",str(dst.relative_to(REPO))],cwd=REPO,check=True)
    now=subprocess.check_output(["git","ls-files","-z","--","src/SchoolManagement"],cwd=REPO)
    after={Path(b.decode()).relative_to("src/SchoolManagement").as_posix()
           for b in now.split(b"\0") if b}
    if after!=set(expected_manifest):
        raise RuntimeError("Tracked source and verified source manifest still differ")
    print(json.dumps({"ok":True,"restored":len(EXPECTED),"totalTracked":len(after),
                      "originalArchiveUnchanged":True,"sourceHashesUnchanged":True}))
if __name__=="__main__":
    main()
