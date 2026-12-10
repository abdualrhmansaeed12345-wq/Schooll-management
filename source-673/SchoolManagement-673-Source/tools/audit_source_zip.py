#!/usr/bin/env python3
"""Read-only integrity and project inventory audit of Schoolmanagement563.zip."""
import collections
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import sys
import zipfile

ARCHIVE = Path(sys.argv[1] if len(sys.argv) > 1 else "Schoolmanagement563.zip")
OUT = Path(os.environ.get("AUDIT_OUT", "audit-results"))
OUT.mkdir(parents=True, exist_ok=True)
sha = hashlib.sha256()
with ARCHIVE.open("rb") as fh:
    for chunk in iter(lambda: fh.read(4 * 1024 * 1024), b""):
        sha.update(chunk)
snapshot = {"archive": ARCHIVE.name, "bytes": ARCHIVE.stat().st_size,
            "sha256": sha.hexdigest(), "issues": [], "projects": [],
            "solutions": [], "version_signals": [], "interesting": []}
with zipfile.ZipFile(ARCHIVE) as z:
    entries = z.infolist()
    names = [e.filename for e in entries if not e.is_dir()]
    normalized = [x.replace("\\", "/") for x in names]
    seen = set()
    for name in normalized:
        p = PurePosixPath(name)
        key = str(p).casefold()
        if p.is_absolute() or ".." in p.parts or name.startswith("/") or "\x00" in name or re.match(r"^[A-Za-z]:", name):
            snapshot["issues"].append("unsafe archive member: " + name[:160])
        if key in seen:
            snapshot["issues"].append("duplicate name (case-insensitive): " + name[:160])
        seen.add(key)
    snapshot["file_count"] = len(names)
    snapshot["total_uncompressed_bytes"] = sum(e.file_size for e in entries if not e.is_dir())
    snapshot["file_extensions"] = collections.Counter(Path(n).suffix.lower() or "(none)" for n in normalized).most_common(30)
    snapshot["solutions"] = [n for n in normalized if n.lower().endswith((".sln", ".slnx"))]
    snapshot["projects"] = [n for n in normalized if n.lower().endswith((".csproj", ".fsproj", ".vbproj"))]
    needle = ("schoolsetup", "installer", "setup", "syncapi", "maui", "android", "test", "publish", "schoolmanagement.mobile", ".github/workflows", "dotnet-tools")
    snapshot["interesting"] = [n for n in normalized if any(x in n.lower() for x in needle)][:1500]
    (OUT / "tree.txt").write_text("\n".join(sorted(normalized)), encoding="utf-8")
    version_files = [n for n in normalized if Path(n).suffix.lower() in (".props", ".csproj", ".json", ".xml", ".cs", ".yml", ".yaml", ".md", ".txt") and any(x in n.lower() for x in ("version", "assemblyinfo", "directory.build", "appmanifest", "androidmanifest", "mainactivity", "schoolsetup", "installer", "readme", "global.json"))]
    patterns = [r"13\.10\.\d+", r"\b(?:Release|VersionCode|ApplicationVersion|ApplicationDisplayVersion|FileVersion|AssemblyVersion|InformationalVersion|VersionPrefix)\b[^\r\n]{0,100}", r"\b56[0-9]\b"]
    for name in version_files[:250]:
        zi = z.getinfo(name)
        if zi.file_size > 2_000_000:
            continue
        raw = z.read(zi)
        sample = raw.decode("utf-8-sig", errors="replace")
        found = []
        for pat in patterns:
            found.extend(m.group(0)[:180] for m in list(re.finditer(pat, sample, re.IGNORECASE))[:7])
        if found:
            snapshot["version_signals"].append({"file": name, "signals": list(dict.fromkeys(found))[:18]})
    bad = z.testzip()
    snapshot["zip_integrity"] = "OK" if bad is None else "CRC_BAD:" + bad
    if bad:
        snapshot["issues"].append("Zip CRC error in member: " + bad)
(OUT / "summary.json").write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
print("ARCHIVE", ARCHIVE.name)
print("BYTES", snapshot["bytes"], "SHA256", snapshot["sha256"])
print("ZIP_INTEGRITY", snapshot["zip_integrity"], "FILES", snapshot["file_count"], "UNCOMPRESSED", snapshot["total_uncompressed_bytes"])
print("SOLUTIONS", json.dumps(snapshot["solutions"][:30], ensure_ascii=False))
print("PROJECTS", json.dumps(snapshot["projects"][:50], ensure_ascii=False))
print("INTERESTING", json.dumps(snapshot["interesting"][:90], ensure_ascii=False))
print("VERSION_SIGNALS", json.dumps(snapshot["version_signals"][:70], ensure_ascii=False))
print("ISSUES", json.dumps(snapshot["issues"][:30], ensure_ascii=False))
if snapshot["issues"]:
    raise SystemExit(1)
