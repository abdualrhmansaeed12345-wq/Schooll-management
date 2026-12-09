#!/usr/bin/env python3
"""Cold-open the actual APK with the same >1 GiB synthetic school.

This runs only inside the rooted CI emulator. It leaves the production
MainPage, index, authentication, admission and save guards untouched. The
component harness separately exercises real worker edits and durable saves;
this gate verifies the complete application's normal large-school startup.
No school data or credentials from a person are used or uploaded.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import tarfile
import tempfile
import time
import xml.etree.ElementTree as ET

from adb_inspection724 import AdbInspection724, ArchiveIncomplete724

APP = "com.alhumairi.schoolmanagement"
HARNESS = "com.schoolqa.lazyworkspace723"
SCHOOL = "SCH-LAZY723"
ROWS = 24576
AREA = Path(os.environ["RUNNER_TEMP"]) / "phone723"
PROOF = AREA / "proof"
PRIVATE = AREA / "large-app-private"
SOURCE = f"/data/user/0/{HARNESS}/files"
DESTINATION = f"/data/user/0/{APP}/files"
ORIGINAL = "school-lazy723.db3"
OFFICIAL = "school-management-v1393.db3"
DIAGNOSTICS = "native-startup-phases327.jsonl"
SAVE_DIAGNOSTICS = "native-save-phases326.jsonl"
ANDROID_DATA_URL_PREFIX = "data:text/html;charset=utf-8;base64,"
CHROMIUM_MAX_DATA_URL_BYTES = 20 * 1024**2
ADB = None


def run(*args: str, timeout=120, capture=True, check=True):
    if args and args[0] == "adb":
        require(ADB is not None, "The pinned emulator identity has not been initialized.")
        return ADB.run(*args[1:], timeout=timeout, capture=capture, check=check)
    return subprocess.run(list(args), check=check, timeout=timeout,
                          stdout=subprocess.PIPE if capture else None,
                          stderr=subprocess.PIPE if capture else None)


def shell(*args: str, **kwargs):
    return run("adb", "shell", *args, **kwargs)


def read_remote(path: str, check=True) -> bytes:
    return run("adb", "exec-out", "cat", path, check=check).stdout


def require(ok: bool, message: str):
    if not ok:
        raise RuntimeError(message)


def file_sha(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def write_json(path: Path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def copy_workspace():
    # pm clear and root copies below are confined to this disposable emulator.
    require(shell("getprop", "ro.kernel.qemu").stdout.strip() == b"1",
            "The large-school application gate requires a disposable emulator.")
    require(shell("id", "-u").stdout.strip() == b"0", "The CI emulator is not rooted.")
    shell("am", "force-stop", HARNESS)
    shell("am", "force-stop", APP)
    require(shell("pm", "clear", APP).stdout.strip() == b"Success",
            "The synthetic app data could not be reset before seeding.")
    uid = shell("stat", "-c", "%u", f"/data/user/0/{APP}").stdout.decode().strip()
    require(uid.isdigit() and int(uid) >= 10000, "Unexpected application UID.")
    shell("mkdir", "-p", DESTINATION)
    shell("cp", f"{SOURCE}/{ORIGINAL}", f"{DESTINATION}/{OFFICIAL}")
    # A fully stopped process cannot modify any of these files. Preserve WAL
    # if Android retained one; its committed pages belong to the same snapshot.
    for suffix in ("-wal", "-shm"):
        if shell("test", "-f", f"{SOURCE}/{ORIGINAL}{suffix}", check=False).returncode == 0:
            shell("cp", f"{SOURCE}/{ORIGINAL}{suffix}", f"{DESTINATION}/{OFFICIAL}{suffix}")
    shell("cp", "-a", f"{SOURCE}/{ORIGINAL}.documents", f"{DESTINATION}/{OFFICIAL}.documents", timeout=300)
    shell("chown", "-R", f"{uid}:{uid}", DESTINATION)
    shell("restorecon", "-RF", DESTINATION)
    shell("pm", "grant", APP, "android.permission.POST_NOTIFICATIONS", check=False)


def phases(raw: bytes) -> list[dict]:
    result = []
    for line in raw.decode("utf-8", errors="replace").splitlines():
        try:
            result.append(json.loads(line))
        except json.JSONDecodeError:
            pass  # An in-progress last line may be observed between writes.
    return result


def ui_state(raw: bytes):
    try:
        nodes = [node for node in ET.fromstring(raw).iter("node") if node.get("package") == APP]
    except ET.ParseError:
        return False, False, 0
    text = " ".join((node.get("text") or "") + " " + (node.get("content-desc") or "") for node in nodes)
    recovery = any(value in text for value in (
        "استرداد النظام وحماية البيانات", "هوية مساحة المدرسة تختلف", "هوية بيانات البداية لا تطابق",
        "لم تُحفظ بيانات مدرسة داخل مساحة مدرسة أخرى", "اختلاف مساحة المدرسة",
        "لا تتطابق مساحة المدرسة", "مساحة المدرسة لا تتطابق", "تغيرت مساحة العمل قبل الحفظ المحلي"))
    login = "تسجيل الدخول" in text and "اسم المستخدم" in text and "كلمة المرور" in text and SCHOOL in text
    return login, recovery, len(nodes)


def source_transport(records: list[dict]) -> dict:
    assigned = [item for item in records if item.get("phase") == "source-assigning"]
    require(len(assigned) == 1,
            "The cold-start proof requires exactly one measured source-assigning event.")
    source = assigned[0]
    byte_count, characters = source.get("bytes"), source.get("characters")
    require(type(byte_count) is int and type(characters) is int and 0 < characters <= byte_count,
            "The actual HTML source has no valid UTF-8 byte and character measurements.")
    base64_characters = 4 * ((byte_count + 2) // 3)
    # AwContents 124.0.6367.219 converts UTF-8 HTML with Android Base64.DEFAULT:
    # 76 encoded characters per line, LF after every line (also the last).
    # LoadUrlParams adds this exact MIME/charset/base64 prefix. Chromium checks
    # a GURL canonical form against 20 MiB; including the line feeds here is a
    # conservative upper bound before that normalization, not a raised limit.
    line_feeds = (base64_characters + 75) // 76
    prefix_bytes = len(ANDROID_DATA_URL_PREFIX.encode("ascii"))
    without_line_feeds = prefix_bytes + base64_characters
    with_line_feeds = without_line_feeds + line_feeds
    return {"documentGeneration": source.get("generation"),
            "htmlUtf8Bytes": byte_count, "htmlCharacters": characters,
            "base64Characters": base64_characters, "base64LineFeeds": line_feeds,
            "dataUrlPrefixBytes": prefix_bytes, "dataUrlBytesWithoutLineFeeds": without_line_feeds,
            "dataUrlBytes": with_line_feeds,
            "dataUrlMeasurement": "upper bound before GURL canonicalization, including Android DEFAULT line feeds",
            "includesAndroidDefaultLineFeeds": True,
            "chromiumMaxDataUrlBytes": CHROMIUM_MAX_DATA_URL_BYTES,
            "withinChromiumLimit": with_line_feeds <= CHROMIUM_MAX_DATA_URL_BYTES}


def launch(stage: str) -> dict:
    shell("am", "force-stop", APP)
    shell("rm", "-f", f"{DESTINATION}/{DIAGNOSTICS}")
    shell("rm", "-f", f"{DESTINATION}/{SAVE_DIAGNOSTICS}")
    activity = shell("cmd", "package", "resolve-activity", "--brief", APP).stdout.decode().strip().splitlines()[-1]
    require(activity.startswith(APP + "/"), "The production launch activity was not found.")
    run("adb", "logcat", "-c")
    begun = time.monotonic()
    shell("am", "start", "-W", "-n", activity)
    deadline = begun + 600
    bad = {"prepare-failed", "sqlite-read-failed", "startup-integrity-failed723", "native-recovery-shown",
           "native-recovery-failed", "android-renderer-gone", "android-startup-data-failed", "android-mainframe-error"}
    ui = b""
    records = []
    save_records = []
    count = 0
    login = False
    committed_save = None
    try:
        while time.monotonic() < deadline:
            time.sleep(4)
            require(shell("pidof", APP, check=False).returncode == 0,
                    "The actual APK process exited while opening its large school.")
            raw = read_remote(f"{DESTINATION}/{DIAGNOSTICS}", check=False)
            (PROOF / f"large-app-{stage}-startup.jsonl").write_bytes(raw)
            records = phases(raw)
            if any(item.get("phase") == "source-assigning" for item in records):
                source = source_transport(records)
                write_json(PROOF / f"large-app-{stage}-source-transport.json", source)
                require(source["withinChromiumLimit"],
                        "The actual APK HTML exceeds Chromium's 20 MiB Android data-URL transport limit after Base64 encoding.")
            require(not any(item.get("phase") in bad for item in records),
                    "The production large-school startup entered an error or recovery phase.")
            save_raw = read_remote(f"{DESTINATION}/{SAVE_DIAGNOSTICS}", check=False)
            (PROOF / f"large-app-{stage}-save.jsonl").write_bytes(save_raw)
            save_records = phases(save_raw)
            require(not any(item.get("phase") in {"save-failed", "ack-delivery-failed"} for item in save_records),
                    "The complete application's normal startup save failed or its ACK was not delivered.")
            # index.loadDb queues v139NativeSaveDatabase403(data) on the real
            # DOMContentLoaded event. Wait for that actual MainPage write and
            # ACK instead of terminating as soon as login is painted. Save
            # diagnostics use the protocol's numeric generation, while startup
            # diagnostics use the page GUID; a clean trace and exactly one page
            # generation bind this pair to the same cold-launched document.
            writes = {}
            for item in save_records:
                key = (str(item.get("seq", "")), str(item.get("generation", "")))
                writes.setdefault(key, []).append(item)
            for (sequence, generation), items in writes.items():
                ordered = [item.get("phase") for item in items]
                if not all(name in ordered for name in ("reading-start", "reading-complete", "sqlite-committed", "ack-delivered")):
                    continue
                positions = [ordered.index(name) for name in ("reading-start", "reading-complete", "sqlite-committed", "ack-delivered")]
                require(positions == sorted(positions) and sequence and generation.isdigit(),
                        "The native save ACK did not match its own ordered request generation.")
                commit = items[ordered.index("sqlite-committed")]
                acknowledgement = items[ordered.index("ack-delivered")]
                require(commit.get("durableWritten") is True and acknowledgement.get("durableWritten") is True
                        and 0 < commit.get("characters", 0) < 16*1024**2,
                        "The actual application did not durably write a bounded startup packet.")
                committed_save = {"sequence": sequence, "generation": generation,
                                  "packetCharacters": commit["characters"], "sqliteMilliseconds": commit["sqliteMs"]}
            if not any(item.get("phase") == "readiness-ready" for item in records):
                continue
            dumped = shell("uiautomator", "dump", "/sdcard/large-app723.xml", timeout=35, check=False)
            if dumped.returncode:
                continue
            ui = read_remote("/sdcard/large-app723.xml")
            login, recovery, count = ui_state(ui)
            require(not recovery, "The actual APK displayed recovery for the synthetic large school.")
            if login and committed_save:
                break
        else:
            raise RuntimeError("The complete APK did not reach its own large-school login and complete its normal startup save/ACK.")
        ready = next(item for item in reversed(records) if item.get("phase") == "readiness-ready")
        documents = {item.get("generation") for item in records if item.get("phase") == "prepare-begin"}
        require(documents == {ready.get("generation")},
                "The cold-start proof crossed multiple native document generations.")
        source = source_transport(records)
        require(source["documentGeneration"] == ready.get("generation") and source["withinChromiumLimit"],
                "The measured Android HTML transport does not belong to this ready document or exceeds Chromium's limit.")
        sqlite = next(item for item in records if item.get("phase") == "sqlite-ready" and item.get("generation") == ready.get("generation"))
        require(isinstance(sqlite.get("bytes"), int) and 0 < sqlite["bytes"] < 16 * 1024**2,
                "The complete APK did not use a bounded native startup projection.")
        (PROOF / f"large-app-{stage}-ui.xml").write_bytes(ui)
        (PROOF / f"large-app-{stage}.png").write_bytes(run("adb", "exec-out", "screencap", "-p").stdout)
        (PROOF / f"large-app-{stage}-memory.txt").write_bytes(shell("dumpsys", "meminfo", APP).stdout)
        return {"fullProductionMainPage": True, "fullProductionIndex": True, "loginReady": True,
                "schoolIdentityDisplayed": True, "recoveryShown": False, "normalAdmissionChecks": True,
                "identityGuardMessageAbsent": True, "startupSaveCommitted": True, "startupSaveAckDelivered": True,
                "startupSaveFailed": False, "startupDocumentGeneration": ready["generation"],
                "startupSave": committed_save, "sourceTransport": source,
                "startupProjectionBytes": sqlite["bytes"], "elapsedSeconds": time.monotonic() - begun,
                "nativeReadinessMilliseconds": ready["elapsedMs"], "accessibilityControls": count}
    finally:
        (PROOF / f"large-app-{stage}-logcat.txt").write_bytes(run("adb", "logcat", "-d").stdout)
        (PROOF / f"large-app-{stage}-save.jsonl").write_bytes(read_remote(f"{DESTINATION}/{SAVE_DIAGNOSTICS}", check=False))
        (PROOF / f"large-app-{stage}.png").write_bytes(run("adb", "exec-out", "screencap", "-p").stdout)
        if ui:
            (PROOF / f"large-app-{stage}-ui.xml").write_bytes(ui)


def inspect_stored_school(expected: dict, local_dir: Path, generation: str) -> dict:
    # This function only observes an already stopped application. A retry must
    # never force-stop, launch, copy or save the application a second time.
    require(shell("pidof", APP, check=False).returncode == 1,
            "The application restarted while its stopped workspace was being verified.")
    local = local_dir / OFFICIAL
    database_files = {}
    for suffix in ("", "-wal", "-shm"):
        remote = f"{DESTINATION}/{OFFICIAL}{suffix}"
        if shell("test", "-f", remote, check=False).returncode == 0:
            run("adb", "pull", remote, str(local) + suffix)
            copied = Path(str(local) + suffix)
            database_files[suffix] = {"bytes": copied.stat().st_size, "sha256": file_sha(copied)}
    require("" in database_files, "The stopped production database is missing.")
    startup_raw = read_remote(f"{DESTINATION}/{DIAGNOSTICS}")
    save_raw = read_remote(f"{DESTINATION}/{SAVE_DIAGNOSTICS}")
    startup = phases(startup_raw)
    require({row.get("generation") for row in startup if row.get("phase") == "prepare-begin"} == {generation}
            and any(row.get("phase") == "readiness-ready" and row.get("generation") == generation for row in startup),
            "The stopped database no longer belongs to the tested cold document generation.")
    with sqlite3.connect(f"file:{local}?mode=ro", uri=True) as database:
        require(database.execute("PRAGMA quick_check").fetchone()[0] == "ok", "Production startup damaged SQLite.")
        school, demo, snapshot_sha, payload = database.execute(
            "SELECT school_id,is_demo,sha256,payload_json FROM workspace_snapshot WHERE slot=1").fetchone()
        require(school == SCHOOL and demo == 0, "Production startup changed the school identity.")
        require(hashlib.sha256(payload).hexdigest() == snapshot_sha, "The stored snapshot checksum is invalid.")
        root = json.loads(payload)
        require(root.get("$schoolStorage311") == 1, "The actual application's native storage format changed unexpectedly.")

        def expand(node):
            if isinstance(node, list):
                return [expand(value) for value in node]
            if not isinstance(node, dict):
                return node
            if "$schoolPart311" in node:
                return expand(part(node["$schoolPart311"]))
            if "$schoolArray311" in node:
                values = [expand(value) for key in node["$schoolArray311"] for value in part(key)]
                require(len(values) == node["$count311"], "A native row page has an incorrect count.")
                return values
            return {key: expand(value) for key, value in node.items()}

        def part(key):
            row = database.execute("SELECT data_gzip,bytes FROM workspace_parts311 WHERE sha256=?", (key,)).fetchone()
            require(row is not None and row[1] <= 16*1024**2, "A native metadata page is missing or unbounded.")
            content = gzip.decompress(row[0])
            require(len(content) == row[1] and hashlib.sha256(content).hexdigest() == key,
                    "A native metadata page checksum is invalid.")
            return json.loads(content)

        value = expand(root["database"])
        require(value["settings"]["schoolCode"] == SCHOOL, "The original school code was replaced.")
        require(value["students"][0]["id"] == "S1" and value["students"][0]["name"] == "حفظ بعد إعادة الفتح 723",
                "The previously saved student metadata changed during production startup.")
        attachments = value["studentAttachments292"]
        require(len(attachments) == ROWS and attachments[0]["status"] == "approved-723",
                "The application's production startup lost saved attachment metadata.")
        catalog = {}
        for row in attachments:
            key = row.get("data", {}).get("$schoolBlob303", "")
            require(re.fullmatch(r"[a-f0-9]{64}", key) is not None, "An attachment lost its native content reference.")
            item = database.execute("SELECT bytes,length(data_gzip) FROM workspace_blobs303 WHERE sha256=?", (key,)).fetchone()
            require(item is not None and item[0] > 0 and item[1] == 0, "An attachment's file catalog is missing.")
            catalog[key] = item[0]
        require(len(catalog) == ROWS, "The fixture no longer has distinct real attachments.")
        index = hashlib.sha256("".join(f"{key}:{size}\n" for key, size in sorted(catalog.items())).encode()).hexdigest()
        require(index == expected["blobIndexSha256"], "The production APK changed the attachment identity or size catalog.")
    identity = {"databaseFiles": database_files, "schoolId": school, "snapshotSha256": snapshot_sha,
                "blobIndexSha256": index, "startupGeneration": generation,
                "startupTraceSha256": hashlib.sha256(startup_raw).hexdigest(),
                "saveTraceSha256": hashlib.sha256(save_raw).hexdigest()}
    return {"catalog": catalog, "index": index, "snapshotSha256": snapshot_sha,
            "stateToken": hashlib.sha256(json.dumps(identity, sort_keys=True, separators=(",", ":")).encode()).hexdigest()}


def verify_stored_school(expected: dict, generation: str) -> dict:
    shell("am", "force-stop", APP)
    PRIVATE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="catalog-", dir=PRIVATE) as folder:
        original = inspect_stored_school(expected, Path(folder), generation)
    catalog = original["catalog"]

    def state_token():
        with tempfile.TemporaryDirectory(prefix="catalog-observe-", dir=PRIVATE) as folder:
            current = inspect_stored_school(expected, Path(folder), generation)
        require(current["stateToken"] == original["stateToken"],
                "The production database/catalog/document generation changed during its media verification.")
        return current["stateToken"]

    def consume(stream_source):
        # Every archive attempt starts with new counters, hashes and byte zero.
        # A partial first read can never contribute to a successful proof.
        checked = set()
        total = 0
        with tarfile.open(fileobj=stream_source, mode="r|") as archive:
            for member in archive:
                if not member.isfile():
                    continue
                key = Path(member.name).name.removesuffix(".gz")
                if key not in catalog:
                    continue
                require(key not in checked, "A duplicate attachment was returned by the archive.")
                digest = hashlib.sha256()
                count = 0
                with archive.extractfile(member) as compressed, gzip.GzipFile(fileobj=compressed) as stream:
                    while block := stream.read(65536):
                        count += len(block)
                        require(count <= catalog[key], "An attachment exceeds its original byte length.")
                        digest.update(block)
                require(count == catalog[key] and digest.hexdigest() == key,
                        "An original attachment was damaged by the complete application startup.")
                checked.add(key)
                total += count
        if checked != set(catalog):
            # Missing members fail immediately unless the helper independently
            # establishes an ADB transport interruption for this attempt.
            raise ArchiveIncomplete724("The complete attachment archive ended before every original document was verified.")
        require(total == expected["storedAttachmentBytes"] and total > 1024**3,
                "The complete application's verified media is incomplete or below one GiB.")
        return {"files": len(checked), "bytes": total}

    archive = ADB.read_document_archive724(f"{DESTINATION}/{OFFICIAL}.documents", consume, state_token)
    actual = archive["result"]
    return {"schoolIdentityPreserved": True, "savedStudentMetadataPreserved": True,
            "savedAttachmentMetadataPreserved": True, "mediaFilesVerified": actual["files"],
            "mediaBytesVerified": actual["bytes"], "blobIndexSha256": original["index"],
            "snapshotSha256": original["snapshotSha256"], "archiveReadAttempts": archive["attempts"],
            "archiveTransportRecovered": archive["transportRecovered"],
            "sameDatabaseCatalogGenerationVerified": archive["sameDatabaseCatalogGeneration"]}


def main():
    global ADB
    PROOF.mkdir(parents=True, exist_ok=True)
    ADB = AdbInspection724(PROOF / "adb-inspection724.jsonl")
    baseline = json.loads(read_remote(f"{SOURCE}/baseline723.json"))
    require(baseline["rows"] == ROWS and baseline["storedAttachmentBytes"] > 1024**3 and baseline["physicalStoredBytes"] > 1024**3,
            "The production APK gate requires the same real >1 GiB harness school.")
    copy_workspace()
    first = launch("initial")
    cold = launch("cold")
    durable = verify_stored_school(baseline, cold["startupDocumentGeneration"])
    proof = {"ok": True, "applicationId": APP, "versionCode": 723,
             "apkSha256": file_sha(AREA / "SchoolManagement-13.10.531-723.apk"),
             "largeSchoolColdOpen": True, "fullProductionMainPage": True, "fullProductionIndex": True,
             "schoolId": SCHOOL, "attachmentCount": ROWS,
             "physicalStoredBytes": baseline["physicalStoredBytes"],
             "initial": first, "cold": cold, "durable": durable,
             "androidApi": 35, "physicalPhoneTested": False,
             "authenticatedUiEditTested": False,
             "editCoverage": "The same school's production worker/native save and cold reopen are independently verified by the WebView harness. This full-APK gate preserves normal login admission.",
             "scope": "Unmodified production MainPage, complete index and SQLite in an Android emulator; actual large school login readiness, normal startup save/ACK and media integrity after two cold launches."}
    write_json(PROOF / "LARGE_APPLICATION723.json", proof)
    print("PASS: the complete production APK opened the actual >1 GiB school twice, displayed its correct login identity, and retained every original attachment byte.")


if __name__ == "__main__":
    main()
