#!/usr/bin/env python3
"""Exercise an unmodified APK's real first download and offline manager UI.

The only inputs to the application are normal Android touch/key events. The
server, school, account, TLS CA and rooted emulator are disposable test assets.
SQLite and document files are read only after stopping the app; no admission,
workspace, credential, preference or JavaScript state is injected into it.
"""
from __future__ import annotations

from datetime import datetime
from contextlib import closing
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import signal
import sqlite3
import subprocess
import tarfile
import tempfile
import time
import xml.etree.ElementTree as ET

from adb_inspection724 import AdbInspection724, ArchiveIncomplete724
from network_preflight724 import prepare_network724, capture_network724

APP = "com.alhumairi.schoolmanagement"
AREA = Path(os.environ["RUNNER_TEMP"]) / "phone724"
PRIVATE = AREA / "private"
PROOF = AREA / "proof"
DIAGNOSTICS = AREA / "diagnostics"
RUNTIME = json.loads((PRIVATE / "runtime.json").read_text())
CONFIG = json.loads(Path(RUNTIME["privateConfig"]).read_text())
SEED = json.loads((PROOF / "seed-proof.json").read_text())
FILES = f"/data/user/0/{APP}/files"
STARTUP = "native-startup-phases327.jsonl"
SAVE = "native-save-phases326.jsonl"
EDITED_NAME = "SyntheticSchool724Edited"
INITIAL_NAME = "Synthetic school 724"
MANAGER_NAME = "Synthetic manager 724"
BAD_PHASES = {"prepare-failed", "sqlite-read-failed", "startup-integrity-failed723", "native-recovery-shown",
              "native-recovery-failed", "android-renderer-gone", "android-startup-data-failed", "android-mainframe-error"}
BAD_UI = ("استرداد النظام وحماية البيانات", "هوية مساحة المدرسة تختلف", "هوية بيانات البداية لا تطابق",
          "لم تُحفظ بيانات مدرسة داخل مساحة مدرسة أخرى", "اختلاف مساحة المدرسة", "لا تتطابق مساحة المدرسة",
          "مساحة المدرسة لا تتطابق", "تغيرت مساحة العمل قبل الحفظ المحلي", "تعذر التحقق من أساس المزامنة المحفوظ")
STAGE = "not-started"
LAST_UI = b""
STARTED = time.monotonic()
SECRETS = [CONFIG[key] for key in ("password", "securityCode", "connectionCode")]
ADB = None


def require(value, message):
    if not value:
        raise RuntimeError(message)


def sanitize(value):
    text = value.decode("utf-8", errors="replace") if isinstance(value, bytes) else str(value)
    for secret in SECRETS:
        if secret:
            text = text.replace(secret, "[private synthetic credential]")
    return re.sub(r"MG375-[a-f0-9]{64}", "[private server-issued grant]", text)


def run(*command, timeout=90, check=True):
    if command and str(command[0]) == "adb":
        require(ADB is not None, "The pinned emulator identity has not been initialized.")
        return ADB.run(*command[1:], timeout=timeout, check=check)
    try:
        result = subprocess.run([str(x) for x in command], capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise RuntimeError("A test command exceeded its deadline: " + Path(str(command[0])).name) from None
    if check and result.returncode:
        # Android input commands can contain the generated password. Do not
        # include argv or a CalledProcessError in public diagnostics.
        raise RuntimeError("A test command failed: " + Path(str(command[0])).name)
    return result


def shell(*command, timeout=90, check=True):
    return run("adb", "shell", " ".join(shlex.quote(str(x)) for x in command), timeout=timeout, check=check)


def remote(path, check=False):
    return run("adb", "exec-out", "cat", path, check=check).stdout


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def sha(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def stage(name, **measurements):
    global STAGE
    STAGE = name
    record = {"stage": name, "elapsedSeconds": round(time.monotonic() - STARTED, 2), **measurements}
    with (PROOF / "progress724.jsonl").open("a") as output:
        output.write(json.dumps(record) + "\n")
    print(json.dumps(record), flush=True)


def records(name):
    result = []
    for line in remote(FILES + "/" + name).decode("utf-8", errors="replace").splitlines():
        try:
            result.append(json.loads(line))
        except json.JSONDecodeError:
            pass  # A last line may still be in progress while the app is live.
    return result


def timestamp(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()


def safety():
    require(shell("pidof", APP, check=False).returncode == 0, "The production APK process exited.")
    startup = records(STARTUP)
    saves = records(SAVE)
    require(not any(row.get("phase") in BAD_PHASES for row in startup),
            "The production APK entered a startup, integrity or recovery failure.")
    require(not any(row.get("phase") in {"save-failed", "ack-delivery-failed"} for row in saves),
            "The production APK reported a failed durable save or ACK delivery.")
    return startup, saves


def bounds(node):
    match = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.get("bounds", ""))
    return tuple(map(int, match.groups())) if match else (0, 0, 0, 0)


def visible(node):
    x1, y1, x2, y2 = bounds(node)
    return x2 > x1 and y2 > y1 and node.get("enabled") == "true"


def dump():
    global LAST_UI
    for _ in range(3):
        result = shell("uiautomator", "dump", "--compressed", "/sdcard/first-download724.xml", timeout=35, check=False)
        if result.returncode == 0:
            raw = remote("/sdcard/first-download724.xml")
            try:
                root = ET.fromstring(raw)
                LAST_UI = raw
                nodes = [x for x in root.iter("node") if visible(x)]
                text = " ".join(x.get("text", "") + " " + x.get("content-desc", "") for x in nodes)
                require(not any(value in text for value in BAD_UI), "The APK displayed a recovery or school identity guard message.")
                return nodes, text
            except ET.ParseError:
                pass
        time.sleep(1)
    raise RuntimeError("The production APK accessibility tree could not be read.")


def match_text(nodes, text, contains=False):
    found = [node for node in nodes if any((text in value if contains else text == value)
             for value in (node.get("text", "").strip(), node.get("content-desc", "").strip()))]
    # Text descendants and their clickable parents may both expose the label.
    return min(found, key=lambda node: (bounds(node)[2]-bounds(node)[0])*(bounds(node)[3]-bounds(node)[1])) if found else None


def tap(node):
    x1, y1, x2, y2 = bounds(node)
    require(x2 > x1 and y2 > y1, "The observed UI target has no visible bounds.")
    shell("input", "tap", (x1+x2)//2, (y1+y2)//2)
    time.sleep(.4)


def swipe(up=True):
    # The emulator is explicitly configured below as a 1080x1920 test device.
    shell("input", "swipe", 540, 1580 if up else 430, 540, 430 if up else 1580, 350)
    time.sleep(.35)


def click(text, *, contains=False, scroll=0, timeout=30):
    deadline = time.monotonic() + timeout
    remaining = scroll
    while time.monotonic() < deadline:
        safety()
        nodes, _ = dump()
        found = match_text(nodes, text, contains)
        if found is not None:
            tap(found)
            return
        if remaining:
            swipe()
            remaining -= 1
        else:
            time.sleep(1)
    raise RuntimeError("An expected production UI control was unavailable: " + text)


def edits(nodes):
    return sorted([x for x in nodes if x.get("class") == "android.widget.EditText" and x.get("package") == APP],
                  key=lambda x: (bounds(x)[1], bounds(x)[0]))


def manager_key_field(nodes):
    # Chromium may retain the login password field behind the admission card
    # in its accessibility tree. Scope the input to the observed production
    # form containing both its school-key label and its admission button.
    forms = [node for node in nodes
             if match_text(list(node.iter("node")), "رمز أمان المدرسة") is not None
             and match_text(list(node.iter("node")), "التحقق واعتماد هذا الجهاز") is not None]
    require(forms, "The real manager key form is unavailable.")
    form = min(forms, key=lambda node: len(list(node.iter("node"))))
    fields = [node for node in edits(form.iter("node")) if visible(node) and node.get("password") == "true"]
    require(len(fields) == 1, "The real manager key form is not uniquely identifiable.")
    return fields[0]


def input_text(node, value):
    require(isinstance(value, str) and value.isascii() and "\n" not in value and len(value) <= 2048,
            "Unexpected synthetic text input.")
    tap(node)
    shell("input", "keycombination", "KEYCODE_CTRL_LEFT", "KEYCODE_A")
    shell("input", "keyevent", "KEYCODE_DEL")
    shell("input", "text", value.replace(" ", "%s"))
    # Back dismisses the keyboard only when Android reports it visible.
    keyboard = shell("dumpsys", "input_method").stdout.decode(errors="replace")
    if "mInputShown=true" in keyboard or "isInputViewShown=true" in keyboard:
        shell("input", "keyevent", "KEYCODE_BACK")
    time.sleep(.4)


def input_label(label, value):
    for _ in range(18):
        nodes, _ = dump()
        found = match_text(nodes, label)
        if found is not None:
            x1, y1, x2, y2 = bounds(found)
            fields = [x for x in edits(nodes) if bounds(x)[1] >= y1 and bounds(x)[0] < x2 and bounds(x)[2] > x1]
            if fields:
                target = min(fields, key=lambda x: bounds(x)[1] - y1)
                input_text(target, value)
                return
        swipe()
    raise RuntimeError("An expected production form field was unavailable: " + label)


def wait_text(value, timeout=120, contains=True):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        safety()
        nodes, text = dump()
        if (value in text if contains else match_text(nodes, value) is not None):
            return nodes, text
        time.sleep(2)
    raise RuntimeError("The production UI did not reach its expected state: " + value)


def capture(name, screenshot=False):
    errors = []

    def observe(component, action):
        try:
            action()
        except Exception as error:
            errors.append((component, error))

    for remote_name, suffix in ((STARTUP, "startup.jsonl"), (SAVE, "save.jsonl")):
        observe(suffix, lambda: (DIAGNOSTICS / f"{name}-{suffix}").write_text(sanitize(remote(FILES + "/" + remote_name))))
    observe("logcat", lambda: (DIAGNOSTICS / f"{name}-logcat.txt").write_text(sanitize(run("adb", "logcat", "-d").stdout)))
    observe("memory", lambda: (DIAGNOSTICS / f"{name}-memory.txt").write_text(sanitize(shell("dumpsys", "meminfo", APP, check=False).stdout)))
    # Keep the original diagnostic order and first failure. This already
    # observed tree can still be retained while transport is unavailable.
    if LAST_UI:
        observe("ui", lambda: (DIAGNOSTICS / f"{name}-ui.xml").write_text(sanitize(LAST_UI)))
    if screenshot:
        def safe_screenshot():
            nodes, text = dump()
            require(not any(secret in text for secret in SECRETS) and
                    not any(node.get("password") == "true" and node.get("text") for node in nodes),
                    "A screenshot would expose a synthetic credential input.")
            (DIAGNOSTICS / f"{name}.png").write_bytes(run("adb", "exec-out", "screencap", "-p").stdout)
        observe("screenshot", safe_screenshot)
    if errors:
        # Independent diagnostics must never turn the original failed gate into
        # success or replace its first exception with a secondary capture error.
        try:
            write_json(DIAGNOSTICS / f"{name}-capture.json", {
                "complete": False, "primaryFailureComponent": errors[0][0],
                "failedComponents": [component for component, _ in errors]})
        except Exception:
            pass
        raise errors[0][1]


def completed_save(saves, after):
    grouped = {}
    for row in saves:
        if row.get("at") and timestamp(row["at"]) >= after:
            grouped.setdefault((str(row.get("seq", "")), str(row.get("generation", ""))), []).append(row)
    for (sequence, generation), items in reversed(list(grouped.items())):
        phases = [row.get("phase") for row in items]
        expected = ("reading-start", "reading-complete", "sqlite-committed", "ack-delivered")
        if all(value in phases for value in expected):
            positions = [phases.index(value) for value in expected]
            require(sequence and generation.isdigit() and positions == sorted(positions), "A local save crossed request generations.")
            commit, ack = items[positions[2]], items[positions[3]]
            require(commit.get("durableWritten") is True and ack.get("durableWritten") is True
                    and 0 < commit.get("characters", 0) < 32*1024**2, "The local write was not durable and bounded.")
            return {"sequence": sequence, "generation": generation, "characters": commit["characters"],
                    "sqliteMilliseconds": commit["sqliteMs"], "committed": True, "ackDelivered": True}
    return None


def launch():
    component = shell("cmd", "package", "resolve-activity", "--brief", APP).stdout.decode().strip().splitlines()[-1]
    require(component.startswith(APP + "/"), "The production launch activity was not found.")
    shell("am", "start", "-W", "-n", component)


def observed_login_fields(nodes):
    fields = edits(nodes)
    if len(fields) != 3 or [node.get("password") == "true" for node in fields] != [False, True, False]:
        return None
    labels = ("اسم المستخدم", "كلمة المرور", "رمز المدرسة")
    for label, field in zip(labels, fields):
        x1, y1, x2, y2 = bounds(field)
        if not (0 <= x1 < x2 <= 1080 and 0 <= y1 < y2 <= 1920):
            return None
        candidates = [node for node in nodes if node.get("package") == APP and visible(node)
                      and any((label in value if label == "رمز المدرسة" else label == value)
                              for value in (node.get("text", "").strip(), node.get("content-desc", "").strip()))]
        if not any(0 <= y1 - bounds(node)[3] <= 120 and bounds(node)[0] < x2 and bounds(node)[2] > x1
                   for node in candidates):
            return None
    return fields


def reveal_login_fields(timeout=60):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        safety()
        nodes, text = dump()
        fields = observed_login_fields(nodes)
        if fields is not None:
            return fields
        # Only on the observed login screen, and only when its three labelled
        # fields are not already visible, scroll toward the top of the page.
        # A downward finger gesture moves the page toward its upper fields.
        if any(label in text for label in ("اسم المستخدم", "كلمة المرور", "رمز المدرسة", "تسجيل الدخول")):
            swipe(up=False)
        else:
            time.sleep(1)
    raise RuntimeError("The normal login form did not expose its three labelled visible fields within the fixed deadline.")


def login_fields():
    # The production WebView intentionally exposes accessible labels, not its
    # HTML IDs. Use the three observed login fields in their document order.
    for index, key in ((2, "schoolId"), (0, "username"), (1, "password")):
        fields = reveal_login_fields()
        input_text(fields[index], CONFIG[key])
    nodes, _ = dump()
    require(observed_login_fields(nodes) is not None,
            "The normal login field/label postcondition changed after credential input.")


def observed_trial_home724(nodes, name, school_id):
    # A valid trial opens its ordinary activation page after login. Navigate
    # using the actual accessible control; this page is never accepted as home.
    shown = [node for node in nodes if node.get("package") == APP and visible(node)
             and 0 <= bounds(node)[0] < bounds(node)[2] <= 1080
             and 0 <= bounds(node)[1] < bounds(node)[3] <= 1920]
    labels = {value.strip() for node in shown
              for value in (node.get("text", ""), node.get("content-desc", ""))}
    if not {name, school_id, "تفعيل المدرسة", "نسخة تجريبية"}.issubset(labels):
        return None
    if any("المزامنة الأولى" in value for value in labels):
        return None
    controls = [node for node in shown if node.get("class") == "android.widget.Button"
                and node.get("clickable") == "true"
                and "الرئيسية" in (node.get("text", "").strip(), node.get("content-desc", "").strip())]
    return controls[0] if len(controls) == 1 else None


def wait_home(name, previous_generations, timeout=1800, observe_download=False, current_document=False):
    begun = time.monotonic()
    deadline = begun + timeout
    observed_progress = False
    last_progress = 0
    trial_home_requested = False
    while time.monotonic() < deadline:
        startup, saves = safety()
        nodes, text = dump()
        if "المزامنة الأولى" in text:
            observed_progress = True
            counts = re.findall(r"تنزيل بيانات المدرسة:\s*(\d+)\s*من\s*(\d+)", text)
            if counts and int(counts[-1][0]) > last_progress:
                last_progress = int(counts[-1][0])
                stage("downloading-pages", completedRows=last_progress, totalRows=int(counts[-1][1]))
        elif observe_download and time.monotonic() - begun > 20 and "التحقق واعتماد هذا الجهاز" in text:
            raise RuntimeError("The production manager key/download form returned an error; inspect its redacted UI.")
        latest = next((row for row in reversed(startup) if row.get("phase") == "prepare-begin"), None)
        if latest and (current_document or latest.get("generation") not in previous_generations):
            current = [row for row in startup if row.get("generation") == latest["generation"]]
            ready = next((row for row in current if row.get("phase") == "readiness-ready"), None)
            sqlite = next((row for row in current if row.get("phase") == "sqlite-ready"), None)
            ack = completed_save(saves, timestamp(latest["utc"]))
            home = name in text and MANAGER_NAME in text and "الرئيسية" in text and "المزامنة الأولى" not in text
            if ready and sqlite and ack and home:
                require(0 < sqlite.get("bytes", 0) < 32*1024**2, "Startup did not use a bounded native projection.")
                require(not observe_download or observed_progress, "The first download was not observed in the normal manager UI.")
                return {"fullProductionMainPage": True, "fullProductionIndex": True, "authenticatedManagerHome": True,
                        "documentGeneration": latest["generation"], "startupProjectionBytes": sqlite["bytes"],
                        "save": ack, "normalAdmissionChecks": True, "recoveryShown": False,
                        "identityGuardMessageAbsent": True, "firstDownloadUiObserved": observed_progress,
                        "normalTrialHomeNavigation": trial_home_requested,
                        "reusedMountedDocument": current_document,
                        "largestObservedRowProgress": last_progress, "elapsedSeconds": time.monotonic() - begun}
            if ready and sqlite and ack and not home and not trial_home_requested:
                require(0 < sqlite.get("bytes", 0) < 32*1024**2, "Startup did not use a bounded native projection.")
                control = observed_trial_home724(nodes, name, CONFIG["schoolId"])
                if control is not None:
                    trial_home_requested = True
                    stage("opening-normal-trial-home", documentGeneration=latest["generation"])
                    tap(control)
        time.sleep(4)
    raise RuntimeError("The production APK did not reach authenticated school UI and its durable save ACK.")


def stopped_snapshot_token724(source, catalog, snapshot_sha, generation, original_files):
    """Read the exact stopped DB/catalog/document generation without app actions."""
    require(shell("pidof", APP, check=False).returncode == 1,
            "The application restarted during downloaded-document verification.")
    require(re.fullmatch(re.escape(FILES) + r"/[A-Za-z0-9_-]+\.db3", source),
            "The stopped workspace path changed.")
    current_files = {}
    with tempfile.TemporaryDirectory(prefix="download-archive-state-", dir=PRIVATE) as folder:
        target = Path(folder) / Path(source).name
        for suffix in ("", "-wal", "-shm"):
            if shell("test", "-f", source + suffix, check=False).returncode == 0:
                run("adb", "pull", source + suffix, str(target) + suffix)
                copied = Path(str(target) + suffix)
                current_files[suffix] = {"bytes": copied.stat().st_size, "sha256": sha(copied)}
        require(current_files == original_files and "" in current_files,
                "The downloaded SQLite/WAL/SHM changed during document verification.")
        with closing(sqlite3.connect(f"file:{target}?mode=ro", uri=True)) as database:
            require(database.execute("SELECT school_id,is_demo,sha256 FROM workspace_snapshot WHERE slot=1").fetchone()
                    == (CONFIG["schoolId"], 0, snapshot_sha),
                    "The downloaded workspace changed its school or snapshot identity.")
            current_catalog = {key: size for key, size, inline in database.execute(
                "SELECT sha256,bytes,length(data_gzip) FROM workspace_blobs303") if key in catalog and inline == 0}
            require(current_catalog == catalog, "The original downloaded document catalog changed.")
    startup_raw = remote(FILES + "/" + STARTUP, check=True)
    save_raw = remote(FILES + "/" + SAVE, check=True)
    startup = [json.loads(line) for line in startup_raw.decode("utf-8").splitlines() if line.strip()]
    latest = next((row for row in reversed(startup) if row.get("phase") == "prepare-begin"), None)
    require(latest and latest.get("generation") == generation
            and any(row.get("phase") == "readiness-ready" and row.get("generation") == generation for row in startup),
            "The downloaded documents no longer belong to the tested ready document generation.")
    state = {"workspace": source, "databaseFiles": current_files, "schoolId": CONFIG["schoolId"],
             "snapshotSha256": snapshot_sha, "generation": generation,
             "catalogSha256": hashlib.sha256(json.dumps(sorted(current_catalog.items()), separators=(",", ":")).encode()).hexdigest(),
             "startupTraceSha256": hashlib.sha256(startup_raw).hexdigest(),
             "saveTraceSha256": hashlib.sha256(save_raw).hexdigest()}
    return hashlib.sha256(json.dumps(state, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def snapshot(stage_name, expected_name, *, verify_bodies):
    shell("am", "force-stop", APP)
    folder = PRIVATE / ("snapshot-" + stage_name)
    folder.mkdir(mode=0o700)
    candidates = shell("find", FILES, "-maxdepth", "1", "-type", "f", "-name", "*.db3").stdout.decode().splitlines()
    matches = []
    original_files = {}
    for source in candidates:
        require(re.fullmatch(re.escape(FILES) + r"/[A-Za-z0-9_-]+\.db3", source), "An unexpected workspace path was returned.")
        target = folder / Path(source).name
        original_files[source] = {}
        for suffix in ("", "-wal", "-shm"):
            if shell("test", "-f", source + suffix, check=False).returncode == 0:
                run("adb", "pull", source + suffix, str(target) + suffix)
                copied = Path(str(target) + suffix)
                original_files[source][suffix] = {"bytes": copied.stat().st_size, "sha256": sha(copied)}
        with sqlite3.connect(target) as database:
            if not database.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='workspace_snapshot'").fetchone():
                continue
            row = database.execute("SELECT school_id,is_demo FROM workspace_snapshot WHERE slot=1").fetchone()
            if row == (CONFIG["schoolId"], 0):
                matches.append((source, target))
    require(len(matches) == 1, "The downloaded school did not have one unambiguous non-demo workspace.")
    source, local = matches[0]
    require(shell("test", "-f", source + ".bootstrap724.pending", check=False).returncode != 0,
            "The downloaded workspace publication is still pending.")
    expected = {row["rowId"]: row for row in map(json.loads, Path(CONFIG["attachmentIndex"]).read_text().splitlines())}
    catalog = {}
    with sqlite3.connect(local) as database:
        require(database.execute("PRAGMA quick_check").fetchone()[0] == "ok", "The downloaded SQLite database is corrupt.")
        require(not database.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'bootstrap_%724'").fetchall(),
                "The downloaded stage was not sealed through the production publication path.")
        digest, payload = database.execute("SELECT sha256,payload_json FROM workspace_snapshot WHERE slot=1").fetchone()
        require(hashlib.sha256(payload).hexdigest() == digest, "The downloaded workspace snapshot checksum is invalid.")
        envelope = json.loads(payload)
        require(envelope.get("$schoolStorage311") == 1, "The downloaded workspace lost its native storage envelope.")
        part_cache = {}

        def part(key):
            if key not in part_cache:
                row = database.execute("SELECT data_gzip,bytes FROM workspace_parts311 WHERE sha256=?", (key,)).fetchone()
                require(row and 0 < row[1] <= 16*1024**2, "A native metadata part is absent or unbounded.")
                value = gzip.decompress(row[0])
                require(len(value) == row[1] and hashlib.sha256(value).hexdigest() == key, "A native metadata part is corrupt.")
                part_cache[key] = json.loads(value)
            return part_cache[key]

        def expand(value):
            if isinstance(value, list):
                return [expand(row) for row in value]
            if not isinstance(value, dict):
                return value
            if "$schoolPart311" in value:
                return expand(part(value["$schoolPart311"]))
            if "$schoolArray311" in value:
                result = [expand(row) for key in value["$schoolArray311"] for row in part(key)]
                require(len(result) == value["$count311"], "A native array page count changed.")
                return result
            return {key: expand(row) for key, row in value.items()}

        data = expand(envelope["database"])
        settings = data["settings"]
        require(settings["schoolCode"] == CONFIG["schoolId"] and settings["schoolName"] == expected_name,
                "The downloaded school identity or saved school name is wrong.")
        if expected_name == EDITED_NAME:
            require(settings["schoolProfile"]["name"] == expected_name and data["v12"]["schoolProfile"]["name"] == expected_name,
                    "The normal settings save did not persist its complete school profile.")
        manager = next((row for row in data["users"] if row.get("id") == "MANAGER724"), None)
        require(manager and manager["username"] == CONFIG["username"] and manager["role"] == "admin",
                "The original manager account identity changed.")
        pupil = next((row for row in data["students"] if row.get("id") == CONFIG["studentId"]), None)
        require(pupil and pupil["name"] == CONFIG["studentName"], "The original student identity or name changed.")
        offline, grant = settings["offlineAccount"], settings["managerCredential375"]
        require(re.fullmatch(r"MG375-[a-f0-9]{64}", grant.get("credential", "")), "The production manager grant was not retained.")
        require(offline["installationId"] and grant["installationId"] == offline["installationId"], "The manager grant belongs to another installation.")
        for binding in (offline, grant):
            require(binding["schoolId"] == CONFIG["schoolId"] and binding["userId"] == "MANAGER724"
                    and binding["username"] == CONFIG["username"] and binding["endpoint"] == CONFIG["endpoint"],
                    "The account admission is not bound to this school, user and endpoint.")
        journal = data.get("_localSync302", {})
        require(journal.get("schoolId") == CONFIG["schoolId"] and journal.get("endpoint") == CONFIG["endpoint"]
                and journal.get("revision") == SEED["revision"]
                and re.fullmatch(r"\d{1,10}:\d{1,10}:\d{1,10}", journal.get("signature", "")),
                "The first-download baseline is not bound to the verified remote revision.")
        base = journal.get("baseDatabase")
        if base is not None:
            require(base.get("settings", {}).get("schoolCode") == CONFIG["schoolId"]
                    and base.get("settings", {}).get("schoolName") == INITIAL_NAME,
                    "The saved remote baseline changed its original school metadata.")
            baseline_kind = "baseDatabase"
        else:
            patch = journal.get("basePatch428", {})
            require(patch.get("version") == 1 and "patch" in patch
                    and re.fullmatch(r"[a-f0-9]{16}", patch.get("current", ""))
                    and re.fullmatch(r"[a-f0-9]{16}", patch.get("base", "")),
                    "The production compact baseline is absent or malformed.")
            baseline_kind = "basePatch428"
        attachments = data["studentAttachments292"]
        require(len(attachments) == len(expected) == CONFIG["rows"], "The first download lost attachment rows.")
        seen = set()
        for row in attachments:
            original = expected.get(row.get("id"))
            require(original and row["id"] not in seen and row["studentId"] == original["studentId"],
                    "The first download changed an attachment's identity or student binding.")
            seen.add(row["id"])
            body_sha = row.get("data", {}).get("$schoolBlob303") if isinstance(row.get("data"), dict) else None
            require(body_sha == original["sha256"], "The first download changed an original attachment body.")
            found = database.execute("SELECT bytes,length(data_gzip) FROM workspace_blobs303 WHERE sha256=?", (body_sha,)).fetchone()
            require(found == (original["bytes"], 0), "The downloaded document is not stored as its exact external content reference.")
            catalog[body_sha] = original["bytes"]
        require(len(catalog) == len(expected), "The synthetic attachment bodies are no longer distinct.")
        result = {"workspaceFile": Path(source).name, "snapshotSha256": digest, "schoolIdentityPreserved": True,
                  "managerIdentityPreserved": True, "studentIdentityPreserved": True, "serverGrantRetained": True,
                  "installationBindingSha256": hashlib.sha256(offline["installationId"].encode()).hexdigest(),
                  "baselineRevision": journal["revision"], "baselineSignature": journal["signature"],
                  "baselineRepresentation": baseline_kind, "baselineWasNotManufacturedByTest": True,
                  "attachmentRows": len(attachments), "catalogMatchesOriginal": True, "name": expected_name,
                  "sqliteIntegrity": True, "publicationSealed": True}

    files_verified = bytes_verified = 0
    if verify_bodies:
        startup = records(STARTUP)
        latest = next((row for row in reversed(startup) if row.get("phase") == "prepare-begin"), None)
        require(latest and latest.get("generation"), "The final downloaded school has no document generation.")
        generation = latest["generation"]

        def state_token():
            return stopped_snapshot_token724(source, catalog, result["snapshotSha256"], generation, original_files[source])

        def consume(stream_source):
            # Fresh state for every whole-archive read. Partial bytes and hashes
            # are discarded if the transport interrupts an earlier attempt.
            checked = set()
            total = 0
            with tarfile.open(fileobj=stream_source, mode="r|") as archive:
                for item in archive:
                    if not item.isfile():
                        continue
                    key = Path(item.name).name.removesuffix(".gz")
                    if key not in catalog:
                        continue
                    require(key not in checked, "A duplicate document was returned by the emulator.")
                    digest = hashlib.sha256()
                    count = 0
                    with archive.extractfile(item) as compressed, gzip.GzipFile(fileobj=compressed) as stream:
                        while block := stream.read(65536):
                            count += len(block)
                            require(count <= catalog[key], "A downloaded document exceeds its original length.")
                            digest.update(block)
                    require(count == catalog[key] and digest.hexdigest() == key, "A downloaded attachment's actual bytes are corrupt.")
                    checked.add(key)
                    total += count
            if checked != set(catalog):
                raise ArchiveIncomplete724("The archive ended before every original downloaded document was verified.")
            require(total == SEED["attachmentUtf8Bytes"] and total > 1024**3,
                    "The APK did not preserve the entire real school above one GiB.")
            return {"files": len(checked), "bytes": total}

        archive = ADB.read_document_archive724(source + ".documents", consume, state_token)
        files_verified, bytes_verified = archive["result"]["files"], archive["result"]["bytes"]
        result.update(archiveReadAttempts=archive["attempts"], archiveTransportRecovered=archive["transportRecovered"],
                      sameDatabaseCatalogGenerationVerified=archive["sameDatabaseCatalogGeneration"])
    result.update(mediaFilesVerified=files_verified, mediaBytesVerified=bytes_verified,
                  attachmentIndexSha256=sha(CONFIG["attachmentIndex"]))
    write_json(PROOF / (stage_name + "-storage724.json"), result)
    return result


def stop_test_server():
    processes = json.loads((PRIVATE / "processes.json").read_text())
    item = next(row for row in processes if row["ownedPath"].endswith("/app/SchoolManagement.SyncApi"))
    command = Path(f"/proc/{item['pid']}/cmdline").read_bytes().replace(b"\0", b" ").decode()
    require(str(PRIVATE) in item["ownedPath"] and item["ownedPath"] in command, "Refusing to stop an unowned server process.")
    os.kill(item["pid"], signal.SIGTERM)
    for _ in range(100):
        probe = run("curl", "--silent", "--max-time", "1", "http://127.0.0.1:7463/api/sync", check=False)
        if probe.returncode != 0:
            return
        time.sleep(.1)
    raise RuntimeError("The disposable server remained reachable before the offline proof.")


def open_menu():
    click("فتح القائمة")


def edit_school():
    stage("editing-school-through-production-ui")
    open_menu()
    click("إعدادات النظام", contains=True, scroll=16, timeout=60)
    click("مركز إعدادات النظام والمدرسة", scroll=3)
    click("إعدادات المدرسة العامة", contains=True, scroll=12, timeout=60)
    click("بيانات المدرسة", scroll=4)
    click("البيانات الأساسية", scroll=4)
    input_label("اسم المدرسة", EDITED_NAME)
    before = time.time()
    click("حفظ بيانات المدرسة", scroll=30, timeout=150)
    deadline = time.monotonic() + 600
    while time.monotonic() < deadline:
        _, saves = safety()
        nodes, text = dump()
        ack = completed_save(saves, before)
        form_closed = match_text(nodes, "حفظ بيانات المدرسة") is None
        if ack and form_closed:
            return {"normalSettingsUi": True, "save": ack, "field": "schoolName", "value": EDITED_NAME}
        time.sleep(3)
    raise RuntimeError("The normal school settings form did not finish its durable save ACK.")


def main():
    global ADB
    PROOF.mkdir(parents=True, exist_ok=True)
    DIAGNOSTICS.mkdir(parents=True, exist_ok=True)
    ADB = AdbInspection724(DIAGNOSTICS / "adb-inspection724.jsonl")
    prepare_network724(ADB)
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"
            and shell("getprop", "ro.kernel.qemu").stdout.strip() == b"1"
            and shell("id", "-u").stdout.strip() == b"0", "This gate may run only in the disposable rooted CI emulator.")
    require(CONFIG["schoolId"] == "SCH-DOWNLOAD" and CONFIG["endpoint"] == "https://school724.test:7464/api/sync"
            and SEED["attachmentUtf8Bytes"] > 1024**3 and CONFIG["rows"] == 16640, "Unexpected synthetic school fixture.")
    stage("fresh-apk-login")
    run("adb", "install", "--no-streaming", AREA / "SchoolManagement-723-first-download-QA.apk", timeout=180)
    require(shell("pm", "clear", APP).stdout.strip() == b"Success", "The disposable APK data was not fresh.")
    shell("pm", "grant", APP, "android.permission.POST_NOTIFICATIONS", check=False)
    shell("wm", "size", "1080x1920")
    shell("wm", "density", "240")
    run("adb", "logcat", "-c")
    launch()
    wait_text("اسم المستخدم")
    fields = reveal_login_fields()
    input_text(fields[2], CONFIG["schoolId"])
    click("مساعدة الدخول والاستعادة", scroll=4)
    click("ربط استضافة المدرسة على هذا الجهاز مرة واحدة", scroll=8, timeout=60)
    input_label("عنوان HTTPS الذي جهزته إدارة المدرسة", CONFIG["endpoint"])
    click("التحقق من العنوان وحفظه", scroll=4)
    wait_text("تم حفظ الاتصال.", timeout=120)
    stage("real-hosted-endpoint-trusted")
    click("العودة إلى تسجيل الدخول", scroll=4)
    # The actual accessibility tree decides whether any scrolling is needed.
    reveal_login_fields()
    login_fields()
    click("تسجيل الدخول")
    wait_text("التحقق واعتماد هذا الجهاز", timeout=180)
    stage("real-manager-key-challenge")
    nodes, _ = dump()
    input_text(manager_key_field(nodes), CONFIG["securityCode"])
    previous = {row.get("generation") for row in records(STARTUP)}
    click("التحقق واعتماد هذا الجهاز", scroll=6)
    first = wait_home(INITIAL_NAME, previous, observe_download=True)
    stop_test_server()
    capture("downloaded-home", screenshot=True)
    stage("first-download-ui-and-save-ack-complete")
    initial = snapshot("initial", INITIAL_NAME, verify_bodies=False)
    stage("offline-cold-open")
    previous = {row.get("generation") for row in records(STARTUP)}
    launch()
    cold = wait_home(INITIAL_NAME, previous, timeout=600)
    edit = edit_school()
    capture("edited-settings", screenshot=True)
    edited = snapshot("edited", EDITED_NAME, verify_bodies=False)
    require(edited["baselineSignature"] == initial["baselineSignature"]
            and edited["installationBindingSha256"] == initial["installationBindingSha256"],
            "A normal local edit changed the downloaded baseline or admitted installation.")
    stage("offline-edited-cold-reopen")
    previous = {row.get("generation") for row in records(STARTUP)}
    launch()
    reopened = wait_home(EDITED_NAME, previous, timeout=600)
    # Normal sign-out intentionally keeps the large workspace mounted. Relogin
    # must exercise credentials on that production document, without requiring
    # a needless HTML reload or manufacturing another startup-save sequence.
    open_menu()
    click("تسجيل الخروج")
    wait_text("اسم المستخدم", timeout=120)
    login_fields()
    previous = {row.get("generation") for row in records(STARTUP)}
    click("تسجيل الدخول")
    relogin = wait_home(EDITED_NAME, previous, timeout=600, current_document=True)
    capture("offline-relogin", screenshot=True)
    stage("verifying-all-downloaded-document-bytes")
    final = snapshot("final", EDITED_NAME, verify_bodies=True)
    require(final["baselineSignature"] == initial["baselineSignature"]
            and final["installationBindingSha256"] == initial["installationBindingSha256"],
            "Offline relogin changed the downloaded baseline or admitted installation.")
    inputs = json.loads((PROOF / "BUILD_INPUTS724.json").read_text())
    require(inputs["harnessCommit"] == os.environ["GITHUB_SHA"]
            and inputs["harnessRun"] == int(os.environ["GITHUB_RUN_ID"]),
            "The APK proof inputs belong to another test harness execution.")
    result = {"ok": True, "version": 1, "applicationId": APP, "versionCode": 723,
              "sourceCommit": inputs["sourceCommit"], "applicationTree": inputs["applicationTree"],
              "buildRun": inputs["buildRun"], "signatureMode": "qa",
              "harnessCommit": inputs["harnessCommit"], "harnessRun": inputs["harnessRun"],
              "reusedExactBuildArtifacts": inputs["reusedExactBuildArtifacts"],
              "apkSha256": inputs["apkSha256"], "placeholderApkSha256": inputs["placeholderApkSha256"],
              "payloadEntrySha256": inputs["payloadEntrySha256"], "resignedPayloadUnchanged": inputs["resignedPayloadUnchanged"],
              "backendSha256": inputs["backendSha256"], "serverPackageSha256": inputs["serverPackageSha256"],
              "fullProductionMainPage": True, "fullProductionIndex": True,
              "realSyncApiAndPostgres": True, "firstAuthenticatedDownloadAboveOneGiB": True,
              "normalHostedEndpointUi": True, "normalCredentialAndManagerKeyUi": True,
              "serverIssuedManagerGrant": True, "grantFabricated": False, "applicationStateInjected": False,
              "normalTlsValidation": True, "authenticatedUiEditTested": True,
              "testServerStoppedBeforeColdOpen": True, "offlineColdOpen": True, "offlineCredentialsRelogin": True,
              "first": first, "cold": cold, "edit": edit, "reopened": reopened, "relogin": relogin,
              "initialStorage": initial, "durable": final, "androidApi": 35, "emulatorAbi": "x86_64",
              "physicalPhoneTested": False, "fiveGiBAndroidDownloadTested": False,
              "elapsedSeconds": time.monotonic() - STARTED}
    write_json(PROOF / "FIRST_DOWNLOAD724.json", result)
    stage("passed", mediaFilesVerified=final["mediaFilesVerified"], mediaBytesVerified=final["mediaBytesVerified"])


if __name__ == "__main__":
    try:
        main()
    except BaseException as error:
        DIAGNOSTICS.mkdir(parents=True, exist_ok=True)
        PROOF.mkdir(parents=True, exist_ok=True)
        write_json(PROOF / "failure724.json", {"ok": False, "stage": STAGE, "message": sanitize(error),
                   "elapsedSeconds": time.monotonic() - STARTED})
        try:
            capture("failure", screenshot=False)
        except Exception:
            pass
        try:
            if ADB is not None:
                capture_network724(ADB)
        except Exception as network_error:
            write_json(DIAGNOSTICS / "network724-capture-error.json", {"errorType": type(network_error).__name__, "mutationsAttempted": False})
        print(json.dumps({"firstDownload724": "failed", "stage": STAGE, "message": sanitize(error)}), flush=True)
        raise SystemExit(1) from None
