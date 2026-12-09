"""Deterministic, lossless source735 ZIP; inventory is the default.

Reads immutable Git objects, retains every original3618 source path/mode and
every current tracked file except the exact duplicate source ZIP. Reuses the
pinned ZIP's compressed bytes only when the uncompressed hashes still match.
Final publication requires explicit final-commit/public-metadata arguments.
"""
from __future__ import annotations
import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import io
import json
import os
from pathlib import Path
import re
import stat
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile
import zlib

REPOSITORY = "abdualrhmansaeed12345-wq/Schooll-management"
APP = "source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement"
APPLICATION_ID = "com.alhumairi.schoolmanagement"
VERSION_CODE, VERSION_NAME = "735", "13.10.543"
MAX_ZIP_BYTES = 26_000_000
MAX_SOURCE_BYTES = 256 * 1024 * 1024
MAX_FILE_BYTES = 64 * 1024 * 1024
MAX_FILES = 10_000
ORIGINAL_NAME = "SchoolManagement-734-Complete-Source-Under26MB.zip"
ORIGINAL_BYTES = 25_210_721
ORIGINAL_SHA256 = "cfbe60e1f4c192f57815bf187020615404d65bcc1f9b747295ce2a2d2ea6847c"
ORIGINAL_BLOB = "2a09541acb8ae43fd7d46b426928566d7b2207c5"
ORIGINAL_SOURCE_FILES = 3618
ORIGINAL_META = {
    "README-EXPORT-734-AR.txt",
    "SOURCE-EXPORT-FILE-MANIFEST.json",
    "SOURCE-EXPORT-PROVENANCE.json",
}
ORIGINAL_MANIFEST_SHA256 = "dca7b50c1a4b7df21d2837c5490b4bc2ad8922bcfbf6e668771c22bf32f89cb4"
META_NAMES = {
    "README-EXPORT-735-AR.txt",
    "SOURCE-EXPORT-735-FILE-MANIFEST.json",
    "SOURCE-EXPORT-735-PROVENANCE.json",
}
LOCAL = struct.Struct("<IHHHHHIIIHH")
CENTRAL = struct.Struct("<IHHHHHHIIIHHHHHII")
END = struct.Struct("<IHHHHIIH")


def need(value, message):
    if not value:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def git_hash(kind, data):
    return hashlib.sha1(kind.encode("ascii") + b" " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()


def valid_sha(value):
    return isinstance(value, str) and re.fullmatch(r"[a-f0-9]{40}", value) is not None


def safe_path(path):
    need(isinstance(path, str) and path and len(path.encode("utf-8")) <= 65535, "Invalid source path")
    need(not path.startswith("/") and "\\" not in path and ":" not in path
         and not any(ord(c) < 32 or ord(c) == 127 for c in path), "Unsafe source path")
    need(all(part not in {"", ".", ".."} and part.casefold() != ".git" for part in path.split("/")),
         "Unsafe source path component")
    return path


def unique_json(data):
    def pairs(rows):
        result = {}
        for key, value in rows:
            need(key not in result, "Duplicate JSON key")
            result[key] = value
        return result
    return json.loads(data, object_pairs_hook=pairs)


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")


def record(path, mode, data):
    safe_path(path)
    need(mode in {"100644", "100755"} and isinstance(data, bytes), "Unsupported source file")
    return {"path": path, "mode": mode, "bytes": len(data), "sha256": digest(data),
            "gitBlobSha1": git_hash("blob", data), "crc32": zlib.crc32(data), "data": data}


def public_record(item):
    return {key: item[key] for key in ("gitBlobSha1", "bytes", "mode", "sha256")}


def git(repo, *args, data=None):
    result = subprocess.run(["git", "-C", str(repo), *args], input=data,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120,
                            env={**os.environ, "GIT_NO_REPLACE_OBJECTS": "1"})
    need(result.returncode == 0, "Could not read the requested immutable Git objects")
    return result.stdout


def tree_hash(records):
    root = {}
    for path, item in records.items():
        safe_path(path)
        node = root
        parts = path.split("/")
        for part in parts[:-1]:
            node = node.setdefault(part, {})
            need(isinstance(node, dict), "File/directory collision")
        need(parts[-1] not in node, "Duplicate Git path")
        need(item["mode"] in {"100644", "100755"} and valid_sha(item["gitBlobSha1"]), "Invalid Git leaf")
        node[parts[-1]] = (item["mode"], item["gitBlobSha1"])
    def walk(node):
        payload = bytearray()
        ordered = sorted(node, key=lambda name: name.encode("utf-8") + (b"/" if isinstance(node[name], dict) else b"\0"))
        for name in ordered:
            child = node[name]
            mode, sha = ("40000", walk(child)) if isinstance(child, dict) else child
            payload.extend(mode.encode("ascii") + b" " + name.encode("utf-8") + b"\0" + bytes.fromhex(sha))
        return git_hash("tree", bytes(payload))
    return walk(root)


def source_snapshot(repo, commit, expected_tree, expected_application_tree):
    need(all(valid_sha(s) for s in (commit, expected_tree, expected_application_tree)), "Use full explicit Git SHA values")
    need(git(repo, "rev-parse", commit + "^{commit}").decode("ascii").strip() == commit, "Wrong commit")
    need(git(repo, "rev-parse", commit + "^{tree}").decode("ascii").strip() == expected_tree, "Wrong source tree")
    need(git(repo, "rev-parse", commit + ":" + APP).decode("ascii").strip() == expected_application_tree,
         "Wrong application tree")
    leaves, folded, total = {}, set(), 0
    for raw in git(repo, "ls-tree", "-rz", "-l", "--full-tree", commit).split(b"\0"):
        if not raw:
            continue
        head, name = raw.split(b"\t", 1)
        mode, kind, sha, size = head.decode("ascii").split()
        path = safe_path(name.decode("utf-8"))
        need(kind == "blob" and mode in {"100644", "100755"} and valid_sha(sha), "Unsupported Git entry")
        need(path not in leaves and path.casefold() not in folded, "Duplicate or case-colliding source path")
        size = int(size)
        need(0 <= size <= MAX_FILE_BYTES, "Source file exceeds its bound")
        total += size
        leaves[path] = {"mode": mode, "gitBlobSha1": sha, "bytes": size}
        folded.add(path.casefold())
    need(0 < len(leaves) <= MAX_FILES and total <= MAX_SOURCE_BYTES, "Source inventory exceeds its bound")
    need(tree_hash(leaves) == expected_tree, "Reconstructed source tree differs")
    ids = sorted({item["gitBlobSha1"] for item in leaves.values()})
    stream = io.BytesIO(git(repo, "cat-file", "--batch", data=("\n".join(ids) + "\n").encode("ascii")))
    blobs = {}
    for wanted in ids:
        parts = stream.readline().decode("ascii").strip().split()
        need(len(parts) == 3 and parts[0] == wanted and parts[1] == "blob", "Unexpected Git batch object")
        size = int(parts[2])
        need(0 <= size <= MAX_FILE_BYTES, "Git batch object exceeds its bound")
        body = stream.read(size)
        need(len(body) == size and stream.read(1) == b"\n" and git_hash("blob", body) == wanted,
             "Git blob bytes differ from their object ID")
        blobs[wanted] = body
    need(stream.read() == b"", "Unexpected data after Git batch objects")
    records = {}
    for path, item in leaves.items():
        body = blobs[item["gitBlobSha1"]]
        need(len(body) == item["bytes"], "Git file length differs")
        records[path] = record(path, item["mode"], body)
    project = ET.fromstring(records[APP + "/SchoolManagement.Mobile.csproj"]["data"])
    qa_ids = {("'$(SchoolDesktop)' == 'true'", APPLICATION_ID + ".qa326"),
              ("'$(SchoolDesktop)' != 'true'", APPLICATION_ID + ".qa326native")}
    for tag, expected in (("ApplicationId", APPLICATION_ID), ("ApplicationVersion", VERSION_CODE),
                          ("ApplicationDisplayVersion", VERSION_NAME)):
        defaults = []
        for group in project.iter():
            if group.tag.rsplit("}", 1)[-1] != "PropertyGroup":
                continue
            for node in group:
                if node.tag.rsplit("}", 1)[-1] != tag:
                    continue
                value = (node.text or "").strip()
                if not group.get("Condition") and not node.get("Condition"):
                    defaults.append(value)
                elif (tag == "ApplicationId" and group.get("Condition") == "'$(SchoolDesktopQA)' == 'true'"
                      and (node.get("Condition"), value) in qa_ids):
                    pass  # Existing isolated QA identifiers are not the production identity.
                else:
                    need(value == expected, "Unexpected conditional application " + tag)
        need(defaults == [expected], "Unexpected active application " + tag)
    epoch = int(git(repo, "show", "-s", "--format=%ct", commit).decode("ascii").strip())
    return records, epoch


def zip_catalog(raw):
    need(isinstance(raw, bytes) and len(raw) >= END.size, "Missing ZIP bytes")
    end = END.unpack(raw[-END.size:])
    need(end[0] == 0x06054B50 and end[1:3] == (0, 0) and end[3] == end[4]
         and end[7] == 0 and end[5] + end[6] == len(raw) - END.size, "Unsupported ZIP directory")
    result, folded, spans = {}, set(), []
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        infos = archive.infolist()
        need(len(infos) == end[4] and len(infos) <= MAX_FILES, "Wrong ZIP entry count")
        for info in infos:
            name = safe_path(info.filename)
            need(name == info.orig_filename and name not in result and name.casefold() not in folded,
                 "Duplicate or ambiguous ZIP path")
            mode = info.external_attr >> 16
            need(mode in {0o100644, 0o100755} and not info.is_dir(), "Unsupported ZIP mode")
            need(info.compress_type in {8, 14, 98}, "Unsupported ZIP compression")
            wanted_flags = 2048 + (2 if info.compress_type == 14 else 0)
            need(info.flag_bits == wanted_flags, "Unsupported ZIP flags")
            need(0 <= info.file_size <= MAX_FILE_BYTES and 0 <= info.compress_size < MAX_ZIP_BYTES, "Oversized ZIP entry")
            start = info.header_offset
            need(0 <= start <= end[6] - LOCAL.size, "Invalid local ZIP offset")
            header = LOCAL.unpack_from(raw, start)
            signature, version, flags, method, clock, date, crc, compressed, size, name_len, extra_len = header
            need(signature == 0x04034B50 and method == info.compress_type and flags == info.flag_bits
                 and crc == info.CRC and compressed == info.compress_size and size == info.file_size
                 and version == info.extract_version, "Local and central ZIP headers differ")
            name_start = start + LOCAL.size
            need(raw[name_start:name_start + name_len] == name.encode("utf-8"), "Local ZIP filename differs")
            data_start = name_start + name_len + extra_len
            data_end = data_start + compressed
            need(data_end <= end[6], "Compressed entry overlaps ZIP directory")
            result[name] = {"path": name, "mode": f"{mode:o}", "bytes": size, "crc32": crc,
                            "method": method, "flags": flags, "payload": raw[data_start:data_end]}
            folded.add(name.casefold())
            spans.append((start, data_end))
    cursor = 0
    for start, stop in sorted(spans):
        need(start == cursor, "Gapped or overlapping local ZIP entries")
        cursor = stop
    need(cursor == end[6], "Unexpected bytes before ZIP directory")
    return result


def independent_verify(raw, expected):
    import libarchive
    catalog = zip_catalog(raw)
    need(set(catalog) == set(expected), "ZIP membership differs from expected complete inventory")
    for name, item in expected.items():
        actual = catalog[name]
        need(actual["mode"] == item["mode"] and actual["bytes"] == item["bytes"], "ZIP central mode/size differs")
    seen = set()
    with libarchive.memory_reader(raw, format_name="zip", filter_name="none") as archive:
        for entry in archive:
            name = entry.pathname
            need(name in expected and name not in seen, "Independent reader found unexpected or duplicate path")
            item = expected[name]
            need(entry.mode == int(item["mode"], 8) and entry.size == item["bytes"]
                 and not entry.linkpath, "Independent ZIP mode/type/size differs")
            sha = hashlib.sha256()
            blob = hashlib.sha1(b"blob " + str(item["bytes"]).encode("ascii") + b"\0")
            crc, size = 0, 0
            for block in entry.get_blocks():
                size += len(block)
                need(size <= item["bytes"], "Independent ZIP decompression exceeds expected size")
                sha.update(block)
                blob.update(block)
                crc = zlib.crc32(block, crc)
            need(size == item["bytes"] and sha.hexdigest() == item["sha256"]
                 and blob.hexdigest() == item["gitBlobSha1"] and crc == catalog[name]["crc32"],
                 "Independent ZIP content hash differs")
            seen.add(name)
    need(seen == set(expected), "Independent reader omitted a required ZIP entry")
    return {"verifiedFiles": len(seen), "verifiedUncompressedBytes": sum(item["bytes"] for item in expected.values()),
            "allPathsModesSizesSha256GitBlobsVerified": True, "independentReader": "libarchive"}


def original_baseline(records):
    need(ORIGINAL_NAME in records, "Pinned original compression archive is missing")
    original = records[ORIGINAL_NAME]
    need(original["mode"] == "100644" and original["bytes"] == ORIGINAL_BYTES
         and original["sha256"] == ORIGINAL_SHA256 and original["gitBlobSha1"] == ORIGINAL_BLOB,
         "Original compression archive differs from its fixed identity")
    raw = original["data"]
    catalog = zip_catalog(raw)
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        manifest_bytes = archive.read("SOURCE-EXPORT-FILE-MANIFEST.json")
        need(digest(manifest_bytes) == ORIGINAL_MANIFEST_SHA256, "Pinned original source manifest differs")
        manifest = unique_json(manifest_bytes)
        need(isinstance(manifest, dict) and len(manifest) == ORIGINAL_SOURCE_FILES
             and set(catalog) == set(manifest) | ORIGINAL_META, "Original archive membership differs")
        expected = dict(manifest)
        for name in ORIGINAL_META:
            expected[name] = record(name, "100644", archive.read(name))
    for name, old in manifest.items():
        safe_path(name)
        need(set(old) == {"mode", "bytes", "sha256", "gitBlobSha1"} and old["mode"] in {"100644", "100755"}
             and type(old["bytes"]) is int and 0 <= old["bytes"] <= MAX_FILE_BYTES
             and re.fullmatch(r"[a-f0-9]{64}", old["sha256"]) and valid_sha(old["gitBlobSha1"]),
             "Invalid original source record")
        need(name in records, "An original source file is missing: " + name)
        need(records[name]["mode"] == old["mode"], "An original source mode changed: " + name)
    independent_verify(raw, expected)
    for name, item in expected.items():
        catalog[name].update(public_record(item))
    return catalog, manifest


def compress_new(item):
    body = item["data"]
    encoder = zlib.compressobj(9, zlib.DEFLATED, -15)
    candidates = [(8, 2048, encoder.compress(body) + encoder.flush())]
    memory = io.BytesIO()
    with zipfile.ZipFile(memory, "w", compression=zipfile.ZIP_LZMA, allowZip64=False) as package:
        info = zipfile.ZipInfo("entry", (1980, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_LZMA
        package.writestr(info, body)
    raw = memory.getvalue()
    header = LOCAL.unpack_from(raw)
    start = LOCAL.size + header[9] + header[10]
    candidates.append((14, 2050, raw[start:start + header[7]]))
    method, flags, payload = min(candidates, key=lambda value: (len(value[2]), value[0]))
    return {"item": item, "method": method, "flags": flags, "payload": payload, "reused": False}


def pack_sources(records, baseline):
    packed = {}
    for name, item in records.items():
        old = baseline.get(name)
        if old and all(item[key] == old[key] for key in ("mode", "bytes", "sha256", "gitBlobSha1")):
            packed[name] = {"item": item, "method": old["method"], "flags": old["flags"],
                            "payload": old["payload"], "reused": True}
        else:
            packed[name] = compress_new(item)
    return packed


def archive_size(packed):
    need(0 < len(packed) <= min(MAX_FILES, 65535), "Invalid final entry count")
    return END.size + sum(LOCAL.size + CENTRAL.size + 2 * len(name.encode("utf-8")) + len(value["payload"])
                          for name, value in packed.items())


def require_zip_size(size):
    need(type(size) is int and 0 < size < MAX_ZIP_BYTES, "ZIP must be strictly smaller than26,000,000 bytes")


def dos_time(epoch):
    date = datetime.fromtimestamp(epoch, timezone.utc)
    need(1980 <= date.year <= 2107, "Commit time is outside the deterministic ZIP range")
    return (date.hour << 11) | (date.minute << 5) | (date.second // 2), ((date.year - 1980) << 9) | (date.month << 5) | date.day


def write_zip(packed, epoch, output):
    expected_size = archive_size(packed)
    require_zip_size(expected_size)
    clock, date = dos_time(epoch)
    central = []
    for name in sorted(packed, key=lambda value: value.encode("utf-8")):
        value = packed[name]
        item, payload = value["item"], value["payload"]
        safe_path(name)
        need(name == item["path"], "ZIP item path differs")
        encoded = name.encode("utf-8")
        method, flags = value["method"], value["flags"]
        need(method in {8, 14, 98} and flags == 2048 + (2 if method == 14 else 0), "Invalid output ZIP method/flags")
        version = 20 if method == 8 else 63
        offset = output.tell()
        output.write(LOCAL.pack(0x04034B50, version, flags, method, clock, date, item["crc32"],
                                len(payload), item["bytes"], len(encoded), 0))
        output.write(encoded)
        output.write(payload)
        central.append(CENTRAL.pack(0x02014B50, (3 << 8) | 63, version, flags, method, clock, date,
                                    item["crc32"], len(payload), item["bytes"], len(encoded),
                                    0, 0, 0, 0, int(item["mode"], 8) << 16, offset) + encoded)
    directory_start = output.tell()
    for entry in central:
        output.write(entry)
    directory_size = output.tell() - directory_start
    output.write(END.pack(0x06054B50, 0, 0, len(packed), len(packed), directory_size, directory_start, 0))
    need(output.tell() == expected_size, "ZIP size estimate differs from actual writer")
    return expected_size


def validate_final_request(mode, commit, final_commit, public_metadata, records):
    need(mode in {"inventory", "export"}, "Invalid export mode")
    need(len(set(public_metadata)) == len(public_metadata), "Duplicate public metadata path")
    for path in public_metadata:
        safe_path(path)
        need(path in records and records[path]["bytes"] > 0, "Public release metadata is missing")
    if mode == "export":
        need(final_commit == commit and valid_sha(final_commit), "Explicit accepted final release commit is required")
        need(public_metadata, "Committed public release verification metadata is required")


def prepare(repo, commit, tree, application_tree, public_metadata):
    all_records, epoch = source_snapshot(repo, commit, tree, application_tree)
    baseline, original_manifest = original_baseline(all_records)
    records = {name: item for name, item in all_records.items() if name != ORIGINAL_NAME}
    need(not META_NAMES & set(records), "Source path collides with export metadata")
    validate_final_request("inventory", commit, None, public_metadata, records)
    packed = pack_sources(records, baseline)
    manifest = {name: public_record(records[name]) for name in sorted(records)}
    manifest_bytes = json_bytes(manifest)
    archive_name = f"SchoolManagement-735-Latest-Source-{commit[:8]}-Under26MB.zip"
    provenance = {
        "format": 1, "kind": "direct-lossless-source-export", "exporterRevision": "735-reconstructed-1",
        "repository": REPOSITORY, "sourceCommit": commit, "sourceTree": tree, "applicationTree": application_tree,
        "applicationId": APPLICATION_ID, "versionCode": int(VERSION_CODE), "versionName": VERSION_NAME,
        "archiveFilename": archive_name, "targetMaxBytesExclusive": MAX_ZIP_BYTES,
        "sourceFilesDirectlyInsideZip": True, "nestedSourceArchive": False, "requiresArchiveJoin": False,
        "includedSourceFiles": len(records), "includedSourceBytes": sum(item["bytes"] for item in records.values()),
        "allCurrentTrackedSourceBytesAndModesPreserved": True,
        "originalSourceFiles": ORIGINAL_SOURCE_FILES, "allOriginalSourcePathsAndModesPreserved": True,
        "originalSourceBytesMayContainReviewed735Changes": True,
        "originalCompressionArchive": {"path": ORIGINAL_NAME, "bytes": ORIGINAL_BYTES,
                                       "sha256": ORIGINAL_SHA256, "gitBlobSha1": ORIGINAL_BLOB},
        "exclusions": [{"path": ORIGINAL_NAME, "bytes": ORIGINAL_BYTES, "mode": "100644",
                        "gitBlobSha1": ORIGINAL_BLOB, "sha256": ORIGINAL_SHA256,
                        "reason": "Exact duplicate whole-source compression archive; every editable source file is included."}],
        "sourceFileManifest": "SOURCE-EXPORT-735-FILE-MANIFEST.json", "sourceFileManifestSha256": digest(manifest_bytes),
        "compression": "ZIP methods98/14/8; original compressed entries reused only after full byte verification",
        "compressionPayloadsReused": sum(value["reused"] for value in packed.values()),
        "recompressedSourceFiles": sum(not value["reused"] for value in packed.values()),
        "publicReleaseMetadata": {path: public_record(records[path]) for path in sorted(public_metadata)},
        "sourcePackageOnly": True, "binaryAcceptanceVerifiedByExporter": False,
        "originalArchiveOnlyMetadataSupersededByVersionedMetadata": sorted(ORIGINAL_META),
    }
    guide = (
        "سورس نظام إدارة المدارس735 /13.10.543\n\n"
        f"المستودع: https://github.com/{REPOSITORY}\n"
        f"المصدر المحدد: {commit}\nملف المصدر: {archive_name}\n\n"
        f"تضم الحزمة جميع ملفات المصدر الحالية وعددها{len(records)}، مع حفظ مسارات وصلاحيات جميع ملفات المشروع الأصلية الـ3618. "
        "تتضمن الملفات تغييرات الإصدار735 كما هي في المصدر المحدد. لم يُختصر أي ملف ضروري لتقليل الحجم.\n"
        "الاستثناء الوحيد من الملفات الحالية هو ملفZIP الأصلي الكامل المكرر؛ لا تحتاجه هذه الحزمة لفكها أو لبناء المشروع. "
        "يحتوي ملفPROVENANCE تفاصيل الاستثناء وبصمته، ويحتوي ملفMANIFEST بصمات جميع ملفات المصدر.\n\n"
        "هذه حزمةZIP حقيقية واحدة، وليستXZ أوTAR، ولا تحتاج برنامج دمج أو أجزاء أخرى. "
        "استخدم7-Zip لفكها إلى مجلد جديد لأنها تضم ضغطPPMd وLZMA وDEFLATE داخلZIP. "
        "قد لا تدعم بعض أدوات فك الضغط القديمة هذه الطرق. https://www.7-zip.org/\n\n"
        "لرفع السورس مفكوكاً إلىGitHub، ارفع محتويات المجلد إلى جذر المستودع، مع إبقاء.github وsource-673 في الجذر. "
        "فعّل إظهار الملفات المخفية حتى لا يسقط مجلد.github. لا تغيّر هوية التطبيق أو مفاتيح التوقيع أو حواجز التحقق.\n\n"
        "هذه حزمة المصدر. ملفات تثبيتAndroid وتحديث المتجر وWindows والمزامنة تُسلَّم منفصلة بعد اختبارات الإصدار. "
        "التحقق من هذه الحزمة يثبت سلامة المصدر واكتماله، ولا يدّعي وحده نجاح اختبارات الملفات التنفيذية.\n"
    ).encode("utf-8")
    metadata = {
        "SOURCE-EXPORT-735-FILE-MANIFEST.json": record("SOURCE-EXPORT-735-FILE-MANIFEST.json", "100644", manifest_bytes),
        "SOURCE-EXPORT-735-PROVENANCE.json": record("SOURCE-EXPORT-735-PROVENANCE.json", "100644", json_bytes(provenance)),
        "README-EXPORT-735-AR.txt": record("README-EXPORT-735-AR.txt", "100644", guide),
    }
    for name, item in metadata.items():
        packed[name] = compress_new(item)
    expected = {**records, **metadata}
    need(tree_hash(all_records) == tree, "Final source tree changed during preparation")
    summary = {"format": 1, "sourceCommit": commit, "sourceTree": tree, "applicationTree": application_tree,
               "versionCode": int(VERSION_CODE), "versionName": VERSION_NAME,
               "sourceArchiveCreated": False, "sourceFiles": len(records), "archiveEntries": len(packed),
               "originalSourceFilesPreserved": len(original_manifest), "originalPathsAndModesPreserved": True,
               "allCurrentSourcePathsModesSizesSha256GitBlobsVerified": True,
               "excludedDuplicateArchive": provenance["exclusions"][0], "reusedCompressedEntries": provenance["compressionPayloadsReused"],
               "recompressedSourceEntries": provenance["recompressedSourceFiles"],
               "compressionMethods": dict(Counter(value["method"] for value in packed.values())),
               "estimatedZipBytes": archive_size(packed), "strictMaxZipBytesExclusive": MAX_ZIP_BYTES,
               "bytesBelowLimit": MAX_ZIP_BYTES - archive_size(packed),
               "pythonVersion": sys.version.split()[0], "zlibVersion": zlib.ZLIB_RUNTIME_VERSION}
    return all_records, expected, packed, epoch, archive_name, summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, required=True)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--expected-tree", required=True)
    parser.add_argument("--expected-application-tree", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--mode", choices=["inventory", "export"], default="inventory")
    parser.add_argument("--final-release-commit")
    parser.add_argument("--public-metadata", action="append", default=[])
    args = parser.parse_args()
    repo, output = args.repo.resolve(), args.output.resolve()
    need(repo.is_dir() and not output.exists() and output != repo and repo not in output.parents,
         "Use a fresh output directory outside the repository")
    records, expected, packed, epoch, name, summary = prepare(
        repo, args.commit, args.expected_tree, args.expected_application_tree, args.public_metadata)
    validate_final_request(args.mode, args.commit, args.final_release_commit, args.public_metadata, records)
    require_zip_size(summary["estimatedZipBytes"])
    output.mkdir(parents=True, exist_ok=False)
    if args.mode == "export":
        partial, final = output / (name + ".partial"), output / name
        try:
            with partial.open("xb") as stream:
                size = write_zip(packed, epoch, stream)
            raw = partial.read_bytes()
            require_zip_size(len(raw))
            need(len(raw) == size, "Actual ZIP file size differs")
            proof = independent_verify(raw, expected)
            reconstructed = {path: expected[path] for path in records if path != ORIGINAL_NAME}
            reconstructed[ORIGINAL_NAME] = records[ORIGINAL_NAME]
            need(tree_hash(reconstructed) == args.expected_tree, "Exported source does not reconstruct the target Git tree")
            os.link(partial, final)
            partial.unlink()
            summary.update({"sourceArchiveCreated": True, "archiveFilename": name, "archiveBytes": size,
                            "archiveSha256": digest(raw), "independentReadback": proof,
                            "exportedSourceGitTreeReconstructed": args.expected_tree})
        finally:
            partial.unlink(missing_ok=True)
    for path in META_NAMES:
        with (output / path).open("xb") as stream:
            stream.write(expected[path]["data"])
    with (output / "SOURCE-EXPORT-RESULT.json").open("xb") as stream:
        stream.write(json_bytes(summary))
    print("SOURCE735_EXPORT_RESULT=" + json.dumps(summary, sort_keys=True, separators=(",", ":")))


if __name__ == "__main__":
    main()
