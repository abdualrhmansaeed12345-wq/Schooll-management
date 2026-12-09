"""Read the pinned original ZIP inventory; never write a source export."""
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import stat
import struct
import subprocess
import zipfile

REPOSITORY = "abdualrhmansaeed12345-wq/Schooll-management"
BASE_COMMIT = "472ce1521be2abd94cf0e8800d1ea8ff962d3188"
BASE_TREE = "ad37bc186f164f92c9a4b5d545129a1100b42e37"
APP = "source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement"
APP_TREE = "cc326fafc0280081396fd222a6343f42c8aaeed7"
ARCHIVE = "SchoolManagement-734-Complete-Source-Under26MB.zip"
ARCHIVE_BYTES = 25210721
ARCHIVE_SHA256 = "cfbe60e1f4c192f57815bf187020615404d65bcc1f9b747295ce2a2d2ea6847c"
ARCHIVE_BLOB = "2a09541acb8ae43fd7d46b426928566d7b2207c5"

def need(value, message):
    if not value:
        raise ValueError(message)

def git(*args):
    return subprocess.check_output(["git", *args], timeout=60,
        env={**os.environ, "GIT_NO_REPLACE_OBJECTS": "1"})

def main():
    need(os.environ.get("GITHUB_REPOSITORY") == REPOSITORY, "Unexpected repository")
    need(os.environ.get("GITHUB_REPOSITORY_ID") == "1489506690", "Unexpected repository ID")
    need(git("rev-parse", BASE_COMMIT + "^{tree}").decode("ascii").strip() == BASE_TREE, "Wrong source tree")
    need(git("rev-parse", BASE_COMMIT + ":" + APP).decode("ascii").strip() == APP_TREE, "Wrong application tree")
    entries = {}
    for row in git("ls-tree", "-rz", "--full-tree", BASE_COMMIT).split(b"\0"):
        if not row:
            continue
        head, path = row.split(b"\t", 1)
        mode, kind, blob = head.decode("ascii").split()
        need(kind == "blob" and mode in {"100644", "100755"}, "Unexpected Git object")
        entries[path.decode("utf-8")] = {"mode": mode, "blob": blob}
    data = git("cat-file", "blob", entries[ARCHIVE]["blob"])
    need(len(data) == ARCHIVE_BYTES and hashlib.sha256(data).hexdigest() == ARCHIVE_SHA256, "Wrong archive bytes")
    need(entries[ARCHIVE]["blob"] == ARCHIVE_BLOB, "Wrong archive Git blob")
    need(hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest() == ARCHIVE_BLOB, "Archive Git hash mismatch")
    report_dir = Path(os.environ["RUNNER_TEMP"]) / "source735-baseline-inventory"
    report_dir.mkdir()
    rows = []
    import io
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        infos = archive.infolist()
        need(len(infos) == 3621 and len({i.filename for i in infos}) == 3621, "Unexpected original archive membership")
        extras = sorted(set(i.filename for i in infos) - set(entries))
        need(len(extras) == 3, "Expected exactly three original export metadata entries")
        source = [i for i in infos if i.filename not in extras]
        need(len(source) == 3618, "Original source path missing")
        for info in infos:
            mode = info.external_attr >> 16
            need(not info.is_dir() and stat.S_IFMT(mode) in {0, stat.S_IFREG}, "Nonregular archive entry")
            need(not info.flag_bits & 1, "Encrypted original archive entry")
            if info.filename in entries:
                need(mode & 0o777 == int(entries[info.filename]["mode"], 8) & 0o777, "Original mode changed")
            rows.append({"path": info.filename, "mode": oct(mode), "bytes": info.file_size,
                         "compressedBytes": info.compress_size, "method": info.compress_type,
                         "flags": info.flag_bits, "headerOffset": info.header_offset,
                         "crc32": f"{info.CRC:08x}", "extraBytes": len(info.extra),
                         "commentBytes": len(info.comment)})
        previews = {}
        for name in extras:
            info = archive.getinfo(name)
            if info.compress_type in {0, 8, 14}:
                body = archive.read(name)
                previews[name] = {"sha256": hashlib.sha256(body).hexdigest(),
                                 "prefix": body[:2500].decode("utf-8", errors="replace")}
    summary = {"format": 1, "inspectionOnly": True, "sourceArchiveCreated": False,
               "sourceCommit": BASE_COMMIT, "sourceTree": BASE_TREE, "applicationTree": APP_TREE,
               "originalArchiveBytes": len(data), "originalArchiveSha256": ARCHIVE_SHA256,
               "originalSourceFiles": len(source), "allOriginalPathsAndModesPreserved": True,
               "originalMetadataPaths": extras, "currentTrackedFiles": len(entries),
               "sourceFilesAfterDuplicateArchiveOmission": len(entries) - 1,
               "methods": dict(Counter(i.compress_type for i in infos)),
               "flags": dict(Counter(i.flag_bits for i in infos)),
               "metadataPreviews": previews}
    for name, value in [("BASELINE-INSPECTION.json", summary), ("ORIGINAL-ZIP-ENTRIES.json", rows)]:
        (report_dir / name).write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
    print("SOURCE735_BASELINE_INSPECTION=" + json.dumps(summary, separators=(",", ":")))

if __name__ == "__main__":
    main()
