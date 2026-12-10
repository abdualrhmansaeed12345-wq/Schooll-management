#!/usr/bin/env python3
"""Add only the SHA-pinned PRI Windows runtime resource from verified 539 input.

Although binary, this file is explicitly referenced by SchoolSetup and required
for the installed desktop client. Other generated binaries remain excluded.
"""
from pathlib import Path
import hashlib, json, shutil, sys, subprocess
sys.path.insert(0,str(Path(__file__).resolve().parent))
from import_verified import REPO, STAGING, TARGET, MANIFEST, inspect_file, SECRET_RULES

PRI = "Platforms/Windows/resources.pri"
EXPECTED = "0278cf7630696fefd727d1b90df8f000a0634466bfc522719d5c917de0b37a10"
BYTES = 1385024

def main():
    proof=json.loads(MANIFEST.read_text(encoding="utf-8-sig"))
    if proof["importedFiles"] != 2676 or len(proof["manifest"]) != 2676:
        raise RuntimeError("Source import baseline was not the verified 2676-file snapshot")
    src=STAGING/PRI
    dst=TARGET/PRI
    if dst.exists() or not src.is_file() or src.is_symlink():
        raise RuntimeError("PRI source path invalid or already restored")
    checksum,size=inspect_file(src,Path(PRI))
    if checksum!=EXPECTED or size!=BYTES:
        raise RuntimeError("Verified Windows PRI SHA-256 or length mismatch")
    raw=src.read_bytes()
    for kind,pattern in SECRET_RULES:
        if pattern.search(raw):
            raise RuntimeError("Potential "+kind+" within Windows PRI; aborting")
    project=(STAGING/"SchoolManagement.Mobile.csproj").read_text(encoding="utf-8-sig")
    if 'Exists('+"'Platforms\\\\Windows\\\\resources.pri'"+')' not in project and "resources.pri" not in project:
        raise RuntimeError("Windows project no longer references original PRI")
    dst.parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(src,dst)
    proof["manifest"].append({"path":PRI,"sha256":checksum,"bytes":size})
    proof["manifest"].sort(key=lambda x:x["path"])
    proof["importedFiles"]=len(proof["manifest"])
    proof["importedTreeSha256"]=hashlib.sha256(
        json.dumps(proof["manifest"],sort_keys=True,separators=(",",":")).encode()
    ).hexdigest()
    proof["requiredWindowsRuntimeAsset"]={
        "path":PRI,"sha256":EXPECTED,"bytes":BYTES,
        "purpose":"MSBuild CopyDesktopPriResource + SchoolSetup installation readiness",
        "scope":"one SHA-pinned resource; generated build outputs still excluded"
    }
    MANIFEST.write_text(json.dumps(proof,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    subprocess.run(["git","add","-f","--",str(dst.relative_to(REPO))],cwd=REPO,check=True)
    subprocess.run(["git","add","--",str(MANIFEST.relative_to(REPO))],cwd=REPO,check=True)
    print(json.dumps({"ok":True,"verifiedTrackedFiles":proof["importedFiles"],
                      "windowsResourceSha256":checksum,"otherBuildArtifactsExcluded":True}))
if __name__=="__main__":
    main()
