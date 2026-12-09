#!/usr/bin/env python3
"""Validate a directly editable source checkout. Does not reconstruct any ZIP.

Initial baseline SHA check is opt-in (--baseline) because future legitimate source
changes should be reviewed and tested rather than forbidden.
"""
from pathlib import Path
import hashlib, json, sys, xml.etree.ElementTree as ET
sys.path.insert(0, str(Path(__file__).resolve().parent))  # safe, fixed checked-in module directory
from import_verified import (
    REPO, TARGET, MANIFEST, ESSENTIAL, safe_to_import, inspect_file, sha
)

def verify(initial: bool = False):
    root = TARGET
    if not root.is_dir() or not MANIFEST.is_file():
        raise RuntimeError("Editable source checkout/initial import provenance absent")
    proof = json.loads(MANIFEST.read_text(encoding="utf-8-sig"))
    if proof["release"] != 539 or proof["applicationId"] != "com.alhumairi.schoolmanagement":
        raise RuntimeError("Original release provenance or Android application ID changed")
    from importlib.util import spec_from_file_location, module_from_spec
    spec = spec_from_file_location("source533", REPO / "release533/source533.py")
    original = module_from_spec(spec)
    spec.loader.exec_module(original)
    if sha(REPO / original.ARCHIVE) != original.ARCHIVE_SHA256:
        raise RuntimeError("Original 533 owner archive has changed")
    if proof["original533ArchiveSha256"] != original.ARCHIVE_SHA256:
        raise RuntimeError("Imported source provenance does not match archive")
    files = []
    required_pri = "Platforms/Windows/resources.pri"
    required_pri_sha = "0278cf7630696fefd727d1b90df8f000a0634466bfc522719d5c917de0b37a10"
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(root)
        allowed, reason = safe_to_import(rel)
        if not allowed and rel.as_posix() != required_pri:
            raise RuntimeError("Forbidden source file (" + reason + "): " + rel.as_posix())
        digest, count = inspect_file(path, rel)
        if rel.as_posix() == required_pri:
            # Single immutable runtime resource used by Windows SchoolSetup.
            # All other built executables, databases, and credentials stay blocked.
            if digest != required_pri_sha or count != 1385024:
                raise RuntimeError("Windows PRI runtime resource differs from verified owner source")
        files.append({"path": rel.as_posix(), "sha256": digest, "bytes": count})
    if len(files) < 2200:
        raise RuntimeError("Source files unexpectedly missing")
    names = {r["path"] for r in files}
    if not (set(ESSENTIAL)|{required_pri}).issubset(names):
        raise RuntimeError("Critical app/backend/installer source or required PRI resource missing")
    project = ET.parse(root / "SchoolManagement.Mobile.csproj")
    props = [p for p in project.getroot().findall("PropertyGroup") if not p.get("Condition")]
    fields = {k: [e.text for p in props for e in p.findall(k) if not e.get("Condition")]
              for k in ("ApplicationId", "ApplicationVersion", "ApplicationDisplayVersion")}
    if fields["ApplicationId"] != ["com.alhumairi.schoolmanagement"]:
        raise RuntimeError("Original Google Play package ID must not change")
    try:
        version = int(fields["ApplicationVersion"][0])
    except (ValueError, IndexError, TypeError):
        raise RuntimeError("Missing valid Android version")
    if version < 539:
        raise RuntimeError("Direct source was reverted below source539")
    if initial:
        baseline = {r["path"]: (r["sha256"], r["bytes"]) for r in proof["manifest"]}
        current = {r["path"]: (r["sha256"], r["bytes"]) for r in files}
        if current != baseline:
            added = sorted(set(current) - set(baseline))
            removed = sorted(set(baseline) - set(current))
            differing = sorted(n for n in set(baseline)&set(current) if baseline[n] != current[n])
            raise RuntimeError("Initial import differs from verified staging: "
                               f"{len(added)} added, {len(removed)} removed, {len(differing)} modified")
        digest = hashlib.sha256(
            json.dumps(proof["manifest"], sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()
        if digest != proof["importedTreeSha256"]:
            raise RuntimeError("Initial imported tree SHA does not match provenance")
    return {
        "ok": True, "sourceRoot": str(root.relative_to(REPO)),
        "filesScanned": len(files), "version": version,
        "androidId": fields["ApplicationId"][0],
        "initialSnapshotValidated": bool(initial),
        "originalSourceArchiveRetained": True
    }

if __name__ == "__main__":
    print(json.dumps(verify("--baseline" in sys.argv), ensure_ascii=False))
